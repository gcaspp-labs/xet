package helpdesk

import (
	"context"
	"errors"
	"fmt"
	"io"
	"log/slog"
	"net/http"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"

	"github.com/gcaspp-labs/xet/backend/internal/core/auth"
	"github.com/gcaspp-labs/xet/backend/internal/db"
	"github.com/gcaspp-labs/xet/backend/internal/platform/storage"
)

var (
	// ErrTranscriptionDisabled is the feature turned off: TRANSCRIBER_URL is
	// empty, so nothing is queued and the route says it is unavailable.
	ErrTranscriptionDisabled = errors.New("audio transcription is disabled")
)

// NotTranscribableError is a message the route refuses to transcribe; nothing
// is recorded. Reason is the text shown to the agent.
type NotTranscribableError struct {
	Reason string
}

func (e NotTranscribableError) Error() string { return "audio cannot be transcribed: " + e.Reason }

// Why a message cannot be transcribed, shown to the agent.
const (
	transcriptionNotAudio  = "Só é possível transcrever um áudio recebido do cliente."
	transcriptionSentAudio = "Só é possível transcrever áudio recebido do cliente. O áudio enviado por você não passa por transcrição."
	transcriptionDeleted   = "Esta mensagem foi excluída."
	transcriptionNoMedia   = "O arquivo deste áudio não está disponível."
	transcriptionTooLong   = "Áudio longo demais para transcrever."
)

// Why a transcription failed; short, only for the log and the diagnosis,
// never shown in detail to the agent.
const (
	transcriptionFailureTimeout = "timeout"
	transcriptionFailureInvalid = "invalid response"
	transcriptionFailureMedia   = "media unavailable"
	transcriptionFailureService = "service error"
	transcriptionFailureMessage = "message unavailable"
	transcriptionFailureQueue   = "queue error"
)

const (
	// maxTranscriptionSeconds is the longest audio accepted by the route: the
	// duration WhatsApp informs on the message. Without it, the audio is
	// accepted and the timeout of the queue protects.
	maxTranscriptionSeconds = 10 * 60
	// transcriptionTimeout bounds one audio, reading the file and calling the
	// service. Past it, the transcription fails.
	transcriptionTimeout = 5 * time.Minute
	// transcriptionPoll is how often the queue looks for a pending request
	// when nothing wakes it.
	transcriptionPoll = time.Second
	// transcriptionBusyWait is how long the queue waits before trying again an
	// audio the service refused because it was busy with another one (429).
	transcriptionBusyWait = 5 * time.Second
)

// SetTranscriber turns the transcription feature on with the service at url,
// or off with an empty url. It is called before RunTranscriptions.
func (s *Service) SetTranscriber(url string) {
	s.transcriberURL = strings.TrimRight(url, "/")
}

// SetTranscriptionTimeout changes the time limit of one audio. The default is
// five minutes; the tests shorten it to see the failure.
func (s *Service) SetTranscriptionTimeout(d time.Duration) {
	s.transcriptionTimeout.Store(int64(d))
}

// SetTranscriptionBusyWait changes how long the queue waits before trying
// again an audio the service refused as busy. The tests shorten it.
func (s *Service) SetTranscriptionBusyWait(d time.Duration) {
	s.transcriptionBusyWait.Store(int64(d))
}

