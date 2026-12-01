package helpdesk_test

import (
	"errors"
	"fmt"
	"net/http"
	"slices"
	"sync"
	"testing"
	"time"

	"github.com/jackc/pgx/v5"

	"github.com/gcaspp-labs/xet/backend/internal/core/auth"
	"github.com/gcaspp-labs/xet/backend/internal/db"
	"github.com/gcaspp-labs/xet/backend/internal/features/helpdesk/messaging"
	"github.com/gcaspp-labs/xet/backend/internal/testapi"
	"github.com/gcaspp-labs/xet/backend/internal/testapi/transcriberfake"
)

// transcriptionRow is the row of message_transcriptions as the test reads it.
type transcriptionRow struct {
	Status      string
	Text        *string
	Reason      *string
	RequestedBy int64
	FinishedAt  *time.Time
}

func (e *testEnv) transcription(messageID int64) (transcriptionRow, bool) {
	e.T.Helper()
	var row transcriptionRow
	err := e.Pool.QueryRow(e.T.Context(), `
		select status::text, text, failure_reason, requested_by_id, finished_at
		from message_transcriptions where message_id = $1`, messageID).
		Scan(&row.Status, &row.Text, &row.Reason, &row.RequestedBy, &row.FinishedAt)
	if errors.Is(err, pgx.ErrNoRows) {
		return row, false
	}
	if err != nil {
		e.T.Fatal(err)
	}
	return row, true
}

// transcribe clicks Transcrever, or Tentar de novo, through the API.
func (e *testEnv) transcribe(messageID int64, token string) response {
	e.T.Helper()
	return e.Do(http.MethodPost, fmt.Sprintf("/api/messages/%d/transcribe", messageID), token, nil)
}

// waitTranscription waits until the transcription reaches one of the statuses.
func (e *testEnv) waitTranscription(messageID int64, statuses ...string) transcriptionRow {
	e.T.Helper()
	deadline := time.Now().Add(10 * time.Second)
	for time.Now().Before(deadline) {
		row, ok := e.transcription(messageID)
		if ok && slices.Contains(statuses, row.Status) {
			return row
		}
		time.Sleep(10 * time.Millisecond)
	}
	row, ok := e.transcription(messageID)
	e.T.Fatalf("transcription of message %d = %+v (exists %v), want %v", messageID, row, ok, statuses)
	return transcriptionRow{}
}

// transcriptionCount counts the transcriptions asked.
func (e *testEnv) transcriptionCount() int {
	e.T.Helper()
	var n int
	if err := e.Pool.QueryRow(e.T.Context(), `select count(*) from message_transcriptions`).Scan(&n); err != nil {
		e.T.Fatal(err)
	}
	return n
}

// receiveAudio records an audio received from the contact and returns its
// message ID.
func (e *testEnv) receiveAudio(ticketID, sectorID int64, externalID, phone string, seconds int) int64 {
	e.T.Helper()
	audio := text(externalID, phone+"@s.whatsapp.net", phone, "")
	audio.Type = messaging.TypeAudio
	audio.Media = &messaging.Media{Data: []byte("OggS áudio"), MimeType: "audio/ogg; codecs=opus", DurationSeconds: seconds}
	e.receive(sectorID, audio)
	return e.messageID(ticketID, externalID)
}

const transcriptionPhone = "5511988887777"

// Clicar em Transcrever cria o pedido em pending; a fila o leva a done com o
// texto do serviço falso, registra quem pediu e avisa o chamado pelo hub.
func TestTranscribeAudioSavesTheTextAndNotifiesTheTicket(t *testing.T) {
	t.Parallel()
	c := newConversation(t)
	e := c.e
	audio := e.receiveAudio(c.ticket.ID, c.sector.ID, "AUD-1", transcriptionPhone, 7)
	events := e.subscribe(c.anaToken)

	resp := e.transcribe(audio, c.anaToken)
	if resp.Status != http.StatusOK || resp.Body["status"] != "pending" || resp.Body["text"] != nil {
		t.Fatalf("transcribe: status %d, body %v", resp.Status, resp.Body)
	}

	row := e.waitTranscription(audio, "done")
	if row.Text == nil || *row.Text != transcriberfake.DefaultText {
		t.Fatalf("transcription = %+v", row)
	}
	if row.RequestedBy != c.ana.ID || row.FinishedAt == nil || row.Reason != nil {
		t.Fatalf("transcription = %+v", row)
	}

	// O pedido, o andamento e o fim: um aviso de chamado por mudança de estado,
	// depois do commit, sem o texto.
	want := fmt.Sprintf(`{"type":"ticket","sectorId":%d,"ticketId":%d}`, c.sector.ID, c.ticket.ID)
	for i := 0; i < 3; i++ {
		if got := e.nextFrame(events); got != want {
			t.Fatalf("notice %d = %s, want %s", i, got, want)
		}
	}
}

