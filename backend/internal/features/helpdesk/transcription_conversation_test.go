package helpdesk_test

import (
	"fmt"
	"net/http"
	"testing"

	"github.com/gcaspp-labs/xet/backend/internal/db"
	"github.com/gcaspp-labs/xet/backend/internal/features/helpdesk/messaging"
	"github.com/gcaspp-labs/xet/backend/internal/testapi"
	"github.com/gcaspp-labs/xet/backend/internal/testapi/transcriberfake"
)

// transcriptionBlockOf returns the transcription block of a message of the
// conversation; nil when the response has transcription: null.
func (e *testEnv) transcriptionBlockOf(ticketID, messageID int64, token string) map[string]any {
	e.T.Helper()
	for _, m := range e.DoList(http.MethodGet, fmt.Sprintf("/api/tickets/%d/messages", ticketID), token) {
		if m["id"] != float64(messageID) {
			continue
		}
		block, ok := m["transcription"].(map[string]any)
		if !ok {
			if m["transcription"] != nil {
				e.T.Fatalf("message %d: transcription = %v", messageID, m["transcription"])
			}
			return nil
		}
		return block
	}
	e.T.Fatalf("message %d not in the conversation of ticket %d", messageID, ticketID)
	return nil
}

// A conversa devolve o estado da transcrição de cada áudio recebido: sem
// pedido, em andamento e concluído com o texto. Todo mundo que vê o chamado
// recebe o mesmo bloco, inclusive no atendimento encerrado.
func TestConversationShowsTheTranscriptionState(t *testing.T) {
	t.Parallel()
	c := newConversation(t)
	e := c.e

	audio := e.receiveAudio(c.ticket.ID, c.sector.ID, "AUD-1", transcriptionPhone, 7)
	if block := e.transcriptionBlockOf(c.ticket.ID, audio, c.anaToken); block == nil ||
		block["status"] != "none" || block["text"] != nil {
		t.Fatalf("without a request: transcription = %v, want none", block)
	}

	e.Transcriber.Hold()
	if resp := e.transcribe(audio, c.anaToken); resp.Status != http.StatusOK {
		t.Fatalf("transcribe: status %d, body %v", resp.Status, resp.Body)
	}
	e.waitTranscription(audio, "processing")
	if block := e.transcriptionBlockOf(c.ticket.ID, audio, c.anaToken); block == nil ||
		block["status"] != "processing" || block["text"] != nil {
		t.Fatalf("in progress: transcription = %v, want processing", block)
	}

	// Na fila: com o serviço ocupado no primeiro áudio, o segundo pedido fica
	// em pending até a sua vez.
	queued := e.receiveAudio(c.ticket.ID, c.sector.ID, "AUD-QUEUED", transcriptionPhone, 7)
	if resp := e.transcribe(queued, c.anaToken); resp.Status != http.StatusOK {
		t.Fatalf("transcribe queued: status %d, body %v", resp.Status, resp.Body)
	}
	if block := e.transcriptionBlockOf(c.ticket.ID, queued, c.anaToken); block == nil ||
		block["status"] != "pending" || block["text"] != nil {
		t.Fatalf("queued: transcription = %v, want pending", block)
	}

	e.Transcriber.Release()
	e.waitTranscription(audio, "done")
	e.waitTranscription(queued, "done")
	// Só a Ana pediu; a Bia e o supervisor veem o mesmo texto.
	for _, token := range []string{c.anaToken, c.biaToken, c.supToken} {
		if block := e.transcriptionBlockOf(c.ticket.ID, audio, token); block == nil ||
			block["status"] != "done" || block["text"] != transcriberfake.DefaultText {
			t.Fatalf("done: transcription = %v, want done with the text", block)
		}
	}

	failed := e.receiveAudio(c.ticket.ID, c.sector.ID, "AUD-FAIL", transcriptionPhone, 7)
	e.Transcriber.FailNext()
	if resp := e.transcribe(failed, c.anaToken); resp.Status != http.StatusOK {
		t.Fatalf("failing transcribe: status %d, body %v", resp.Status, resp.Body)
	}
	e.waitTranscription(failed, "failed")
	if block := e.transcriptionBlockOf(c.ticket.ID, failed, c.anaToken); block == nil ||
		block["status"] != "failed" || block["text"] != nil {
		t.Fatalf("failed: transcription = %v, want failed without the text", block)
	}

	// O detalhe do atendimento encerrado usa a mesma conversa e recebe o mesmo bloco.
	if _, err := e.Pool.Exec(e.T.Context(), `
		update tickets set status = 'closed', assignee_id = $2, ended_at = now(), closed_at = now(),
		       closed_by_id = $2, closure_type = 'transferred', subject = 'Dúvida', resolution = 'Resolvida'
		where id = $1`, c.ticket.ID, c.ana.ID); err != nil {
		e.T.Fatal(err)
	}
	if block := e.transcriptionBlockOf(c.ticket.ID, audio, c.adminToken); block == nil ||
		block["status"] != "done" || block["text"] != transcriberfake.DefaultText {
		t.Fatalf("closed ticket: transcription = %v, want done with the text", block)
	}
}