// Transcribe creates or reopens the transcription of a received audio, in
// pending, and returns its current state. It serves Transcrever and Tentar de
// novo: a request over pending, processing or done returns what exists without
// a second transcription; failed reopens the same row.
func (s *Service) Transcribe(ctx context.Context, actor auth.User, messageID int64) (db.MessageTranscription, error) {
	if s.transcriberURL == "" {
		return db.MessageTranscription{}, ErrTranscriptionDisabled
	}
	m, err := s.q.GetMessage(ctx, messageID)
	if errors.Is(err, pgx.ErrNoRows) {
		return db.MessageTranscription{}, ErrMessageNotFound
	}
	if err != nil {
		return db.MessageTranscription{}, fmt.Errorf("get message: %w", err)
	}
	// Whoever sees the conversation may transcribe, also in a closed ticket.
	if _, err := s.viewable(ctx, actor, m.TicketID); err != nil {
		return db.MessageTranscription{}, err
	}
	if err := transcribable(newTranscribableMessage(m.Type, m.Direction, m.DeletedAt, m.MediaID)); err != nil {
		return db.MessageTranscription{}, err
	}
	media, err := s.q.GetMediaFile(ctx, *m.MediaID)
	if errors.Is(err, pgx.ErrNoRows) {
		return db.MessageTranscription{}, NotTranscribableError{Reason: transcriptionNoMedia}
	}
	if err != nil {
		return db.MessageTranscription{}, fmt.Errorf("get media file: %w", err)
	}
	if tooLongToTranscribe(media.DurationSeconds) {
		return db.MessageTranscription{}, NotTranscribableError{Reason: transcriptionTooLong}
	}

	row, err := s.q.StartMessageTranscription(ctx, db.StartMessageTranscriptionParams{
		MessageID: m.ID, RequestedByID: actor.ID,
	})
	changed := err == nil
	if errors.Is(err, pgx.ErrNoRows) {
		// Already pending, processing or done: the current state, no new row.
		row, err = s.q.GetMessageTranscription(ctx, m.ID)
	}
	if err != nil {
		return db.MessageTranscription{}, fmt.Errorf("start message transcription: %w", err)
	}
	if !changed {
		// A repeated click over pending, processing or done changes nothing:
		// there is no state change to notice and nothing to wake.
		return row, nil
	}
	// After the commit: the notice does not carry the data (ADR 0003).
	s.hub.Publish(TicketChanged(m.SectorID, m.TicketID))
	s.wakeTranscription()
	return row, nil
}

// TranscriptionStatus is the state of the transcription of an audio as the
// conversation shows it: the recorded states, plus none (an eligible received
// audio never asked) and too_long (over the limit of the route).
type TranscriptionStatus string

const (
	TranscriptionNone    TranscriptionStatus = "none"
	TranscriptionTooLong TranscriptionStatus = "too_long"
)

// Transcription is the block the conversation shows for a message: nil when
// there is nothing to show, otherwise the state and the text, filled only when
// done. The failure reason never leaves the backend.
type Transcription struct {
	Status TranscriptionStatus
	Text   *string
}

// ConversationTranscription returns the transcription block of a message of
// the conversation. Every one who sees the ticket gets the same block: it
// depends on the message and on the recorded transcription, never on who
// asked.
func (s *Service) ConversationTranscription(m db.ListTicketMessagesRow) *Transcription {
	if s.transcriberURL == "" {
		return nil
	}
	if err := transcribable(newTranscribableMessage(m.Type, m.Direction, m.DeletedAt, m.MediaID)); err != nil {
		return nil
	}
	if tooLongToTranscribe(m.MediaDurationSeconds) {
		return &Transcription{Status: TranscriptionTooLong}
	}
	if !m.TranscriptionStatus.Valid {
		return &Transcription{Status: TranscriptionNone}
	}
	out := &Transcription{Status: TranscriptionStatus(m.TranscriptionStatus.MessageTranscriptionStatus)}
	if out.Status == TranscriptionStatus(db.MessageTranscriptionStatusDone) {
		out.Text = m.TranscriptionText
	}
	return out
}

// tooLongToTranscribe reports an audio over the limit of the route, by the
// duration the provider informed on the message; nil means unknown and is
// accepted. The route and the conversation both use it, so the limit lives in
// one place.
func tooLongToTranscribe(seconds *int32) bool {
	return seconds != nil && *seconds > maxTranscriptionSeconds
}

// transcribableMessage holds exactly the fields the transcription rules read.
// The route and the conversation build it from their row through
// newTranscribableMessage, which takes them as arguments: a rule that starts
// reading another field adds a parameter and stops compiling at every caller
// until it is passed.
type transcribableMessage struct {
	messageType db.MessageType
	direction   db.MessageDirection
	deletedAt   *time.Time
	mediaID     *int64
}