// A rota recusa áudio enviado, mídia indisponível, mensagem apagada, áudio
// acima de 10 minutos, tipo diferente de áudio e usuário sem acesso ao
// chamado. A recusa não cria transcrição.
func TestTranscribeRefusesInvalidMessages(t *testing.T) {
	t.Parallel()
	c := newConversation(t)
	e := c.e
	c.assign()

	voice := e.sendVoice(c.ticket.ID, c.anaToken, requestA, recordWebM(t, 1), "")
	if voice.Status != http.StatusOK {
		t.Fatalf("send voice: status %d, body %v", voice.Status, voice.Body)
	}
	sent := int64(voice.Body["id"].(float64))

	long := e.receiveAudio(c.ticket.ID, c.sector.ID, "AUD-LONG", transcriptionPhone, 10*60+1)
	deleted := e.receiveAudio(c.ticket.ID, c.sector.ID, "AUD-DEL", transcriptionPhone, 7)
	if _, err := e.Pool.Exec(e.T.Context(), `
		update messages set deleted_at = now(), deletion_scope = 'everyone', deletion_origin = 'customer'
		where id = $1`, deleted); err != nil {
		e.T.Fatal(err)
	}
	unavailable := text("UNAV-1", transcriptionPhone+"@s.whatsapp.net", transcriptionPhone, "")
	unavailable.Type = messaging.TypeMediaUnavailable
	e.receive(c.sector.ID, unavailable)
	unavailableID := e.messageID(c.ticket.ID, "UNAV-1")
	textMessage := e.messageID(c.ticket.ID, "MSG-1")

	for name, tc := range map[string]struct {
		message int64
		token   string
		status  int
	}{
		"sent audio":        {sent, c.anaToken, http.StatusUnprocessableEntity},
		"media unavailable": {unavailableID, c.anaToken, http.StatusUnprocessableEntity},
		"deleted":           {deleted, c.anaToken, http.StatusUnprocessableEntity},
		"too long":          {long, c.anaToken, http.StatusUnprocessableEntity},
		"not audio":         {textMessage, c.anaToken, http.StatusUnprocessableEntity},
		"another sector":    {deleted, c.rhToken, http.StatusForbidden},
		"no session":        {deleted, "", http.StatusUnauthorized},
	} {
		resp := e.transcribe(tc.message, tc.token)
		if resp.Status != tc.status || resp.Body["error"] == nil {
			t.Fatalf("%s: status %d, body %v, want %d", name, resp.Status, resp.Body, tc.status)
		}
		if n := e.transcriptionCount(); n != 0 {
			t.Fatalf("%s: transcriptions = %d, want 0", name, n)
		}
	}

	// Um áudio recebido elegível é aceito, para provar que a recusa era da
	// condição e não da rota.
	ok := e.receiveAudio(c.ticket.ID, c.sector.ID, "AUD-OK", transcriptionPhone, 7)
	if resp := e.transcribe(ok, c.anaToken); resp.Status != http.StatusOK {
		t.Fatalf("valid audio: status %d, body %v", resp.Status, resp.Body)
	}
	e.waitTranscription(ok, "done")
}

