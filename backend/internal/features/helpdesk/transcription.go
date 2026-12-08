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
	ErrTranscriptionDisabled = errors.New("audio transcription is disabled")
)

type NotTranscribableError struct {
	Reason string
}

func (e NotTranscribableError) Error() string { return "audio cannot be transcribed: " + e.Reason }

const (
	transcriptionNotAudio  = "Só é possível transcrever um áudio recebido do cliente."
	transcriptionSentAudio = "Só é possível transcrever áudio recebido do cliente. O áudio enviado por você não passa por transcrição."
	transcriptionDeleted   = "Esta mensagem foi excluída."
	transcriptionNoMedia   = "O arquivo deste áudio não está disponível."
	transcriptionTooLong   = "Áudio longo demais para transcrever."
)

const (
	transcriptionFailureTimeout = "timeout"
	transcriptionFailureInvalid = "invalid response"
	transcriptionFailureMedia   = "media unavailable"
	transcriptionFailureService = "service error"
	transcriptionFailureMessage = "message unavailable"
	transcriptionFailureQueue   = "queue error"
)

const (
	maxTranscriptionSeconds = 10 * 60
	transcriptionTimeout    = 5 * time.Minute
	transcriptionPoll       = time.Second
	transcriptionBusyWait   = 5 * time.Second
)

func (s *Service) SetTranscriber(url string) {
	s.transcriberURL = strings.TrimRight(url, "/")
}

func (s *Service) SetTranscriptionTimeout(d time.Duration) {
	s.transcriptionTimeout.Store(int64(d))
}

func (s *Service) SetTranscriptionBusyWait(d time.Duration) {
	s.transcriptionBusyWait.Store(int64(d))
}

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
		row, err = s.q.GetMessageTranscription(ctx, m.ID)
	}
	if err != nil {
		return db.MessageTranscription{}, fmt.Errorf("start message transcription: %w", err)
	}
	if !changed {
		return row, nil
	}
	s.hub.Publish(TicketChanged(m.SectorID, m.TicketID))
	s.wakeTranscription()
	return row, nil
}

type TranscriptionStatus string

const (
	TranscriptionNone    TranscriptionStatus = "none"
	TranscriptionTooLong TranscriptionStatus = "too_long"
)

type Transcription struct {
	Status TranscriptionStatus
	Text   *string
}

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

func tooLongToTranscribe(seconds *int32) bool {
	return seconds != nil && *seconds > maxTranscriptionSeconds
}

type transcribableMessage struct {
	messageType db.MessageType
	direction   db.MessageDirection
	deletedAt   *time.Time
	mediaID     *int64
}

func newTranscribableMessage(messageType db.MessageType, direction db.MessageDirection, deletedAt *time.Time, mediaID *int64) transcribableMessage {
	return transcribableMessage{messageType: messageType, direction: direction, deletedAt: deletedAt, mediaID: mediaID}
}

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
		return false
	}
	if transcriberBusy(err) {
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

func transcriberBusy(err error) bool {
	var status TranscriberStatusError
	return errors.As(err, &status) && status.Code == http.StatusTooManyRequests
}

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

func (s *Service) wakeTranscription() {
	select {
	case s.transcriptionWake <- struct{}{}:
	default:
	}
}

func pointer[T any](v T) *T { return &v }