// newTranscribableMessage fills the fields transcribable reads, from any row
// that carries them.
func newTranscribableMessage(messageType db.MessageType, direction db.MessageDirection, deletedAt *time.Time, mediaID *int64) transcribableMessage {
	return transcribableMessage{messageType: messageType, direction: direction, deletedAt: deletedAt, mediaID: mediaID}
}

// transcribable checks that the message is a received audio that can be
// transcribed: audio, inbound, not deleted and with a file.
func transcribable(m transcribableMessage) error {
	if m.messageType != db.MessageTypeAudio {
		return NotTranscribableError{Reason: transcriptionNotAudio}
	}
	if m.direction != db.MessageDirectionInbound {
		return NotTranscribableError{Reason: transcriptionSentAudio}
	}
	if m.deletedAt != nil {
		return NotTranscribableError{Reason: transcriptionDeleted}
	}
	if m.mediaID == nil {
		return NotTranscribableError{Reason: transcriptionNoMedia}
	}
	return nil
}

// RunTranscriptions starts the single background worker of the transcription
// queue: it resumes what a previous run left processing, then takes the oldest
// pending request, one at a time, until ctx ends. It must be called without a
// goroutine: it registers the worker before returning, so a shutdown right
// after the start waits for the queue instead of racing it.
func (s *Service) RunTranscriptions(ctx context.Context) {
	if s.transcriberURL == "" {
		return
	}
	if n, err := s.q.ResumeProcessingTranscriptions(ctx); err != nil {
		slog.Error("resume transcriptions", "error", err)
	} else if n > 0 {
		slog.Warn("transcriptions left processing were resumed", "count", n)
	}
	s.queue.Add(1)
	go func() {
		defer s.queue.Done()
		s.runTranscriptions(ctx)
	}()
}

// WaitTranscriptions blocks until the transcription queue ends, after its
// context is canceled. It is separate from Wait, which the tests use to wait
// for the background work that ends by itself.
func (s *Service) WaitTranscriptions() {
	s.queue.Wait()
}

func (s *Service) runTranscriptions(ctx context.Context) {
	ticker := time.NewTicker(transcriptionPoll)
	defer ticker.Stop()
	for {
		took, busy := s.transcribeNext(ctx)
		if ctx.Err() != nil {
			return
		}
		if took && !busy {
			continue
		}
		if busy {
			// The service is still working on another audio: wait before
			// claiming this one again, without failing it.
			timer := time.NewTimer(time.Duration(s.transcriptionBusyWait.Load()))
			select {
			case <-ctx.Done():
				timer.Stop()
				return
			case <-timer.C:
			}
			continue
		}
		select {
		case <-ctx.Done():
			return
		case <-s.transcriptionWake:
		case <-ticker.C:
		}
	}
}

// transcribeNext takes the oldest pending transcription, if any, and processes
// it. It reports whether it took one and whether the service was busy with
// another audio, when the request went back to pending.
func (s *Service) transcribeNext(ctx context.Context) (took, busy bool) {
	if ctx.Err() != nil {
		return false, false
	}
	row, err := s.q.ClaimPendingTranscription(ctx)
	if errors.Is(err, pgx.ErrNoRows) {
		return false, false
	}
	if err != nil {
		slog.Error("claim transcription", "error", err)
		return false, false
	}
	return true, s.transcribeClaimed(ctx, row)
}