// Clicar de novo, em sequência e em paralelo por duas pessoas, não cria uma
// segunda transcrição nem uma segunda execução.
func TestRepeatedTranscribeClicksDoNotCreateASecondTranscription(t *testing.T) {
	t.Parallel()
	c := newConversation(t)
	e := c.e
	audio := e.receiveAudio(c.ticket.ID, c.sector.ID, "AUD-1", transcriptionPhone, 7)
	e.Transcriber.Hold()

	if resp := e.transcribe(audio, c.anaToken); resp.Status != http.StatusOK {
		t.Fatalf("first click: status %d, body %v", resp.Status, resp.Body)
	}
	// A fila já pegou o pedido; o segundo clique devolve o estado atual.
	if resp := e.transcribe(audio, c.biaToken); resp.Status != http.StatusOK ||
		(resp.Body["status"] != "pending" && resp.Body["status"] != "processing") {
		t.Fatalf("second click: status %d, body %v", resp.Status, resp.Body)
	}

	// Duas pessoas clicando ao mesmo tempo, na API, sem o helper do teste.
	const clicks = 8
	statuses := make(chan int, clicks)
	errs := make(chan error, clicks)
	var wg sync.WaitGroup
	for i := 0; i < clicks; i++ {
		token := c.anaToken
		if i%2 == 1 {
			token = c.biaToken
		}
		wg.Add(1)
		go func() {
			defer wg.Done()
			req, err := http.NewRequestWithContext(t.Context(), http.MethodPost,
				fmt.Sprintf("%s/api/messages/%d/transcribe", e.URL, audio), nil)
			if err != nil {
				errs <- err
				return
			}
			req.AddCookie(&http.Cookie{Name: auth.SessionCookie, Value: token})
			resp, err := http.DefaultClient.Do(req)
			if err != nil {
				errs <- err
				return
			}
			defer resp.Body.Close()
			statuses <- resp.StatusCode
		}()
	}
	wg.Wait()
	close(statuses)
	close(errs)
	for err := range errs {
		t.Fatalf("parallel click: %v", err)
	}
	for status := range statuses {
		if status != http.StatusOK {
			t.Fatalf("parallel click: status %d", status)
		}
	}

	e.Transcriber.Release()
	e.waitTranscription(audio, "done")
	if calls := e.Transcriber.Calls(); calls != 1 {
		t.Fatalf("transcriptions asked = %d, want 1", calls)
	}
	if n := e.transcriptionCount(); n != 1 {
		t.Fatalf("transcriptions = %d, want 1", n)
	}
}

// Clicar de novo numa transcrição que não muda de estado não avisa o chamado
// pelo hub: depois dos avisos do primeiro clique, o próximo aviso é o do
// pedido seguinte, de outro chamado.
func TestRepeatedTranscribeWithoutChangeDoesNotNotify(t *testing.T) {
	t.Parallel()
	c := newConversation(t)
	e := c.e
	audio := e.receiveAudio(c.ticket.ID, c.sector.ID, "AUD-1", transcriptionPhone, 7)

	// Outro chamado do mesmo setor, já com áudio: o aviso dele é diferente do
	// primeiro e prova o que veio depois.
	const otherPhone = "5511977776666"
	other := e.queuedTicket(c.sector.ID, "MSG-2", otherPhone)
	otherAudio := e.receiveAudio(other.ID, c.sector.ID, "AUD-2", otherPhone, 7)

	// A assinatura vem antes do primeiro clique e os três avisos dele (pending,
	// processing e done) são consumidos aqui: o aviso de "done" sai logo depois
	// do commit e, se atrasar, chegaria depois da assinatura e se confundiria
	// com um aviso do clique repetido.
	events := e.subscribe(c.anaToken)
	if resp := e.transcribe(audio, c.anaToken); resp.Status != http.StatusOK {
		t.Fatalf("transcribe: status %d, body %v", resp.Status, resp.Body)
	}
	e.waitTranscription(audio, "done")
	first := fmt.Sprintf(`{"type":"ticket","sectorId":%d,"ticketId":%d}`, c.sector.ID, c.ticket.ID)
	for i := 0; i < 3; i++ {
		if got := e.nextFrame(events); got != first {
			t.Fatalf("notice %d of the first click = %s, want %s", i, got, first)
		}
	}

	// Concluída: o clique repetido devolve o texto e não muda nada.
	if resp := e.transcribe(audio, c.anaToken); resp.Status != http.StatusOK ||
		resp.Body["status"] != "done" || resp.Body["text"] != transcriberfake.DefaultText {
		t.Fatalf("repeated click: status %d, body %v", resp.Status, resp.Body)
	}
	if resp := e.transcribe(otherAudio, c.anaToken); resp.Status != http.StatusOK {
		t.Fatalf("next transcribe: status %d, body %v", resp.Status, resp.Body)
	}

	want := fmt.Sprintf(`{"type":"ticket","sectorId":%d,"ticketId":%d}`, c.sector.ID, other.ID)
	if got := e.nextFrame(events); got != want {
		t.Fatalf("first notice = %s, want %s: the repeated click notified the ticket", got, want)
	}
}