// Mensagem que não tem o que mostrar devolve transcription: null: áudio
// enviado, mensagem apagada, mídia indisponível e mensagem que não é áudio.
func TestConversationTranscriptionIsNullWithoutSomethingToShow(t *testing.T) {
	t.Parallel()
	c := newConversation(t)
	e := c.e
	c.assign()

	voice := e.sendVoice(c.ticket.ID, c.anaToken, requestA, recordWebM(t, 1), "")
	if voice.Status != http.StatusOK {
		t.Fatalf("send voice: status %d, body %v", voice.Status, voice.Body)
	}
	sent := int64(voice.Body["id"].(float64))

	// A transcrição some junto quando a mensagem é apagada, mesmo concluída.
	deleted := e.receiveAudio(c.ticket.ID, c.sector.ID, "AUD-DEL", transcriptionPhone, 7)
	if resp := e.transcribe(deleted, c.anaToken); resp.Status != http.StatusOK {
		t.Fatalf("transcribe: status %d, body %v", resp.Status, resp.Body)
	}
	e.waitTranscription(deleted, "done")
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

	for name, id := range map[string]int64{
		"sent audio":        sent,
		"deleted":           deleted,
		"media unavailable": unavailableID,
		"not audio":         textMessage,
	} {
		if block := e.transcriptionBlockOf(c.ticket.ID, id, c.anaToken); block != nil {
			t.Fatalf("%s: transcription = %v, want null", name, block)
		}
	}
}

// Áudio acima de 10 minutos devolve too_long, e não none.
func TestConversationAudioTooLongShowsTheLimit(t *testing.T) {
	t.Parallel()
	c := newConversation(t)
	e := c.e
	long := e.receiveAudio(c.ticket.ID, c.sector.ID, "AUD-LONG", transcriptionPhone, 10*60+1)
	if block := e.transcriptionBlockOf(c.ticket.ID, long, c.anaToken); block == nil ||
		block["status"] != "too_long" || block["text"] != nil {
		t.Fatalf("too long: transcription = %v, want too_long", block)
	}
}

// Com TRANSCRIBER_URL vazia, todas as mensagens devolvem transcription: null,
// inclusive uma transcrição já gravada no banco.
func TestConversationTranscriptionIsNullWithTheFeatureOff(t *testing.T) {
	t.Parallel()
	e := newTestEnvWith(t, testapi.Options{WithoutTranscriber: true})
	contab := e.Sector("Contabilidade")
	ana := e.User("ana@exemplo.com", db.UserRoleAgent, &contab.ID)
	e.connectSector(contab.ID)
	token := e.Login("ana@exemplo.com", testPassword)
	ticket := e.queuedTicket(contab.ID, "MSG-1", transcriptionPhone)
	audio := e.receiveAudio(ticket.ID, contab.ID, "AUD-1", transcriptionPhone, 7)

	if _, err := e.Pool.Exec(e.T.Context(), `
		insert into message_transcriptions (message_id, status, text, requested_by_id, requested_at, finished_at)
		values ($1, 'done', 'texto gravado', $2, now(), now())`, audio, ana.ID); err != nil {
		e.T.Fatal(err)
	}

	for name, id := range map[string]int64{
		"audio":     audio,
		"not audio": e.messageID(ticket.ID, "MSG-1"),
	} {
		if block := e.transcriptionBlockOf(ticket.ID, id, token); block != nil {
			t.Fatalf("%s: transcription = %v, want null with the feature off", name, block)
		}
	}
}