// transcribeClaimed reads the audio and calls the service, recording done with
// the text or failed with a short reason. A restart in the middle leaves it
// processing, for the next run to resume. It reports whether the service was
// busy and the request went back to pending to be tried again.
func (s *Service) transcribeClaimed(ctx context.Context, row db.MessageTranscription) (busy bool) {
	m, err := s.q.GetMessage(ctx, row.MessageID)
	if err != nil {
		if ctx.Err() != nil {
			return false
		}
		slog.Error("transcribe: get message", "message_id", row.MessageID, "error", err)
		s.finishTranscription(ctx, row.MessageID, 0, 0, db.MessageTranscriptionStatusFailed, nil, pointer(transcriptionFailureMessage))
		return false
	}
	// After the commit of the claim: processing, a change of state.
	s.hub.Publish(TicketChanged(m.SectorID, m.TicketID))

	jobCtx, cancel := context.WithTimeout(ctx, time.Duration(s.transcriptionTimeout.Load()))
	defer cancel()
	audio, err := s.audioOf(jobCtx, m)
	if err == nil {
		var text string
		text, err = s.transcribeAudio(jobCtx, audio)
		if err == nil {
			s.finishTranscription(ctx, m.ID, m.SectorID, m.TicketID, db.MessageTranscriptionStatusDone, &text, nil)
			return false
		}
	}
	if ctx.Err() != nil {
		// The service is stopping: the next run resumes this transcription.
		return false
	}
	if transcriberBusy(err) {
		// The service is working on another audio: change back to pending and
		// try again later. It is not a failure and has no attempt limit.
		if _, requeueErr := s.q.RequeueMessageTranscription(ctx, m.ID); requeueErr != nil {
			slog.Error("requeue transcription", "message_id", m.ID, "error", requeueErr)
			s.finishTranscription(ctx, m.ID, m.SectorID, m.TicketID, db.MessageTranscriptionStatusFailed, nil, pointer(transcriptionFailureQueue))
			return false
		}
		s.hub.Publish(TicketChanged(m.SectorID, m.TicketID))
		return true
	}
	reason := transcriptionFailure(err)
	slog.Warn("transcribe audio failed", "message_id", m.ID, "reason", reason, "error", err)
	s.finishTranscription(ctx, m.ID, m.SectorID, m.TicketID, db.MessageTranscriptionStatusFailed, nil, &reason)
	return false
}

// audioOf reads the whole audio from the media storage.
func (s *Service) audioOf(ctx context.Context, m db.Message) ([]byte, error) {
	if m.MediaID == nil {
		return nil, storage.ErrNotFound
	}
	file, err := s.q.GetMediaFile(ctx, *m.MediaID)
	if err != nil {
		return nil, err
	}
	r, err := s.storage.Open(ctx, file.StorageKey)
	if err != nil {
		return nil, err
	}
	defer func() { _ = r.Close() }()
	return io.ReadAll(r)
}

// finishTranscription records the result of a transcription in progress and
// publishes the ticket notice after the commit, when the message is known.
func (s *Service) finishTranscription(ctx context.Context, messageID, sectorID, ticketID int64, status db.MessageTranscriptionStatus, text, reason *string) {
	if _, err := s.q.FinishMessageTranscription(ctx, db.FinishMessageTranscriptionParams{
		MessageID: messageID, Status: status, Text: text, FailureReason: reason,
	}); err != nil {
		slog.Error("finish transcription", "message_id", messageID, "error", err)
		return
	}
	if ticketID != 0 {
		s.hub.Publish(TicketChanged(sectorID, ticketID))
	}
}

// transcriberBusy reports the service refused the audio because it is still
// working on another one (429): the queue tries again later instead of
// recording a failure.
func transcriberBusy(err error) bool {
	var status TranscriberStatusError
	return errors.As(err, &status) && status.Code == http.StatusTooManyRequests
}

// transcriptionFailure is the short reason recorded for a failed audio.
func transcriptionFailure(err error) string {
	switch {
	case errors.Is(err, context.DeadlineExceeded):
		return transcriptionFailureTimeout
	case errors.Is(err, ErrTranscriberInvalidResponse):
		return transcriptionFailureInvalid
	case errors.Is(err, storage.ErrNotFound):
		return transcriptionFailureMedia
	default:
		return transcriptionFailureService
	}
}

// wakeTranscription wakes the queue without blocking.
func (s *Service) wakeTranscription() {
	select {
	case s.transcriptionWake <- struct{}{}:
	default:
	}
}

func pointer[T any](v T) *T { return &v }