// Serviço falso com erro, resposta inválida e demora levam a failed; Tentar de
// novo volta a pending e uma nova execução conclui.
func TestTranscribeFailureAndRetry(t *testing.T) {
	t.Parallel()
	c := newConversation(t)
	e := c.e

	failing := e.receiveAudio(c.ticket.ID, c.sector.ID, "AUD-FAIL", transcriptionPhone, 7)
	e.Transcriber.FailNext()
	if resp := e.transcribe(failing, c.anaToken); resp.Status != http.StatusOK {
		t.Fatalf("transcribe: status %d, body %v", resp.Status, resp.Body)
	}
	row := e.waitTranscription(failing, "failed")
	if row.Text != nil || row.Reason == nil || *row.Reason != "service error" || row.FinishedAt == nil {
		t.Fatalf("failed transcription = %+v", row)
	}

	// Tentar de novo reabre o mesmo pedido e uma nova execução conclui.
	if resp := e.transcribe(failing, c.biaToken); resp.Status != http.StatusOK || resp.Body["status"] != "pending" {
		t.Fatalf("retry: status %d, body %v", resp.Status, resp.Body)
	}
	row = e.waitTranscription(failing, "done")
	var biaID int64
	if err := e.Pool.QueryRow(e.T.Context(), `select id from users where email = 'bia@exemplo.com'`).Scan(&biaID); err != nil {
		e.T.Fatal(err)
	}
	if row.Text == nil || *row.Text != transcriberfake.DefaultText || row.RequestedBy != biaID {
		t.Fatalf("retry transcription = %+v, requested by %d", row, biaID)
	}

	// Resposta inválida do serviço também é falha.
	invalid := e.receiveAudio(c.ticket.ID, c.sector.ID, "AUD-INVALID", transcriptionPhone, 7)
	e.Transcriber.InvalidNext()
	if resp := e.transcribe(invalid, c.anaToken); resp.Status != http.StatusOK {
		t.Fatalf("invalid transcribe: status %d, body %v", resp.Status, resp.Body)
	}
	row = e.waitTranscription(invalid, "failed")
	if row.Reason == nil || *row.Reason != "invalid response" {
		t.Fatalf("invalid transcription = %+v", row)
	}
	if n := e.transcriptionCount(); n != 2 {
		t.Fatalf("transcriptions = %d, want 2", n)
	}
}

// O serviço ocupado com outro áudio responde 429: o pedido volta para pending
// e é tentado de novo mais tarde, sem virar falha.
func TestTranscribeBusyServiceIsRetried(t *testing.T) {
	t.Parallel()
	c := newConversation(t)
	e := c.e
	e.TicketService.SetTranscriptionBusyWait(10 * time.Millisecond)
	audio := e.receiveAudio(c.ticket.ID, c.sector.ID, "AUD-BUSY", transcriptionPhone, 7)
	e.Transcriber.BusyTimes(2)

	if resp := e.transcribe(audio, c.anaToken); resp.Status != http.StatusOK {
		t.Fatalf("transcribe: status %d, body %v", resp.Status, resp.Body)
	}
	row := e.waitTranscription(audio, "done")
	if row.Text == nil || *row.Text != transcriberfake.DefaultText || row.Reason != nil {
		t.Fatalf("transcription = %+v", row)
	}
	// Duas respostas de ocupado e a que conclui: o 429 não foi contado como falha.
	if calls := e.Transcriber.Calls(); calls != 3 {
		t.Fatalf("transcriptions asked = %d, want 3", calls)
	}
	if n := e.transcriptionCount(); n != 1 {
		t.Fatalf("transcriptions = %d, want 1", n)
	}
}

// O áudio que passa do tempo limite vira failed, com um limite curto injetado.
func TestTranscribeTimeoutFails(t *testing.T) {
	t.Parallel()
	e := newTestEnvWith(t, testapi.Options{TranscriptionTimeout: 200 * time.Millisecond})
	contab := e.Sector("Contabilidade")
	e.User("ana@exemplo.com", db.UserRoleAgent, &contab.ID)
	e.connectSector(contab.ID)
	token := e.Login("ana@exemplo.com", testPassword)
	ticket := e.queuedTicket(contab.ID, "MSG-1", transcriptionPhone)
	audio := e.receiveAudio(ticket.ID, contab.ID, "AUD-1", transcriptionPhone, 7)

	e.Transcriber.Hold()
	if resp := e.transcribe(audio, token); resp.Status != http.StatusOK {
		t.Fatalf("transcribe: status %d, body %v", resp.Status, resp.Body)
	}
	row := e.waitTranscription(audio, "failed")
	if row.Reason == nil || *row.Reason != "timeout" {
		t.Fatalf("transcription = %+v", row)
	}
	e.Transcriber.Release()
}

// Ao iniciar, o que ficou processing volta para pending e é processado sem um
// clique novo.
func TestProcessingTranscriptionIsResumedOnStart(t *testing.T) {
	c := newConversation(t)
	e := c.e
	audio := e.receiveAudio(c.ticket.ID, c.sector.ID, "AUD-1", transcriptionPhone, 7)
	e.Transcriber.Hold()
	if resp := e.transcribe(audio, c.anaToken); resp.Status != http.StatusOK {
		t.Fatalf("transcribe: status %d, body %v", resp.Status, resp.Body)
	}
	e.waitTranscription(audio, "processing")

	// Reinício: o servidor fecha com o áudio em andamento, e outro começa no
	// mesmo banco com um serviço falso novo.
	e.Stop()
	restarted := startServerWith(t, e.Pool, testapi.Options{Storage: e.Files})
	row := restarted.waitTranscription(audio, "done")
	if row.Text == nil || *row.Text != transcriberfake.DefaultText {
		t.Fatalf("resumed transcription = %+v", row)
	}
}

// Só um áudio passa pela fila por vez, mesmo com vários pedidos.
func TestOnlyOneTranscriptionRunsAtATime(t *testing.T) {
	t.Parallel()
	c := newConversation(t)
	e := c.e
	first := e.receiveAudio(c.ticket.ID, c.sector.ID, "AUD-1", transcriptionPhone, 7)
	second := e.receiveAudio(c.ticket.ID, c.sector.ID, "AUD-2", transcriptionPhone, 7)
	third := e.receiveAudio(c.ticket.ID, c.sector.ID, "AUD-3", transcriptionPhone, 7)

	e.Transcriber.Hold()
	for i, message := range []int64{first, second, third} {
		token := c.anaToken
		if i%2 == 1 {
			token = c.biaToken
		}
		if resp := e.transcribe(message, token); resp.Status != http.StatusOK {
			t.Fatalf("transcribe %d: status %d, body %v", i, resp.Status, resp.Body)
		}
	}
	e.Transcriber.Release()
	for _, message := range []int64{first, second, third} {
		e.waitTranscription(message, "done")
	}
	if max := e.Transcriber.MaxRunning(); max != 1 {
		t.Fatalf("transcriptions running at the same time = %d, want 1", max)
	}
	var processing int
	if err := e.Pool.QueryRow(e.T.Context(), `select count(*) from message_transcriptions where status = 'processing'`).Scan(&processing); err != nil {
		e.T.Fatal(err)
	}
	if processing != 0 {
		t.Fatalf("transcriptions processing = %d, want 0", processing)
	}
}

// Com TRANSCRIBER_URL vazia, a rota responde que a função está desligada e
// nada entra na fila.
func TestTranscribeFeatureDisabled(t *testing.T) {
	t.Parallel()
	e := newTestEnvWith(t, testapi.Options{WithoutTranscriber: true})
	contab := e.Sector("Contabilidade")
	e.User("ana@exemplo.com", db.UserRoleAgent, &contab.ID)
	e.connectSector(contab.ID)
	token := e.Login("ana@exemplo.com", testPassword)
	ticket := e.queuedTicket(contab.ID, "MSG-1", transcriptionPhone)
	audio := e.receiveAudio(ticket.ID, contab.ID, "AUD-1", transcriptionPhone, 7)

	resp := e.transcribe(audio, token)
	if resp.Status != http.StatusConflict || resp.Body["error"] != "A transcrição de áudio está desligada neste servidor." {
		t.Fatalf("disabled: status %d, body %v", resp.Status, resp.Body)
	}
	if n := e.transcriptionCount(); n != 0 {
		t.Fatalf("transcriptions = %d, want 0", n)
	}
}
