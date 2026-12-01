package helpdesk_test

import (
	"bytes"
	"encoding/binary"
	"encoding/json"
	"fmt"
	"io"
	"mime/multipart"
	"net/http"
	"net/textproto"
	"os/exec"
	"slices"
	"strings"
	"sync"
	"testing"

	"github.com/gcaspp-labs/xet/backend/internal/core/auth"
	"github.com/gcaspp-labs/xet/backend/internal/db"
	"github.com/gcaspp-labs/xet/backend/internal/features/helpdesk"
	"github.com/gcaspp-labs/xet/backend/internal/features/helpdesk/messaging"
)

const (
	requestA = "6f1b6d3e-1d0a-4f5b-9c1e-0a1b2c3d4e5f"
	requestB = "7a2c7e4f-2e1b-4a6c-8d2f-1b2c3d4e5f60"
)

// connectSector links and connects the sector number, as after reading the QR code.
func (e *testEnv) connectSector(sectorID int64) {
	e.T.Helper()
	if err := e.WhatsApp.Connect(e.T.Context(), messaging.Account{SectorID: sectorID, AccountID: fmt.Sprintf("account-%d", sectorID)}); err != nil {
		e.T.Fatal(err)
	}
}

func (e *testEnv) sendText(ticketID int64, token, requestID, body string) response {
	e.T.Helper()
	return e.Do(http.MethodPost, fmt.Sprintf("/api/tickets/%d/messages", ticketID), token,
		map[string]string{"clientRequestId": requestID, "body": body})
}

// sendFile posts a file to the ticket as the panel does, in a multipart form.
func (e *testEnv) sendFile(ticketID int64, token, requestID, name, mimeType string, data []byte, caption string) response {
	e.T.Helper()
	return e.sendForm(ticketID, token, requestID, "file", name, mimeType, data, caption, nil)
}

// sendVoice posts audio recorded in the browser, to go as a voice message.
func (e *testEnv) sendVoice(ticketID int64, token, requestID string, data []byte, caption string) response {
	e.T.Helper()
	return e.sendVoiceAs(ticketID, token, requestID, "gravacao.webm", "audio/webm;codecs=opus", data, caption)
}

// sendVoiceAs posts audio recorded in the browser, in the format of the given
// browser, to go as a voice message.
func (e *testEnv) sendVoiceAs(ticketID int64, token, requestID, name, mimeType string, data []byte, caption string) response {
	e.T.Helper()
	return e.sendForm(ticketID, token, requestID, "voice", name, mimeType, data, caption, nil)
}

// sendForm posts the multipart form of a file or voice message, with any
// extra text fields of the form.
func (e *testEnv) sendForm(ticketID int64, token, requestID, field, name, mimeType string, data []byte, caption string, extra map[string]string) response {
	e.T.Helper()
	var buf bytes.Buffer
	form := multipart.NewWriter(&buf)
	_ = form.WriteField("clientRequestId", requestID)
	_ = form.WriteField("caption", caption)
	for k, v := range extra {
		_ = form.WriteField(k, v)
	}
	header := textproto.MIMEHeader{}
	header.Set("Content-Disposition", fmt.Sprintf(`form-data; name=%q; filename=%q`, field, name))
	header.Set("Content-Type", mimeType)
	part, err := form.CreatePart(header)
	if err != nil {
		e.T.Fatal(err)
	}
	_, _ = part.Write(data)
	_ = form.Close()

	req, err := http.NewRequestWithContext(e.T.Context(), http.MethodPost, fmt.Sprintf("%s/api/tickets/%d/messages", e.URL, ticketID), &buf)
	if err != nil {
		e.T.Fatal(err)
	}
	req.Header.Set("Content-Type", form.FormDataContentType())
	req.AddCookie(&http.Cookie{Name: auth.SessionCookie, Value: token})
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		e.T.Fatal(err)
	}
	defer resp.Body.Close()
	out := response{Status: resp.StatusCode}
	raw, _ := io.ReadAll(resp.Body)
	_ = json.Unmarshal(raw, &out.Body)
	return out
}

// get returns the raw response of a GET, for routes that answer with a list or a file.
func (e *testEnv) get(path, token string) (int, http.Header, []byte) {
	e.T.Helper()
	req, err := http.NewRequestWithContext(e.T.Context(), http.MethodGet, e.URL+path, nil)
	if err != nil {
		e.T.Fatal(err)
	}
	req.AddCookie(&http.Cookie{Name: auth.SessionCookie, Value: token})
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		e.T.Fatal(err)
	}
	defer resp.Body.Close()
	raw, _ := io.ReadAll(resp.Body)
	return resp.StatusCode, resp.Header, raw
}

// outbound returns the messages of the ticket sent by the sector.
func (e *testEnv) outbound(ticketID int64) []messageRow {
	e.T.Helper()
	var out []messageRow
	for _, m := range e.messages(ticketID) {
		if m.Direction == "outbound" {
			out = append(out, m)
		}
	}
	return out
}

func (e *testEnv) failureReason(messageID int64) *string {
	e.T.Helper()
	var reason *string
	if err := e.Pool.QueryRow(e.T.Context(), "select failure_reason from messages where id = $1", messageID).Scan(&reason); err != nil {
		e.T.Fatal(err)
	}
	return reason
}

func str(p *string) string {
	if p == nil {
		return "<nil>"
	}
	return *p
}

// conversation is a sector with a connected number, an assigned ticket and
// users of every role.
type conversation struct {
	e          *testEnv
	sector     db.Sector
	ticket     ticketRow
	ana        db.User // assignee
	anaToken   string
	biaToken   string // agent of the same sector
	supToken   string
	adminToken string
	rhToken    string // agent of another sector
}

func newConversation(t *testing.T) conversation {
	t.Helper()
	e := newTestEnv(t, nil)
	c := conversation{e: e, sector: e.Sector("Contabilidade")}
	rh := e.Sector("RH")
	c.ana = e.User("ana@exemplo.com", db.UserRoleAgent, &c.sector.ID)
	e.User("bia@exemplo.com", db.UserRoleAgent, &c.sector.ID)
	e.User("sup@exemplo.com", db.UserRoleSupervisor, &c.sector.ID)
	e.User("admin@exemplo.com", db.UserRoleAdmin, nil)
	e.User("rh@exemplo.com", db.UserRoleAgent, &rh.ID)
	c.anaToken = e.Login("ana@exemplo.com", testPassword)
	c.biaToken = e.Login("bia@exemplo.com", testPassword)
	c.supToken = e.Login("sup@exemplo.com", testPassword)
	c.adminToken = e.Login("admin@exemplo.com", testPassword)
	c.rhToken = e.Login("rh@exemplo.com", testPassword)

	e.connectSector(c.sector.ID)
	c.ticket = e.queuedTicket(c.sector.ID, "MSG-1", "5511988887777")
	return c
}

func (c conversation) assign() {
	c.e.T.Helper()
	if resp := c.e.assign(c.ticket.ID, c.anaToken); resp.Status != http.StatusOK {
		c.e.T.Fatalf("assign: status %d", resp.Status)
	}
}

func TestEmojiTextReachesMessagingProvider(t *testing.T) {
	t.Parallel()
	c := newConversation(t)
	c.assign()
	response := c.e.sendText(c.ticket.ID, c.anaToken, requestA, "Olá ❤️")
	if response.Status != http.StatusOK || response.Body["status"] != "sent" {
		t.Fatalf("send: status %d, body %v", response.Status, response.Body)
	}
	sent := c.e.WhatsApp.SentMessages()
	if len(sent) != 1 {
		t.Fatalf("sent to provider = %+v", sent)
	}
	msg, ok := sent[0].(messaging.TextMessage)
	if !ok || msg.Body != "*ana@exemplo.com:*\nOlá ❤️" {
		t.Fatalf("provider message = %+v", sent[0])
	}
}

func TestOnlyTheAssigneeReplies(t *testing.T) {
	t.Parallel()
	c := newConversation(t)
	e := c.e

	// Na fila, sem responsável, ninguém responde.
	if resp := e.sendText(c.ticket.ID, c.anaToken, requestA, "Bom dia"); resp.Status != http.StatusForbidden {
		t.Fatalf("queued ticket: status %d", resp.Status)
	}
	c.assign()

	// Outros usuários são bloqueados no backend, mesmo chamando a API diretamente.
	for name, token := range map[string]string{
		"agent of the sector": c.biaToken, "supervisor": c.supToken, "admin": c.adminToken, "other sector": c.rhToken,
	} {
		resp := e.sendText(c.ticket.ID, token, requestA, "Posso ajudar?")
		if resp.Status != http.StatusForbidden {
			t.Fatalf("%s: status %d", name, resp.Status)
		}
		file := e.sendFile(c.ticket.ID, token, requestB, "nota.pdf", "application/pdf", []byte("%PDF"), "")
		if file.Status != http.StatusForbidden {
			t.Fatalf("%s sending a file: status %d", name, file.Status)
		}
	}
	if resp := e.sendText(c.ticket.ID, "", requestA, "Oi"); resp.Status != http.StatusUnauthorized {
		t.Fatalf("without session: status %d", resp.Status)
	}
	if got := e.outbound(c.ticket.ID); len(got) != 0 {
		t.Fatalf("blocked senders recorded messages: %+v", got)
	}
	if sent := e.WhatsApp.SentMessages(); len(sent) != 0 {
		t.Fatalf("blocked senders reached WhatsApp: %+v", sent)
	}

	resp := e.sendText(c.ticket.ID, c.anaToken, requestA, "Bom dia, em que posso ajudar?")
	if resp.Status != http.StatusOK || resp.Body["status"] != "sent" {
		t.Fatalf("assignee: status %d, body %v", resp.Status, resp.Body)
	}
	got := e.outbound(c.ticket.ID)
	if len(got) != 1 {
		t.Fatalf("outbound messages = %+v", got)
	}
	m := got[0]
	if m.Origin != "agent" || m.AuthorID == nil || *m.AuthorID != c.ana.ID || m.Type != "text" ||
		str(m.Body) != "*ana@exemplo.com:*\nBom dia, em que posso ajudar?" || str(m.Status) != "sent" || m.ExternalMessageID == nil {
		t.Fatalf("sent message = %+v", m)
	}
	sent := e.WhatsApp.SentMessages()
	if len(sent) != 1 {
		t.Fatalf("sent to WhatsApp = %+v", sent)
	}
	if msg, ok := sent[0].(messaging.TextMessage); !ok || msg.To != "5511988887777@s.whatsapp.net" ||
		msg.SectorID != c.sector.ID || msg.Body != "*ana@exemplo.com:*\nBom dia, em que posso ajudar?" || msg.IdempotencyKey != requestA {
		t.Fatalf("WhatsApp message = %+v", sent[0])
	}

	// A conversa mostra recebidas e enviadas, com quem enviou.
	status, _, raw := e.get(fmt.Sprintf("/api/tickets/%d/messages", c.ticket.ID), c.biaToken)
	var conv []map[string]any
	_ = json.Unmarshal(raw, &conv)
	if status != http.StatusOK || len(conv) != 2 || conv[0]["origin"] != "customer" || conv[1]["origin"] != "agent" ||
		conv[1]["author"].(map[string]any)["name"] != "ana@exemplo.com" || conv[1]["status"] != "sent" {
		t.Fatalf("conversation: status %d, %v", status, conv)
	}
	if status, _, _ := e.get(fmt.Sprintf("/api/tickets/%d/messages", c.ticket.ID), c.rhToken); status != http.StatusForbidden {
		t.Fatalf("conversation from another sector: status %d", status)
	}
	if status, _, _ := e.get(fmt.Sprintf("/api/tickets/%d", c.ticket.ID), c.rhToken); status != http.StatusForbidden {
		t.Fatalf("ticket from another sector: status %d", status)
	}

	// Encerrado, nem o responsável responde.
	e.closeTicket(c.ticket.ID, c.ana.ID, e.Organization(c.supToken, "Prefeitura", ""))
	if resp := e.sendText(c.ticket.ID, c.anaToken, requestB, "Mais alguma coisa?"); resp.Status != http.StatusConflict {
		t.Fatalf("closed ticket: status %d", resp.Status)
	}
}

func TestSendingIsIdempotent(t *testing.T) {
	t.Parallel()
	c := newConversation(t)
	e := c.e
	c.assign()

	// Cliques repetidos e simultâneos com o mesmo identificador geram uma única mensagem.
	const attempts = 8
	statuses := make([]int, attempts)
	ids := make([]any, attempts)
	var wg sync.WaitGroup
	start := make(chan struct{})
	for i := range attempts {
		wg.Go(func() {
			<-start
			resp := e.sendText(c.ticket.ID, c.anaToken, requestA, "Segue o boleto")
			statuses[i], ids[i] = resp.Status, resp.Body["id"]
		})
	}
	close(start)
	wg.Wait()
	for i := range attempts {
		if statuses[i] != http.StatusOK || ids[i] != ids[0] {
			t.Fatalf("attempt %d: status %d, id %v (first %v)", i, statuses[i], ids[i], ids[0])
		}
	}
	if got := e.outbound(c.ticket.ID); len(got) != 1 {
		t.Fatalf("messages recorded = %d, want 1", len(got))
	}
	if sent := e.WhatsApp.SentMessages(); len(sent) != 1 {
		t.Fatalf("messages sent = %d, want 1", len(sent))
	}

	// Repetir depois devolve a mesma mensagem, sem reenviar.
	resp := e.sendText(c.ticket.ID, c.anaToken, requestA, "Segue o boleto")
	if resp.Status != http.StatusOK || resp.Body["id"] != ids[0] || resp.Body["status"] != "sent" {
		t.Fatalf("repeated request: status %d, body %v", resp.Status, resp.Body)
	}
	if sent := e.WhatsApp.SentMessages(); len(sent) != 1 {
		t.Fatalf("repeated request resent: %d messages", len(sent))
	}

	// O identificador de um envio não serve para outro chamado.
	other := e.queuedTicket(c.sector.ID, "MSG-2", "5511977776666")
	if r := e.assign(other.ID, c.anaToken); r.Status != http.StatusOK {
		t.Fatalf("assign other: status %d", r.Status)
	}
	if r := e.sendText(other.ID, c.anaToken, requestA, "Outro"); r.Status != http.StatusConflict {
		t.Fatalf("request id of another ticket: status %d", r.Status)
	}
	// Mensagem vazia ou identificador inválido não é aceito.
	if r := e.sendText(c.ticket.ID, c.anaToken, requestB, "   "); r.Status != http.StatusUnprocessableEntity {
		t.Fatalf("blank message: status %d", r.Status)
	}
	if r := e.sendText(c.ticket.ID, c.anaToken, "abc", "Oi"); r.Status != http.StatusUnprocessableEntity {
		t.Fatalf("invalid request id: status %d", r.Status)
	}
}

func TestSendingFiles(t *testing.T) {
	t.Parallel()
	c := newConversation(t)
	e := c.e
	c.assign()

	png := append([]byte("\x89PNG\r\n\x1a\n"), make([]byte, 32)...)
	resp := e.sendFile(c.ticket.ID, c.anaToken, requestA, "foto.png", "image/png", png, "Comprovante")
	if resp.Status != http.StatusOK || resp.Body["status"] != "sent" {
		t.Fatalf("image: status %d, body %v", resp.Status, resp.Body)
	}
	pdf := []byte("%PDF-1.7 balancete")
	resp = e.sendFile(c.ticket.ID, c.anaToken, requestB, "balancete.pdf", "application/pdf", pdf, "")
	if resp.Status != http.StatusOK || resp.Body["status"] != "sent" {
		t.Fatalf("document: status %d, body %v", resp.Status, resp.Body)
	}

	got := e.outbound(c.ticket.ID)
	if len(got) != 2 || got[0].Type != "image" || str(got[0].Body) != "*ana@exemplo.com:*\nComprovante" || got[1].Type != "document" || str(got[1].Body) != "*ana@exemplo.com:*" {
		t.Fatalf("file messages = %+v", got)
	}
	if f := e.media(*got[1].MediaID); f.MimeType != "application/pdf" || str(f.FileName) != "balancete.pdf" || f.SizeBytes != int64(len(pdf)) {
		t.Fatalf("document file = %+v", f)
	}
	sent := e.WhatsApp.SentMessages()
	img, ok := sent[0].(messaging.MediaMessage)
	if !ok || img.Type != messaging.TypeImage || img.Caption != "*ana@exemplo.com:*\nComprovante" || !bytes.Equal(img.Media.Data, png) {
		t.Fatalf("image sent = %+v", sent[0])
	}
	doc, ok := sent[1].(messaging.MediaMessage)
	if !ok || doc.Type != messaging.TypeDocument || doc.Media.FileName != "balancete.pdf" || doc.Caption != "*ana@exemplo.com:*" || !bytes.Equal(doc.Media.Data, pdf) {
		t.Fatalf("document sent = %+v", sent[1])
	}

	// O arquivo é baixado por quem vê o chamado, e só por ele.
	path := fmt.Sprintf("/api/media/%d", *got[1].MediaID)
	status, header, body := e.get(path, c.biaToken)
	if status != http.StatusOK || !bytes.Equal(body, pdf) || header.Get("Content-Type") != "application/pdf" ||
		!strings.Contains(header.Get("Content-Disposition"), "balancete.pdf") {
		t.Fatalf("download: status %d, headers %v", status, header)
	}
	if status, _, _ := e.get(path, c.rhToken); status != http.StatusForbidden {
		t.Fatalf("download from another sector: status %d", status)
	}
	if status, _, _ := e.get("/api/media/999999", c.biaToken); status != http.StatusNotFound {
		t.Fatalf("unknown file: status %d", status)
	}

	// Acima de 16 MB, o arquivo é recusado antes de qualquer registro.
	big := make([]byte, 16<<20+1)
	if r := e.sendFile(c.ticket.ID, c.anaToken, "8b3d8f50-3f2c-4b7d-9e30-2c3d4e5f6071", "grande.zip", "application/zip", big, ""); r.Status != http.StatusRequestEntityTooLarge {
		t.Fatalf("large file: status %d", r.Status)
	}
	if got := e.outbound(c.ticket.ID); len(got) != 2 {
		t.Fatalf("large file recorded: %d messages", len(got))
	}
}

// recordWebM makes a WebM/Opus recording like the browser's, with a tone
// of the given seconds.
func recordWebM(t *testing.T, seconds int) []byte {
	t.Helper()
	out, err := exec.CommandContext(t.Context(), "ffmpeg", "-hide_banner", "-loglevel", "error", "-nostdin",
		"-f", "lavfi", "-i", fmt.Sprintf("sine=frequency=440:duration=%d", seconds),
		"-c:a", "libopus", "-f", "webm", "pipe:1").Output()
	if err != nil {
		t.Fatalf("ffmpeg: %v", err)
	}
	return out
}

// recordMP4 makes an MP4/AAC recording like Safari's, with a tone of the
// given seconds, fragmented as the browser writes to a stream.
func recordMP4(t *testing.T, seconds int) []byte {
	t.Helper()
	out, err := exec.CommandContext(t.Context(), "ffmpeg", "-hide_banner", "-loglevel", "error", "-nostdin",
		"-f", "lavfi", "-i", fmt.Sprintf("sine=frequency=440:duration=%d", seconds),
		"-c:a", "aac", "-movflags", "frag_keyframe+empty_moov", "-f", "mp4", "pipe:1").Output()
	if err != nil {
		t.Fatalf("ffmpeg: %v", err)
	}
	return out
}

// opusInputRate reads the sample rate of an OGG/Opus file from the OpusHead
// header: the rate written next to "audio/ogg; codecs=opus". It is what the
// WhatsApp apps look at to accept a voice note (#399).
func opusInputRate(t *testing.T, ogg []byte) int {
	t.Helper()
	head := bytes.Index(ogg, []byte("OpusHead"))
	if head < 0 || len(ogg) < head+16 {
		t.Fatalf("no OpusHead in the voice file")
	}
	return int(binary.LittleEndian.Uint32(ogg[head+12 : head+16]))
}

// voiceStart reads where the decoded stream of an OGG/Opus file starts, in
// 48 kHz samples: the granule of the first audio page minus its packets
// (ToVoice encodes 20 ms Opus frames, so each packet is 960 samples) minus
// the pre-skip of the Opus header. A note recorded by the phone starts at 0;
// a non-zero start is what WhatsApp Web and the desktop apps refuse with
// "This audio is no longer available" (#587).
func voiceStart(t *testing.T, ogg []byte) int {
	t.Helper()
	head := bytes.Index(ogg, []byte("OpusHead"))
	if head < 0 || len(ogg) < head+12 {
		t.Fatalf("no OpusHead in the voice file")
	}
	preSkip := int(binary.LittleEndian.Uint16(ogg[head+10 : head+12]))
	page := 0
	for i := 0; i+27 <= len(ogg); {
		if string(ogg[i:i+4]) != "OggS" {
			t.Fatalf("no OGG page at byte %d of the voice file", i)
		}
		granule := int64(binary.LittleEndian.Uint64(ogg[i+6 : i+14]))
		segments := int(ogg[i+26])
		if i+27+segments > len(ogg) {
			t.Fatalf("truncated OGG page at byte %d of the voice file", i)
		}
		lacing := ogg[i+27 : i+27+segments]
		body, packets := 0, 0
		for _, l := range lacing {
			body += int(l)
			if l < 255 {
				packets++
			}
		}
		i += 27 + segments + body
		// The first two pages are OpusHead and OpusTags; the first page after
		// them carries the audio.
		if page >= 2 {
			return int(granule) - packets*960 - preSkip
		}
		page++
	}
	t.Fatalf("no audio page in the voice file")
	return 0
}

func TestRecordedAudioGoesAsVoiceMessage(t *testing.T) {
	t.Parallel()
	c := newConversation(t)
	e := c.e
	c.assign()
	webm := recordWebM(t, 2)

	// Só o responsável envia áudio; a gravação recusada não deixa registro.
	if r := e.sendVoice(c.ticket.ID, c.biaToken, requestB, webm, ""); r.Status != http.StatusForbidden {
		t.Fatalf("voice by another agent: status %d", r.Status)
	}
	// Conteúdo que não é áudio é recusado com uma mensagem clara.
	if r := e.sendVoice(c.ticket.ID, c.anaToken, requestB, []byte("não é áudio"), ""); r.Status != http.StatusUnprocessableEntity {
		t.Fatalf("invalid audio: status %d, body %v", r.Status, r.Body)
	}
	if got := e.outbound(c.ticket.ID); len(got) != 0 {
		t.Fatalf("refused audio recorded: %+v", got)
	}

	// A legenda é ignorada: mensagem de voz não tem texto.
	resp := e.sendVoice(c.ticket.ID, c.anaToken, requestA, webm, "legenda indevida")
	if resp.Status != http.StatusOK || resp.Body["status"] != "sent" {
		t.Fatalf("voice: status %d, body %v", resp.Status, resp.Body)
	}
	got := e.outbound(c.ticket.ID)
	if len(got) != 1 || got[0].Type != "audio" || got[0].Body != nil || got[0].MediaID == nil {
		t.Fatalf("voice message = %+v", got)
	}
	file := e.media(*got[0].MediaID)
	if file.MimeType != "audio/ogg; codecs=opus" || file.FileName != nil {
		t.Fatalf("voice file = %+v", file)
	}

	// Convertido para OGG/Opus a 16 kHz e enviado como áudio, com a duração da
	// gravação e a onda que o WhatsApp desenha ao lado da nota de voz.
	sent := e.WhatsApp.SentMessages()
	if len(sent) != 1 {
		t.Fatalf("sent %d messages, want 1", len(sent))
	}
	voice, ok := sent[0].(messaging.MediaMessage)
	if !ok || voice.Type != messaging.TypeAudio || voice.Media.MimeType != "audio/ogg; codecs=opus" ||
		voice.Media.DurationSeconds != 2 || voice.Caption != "" || !bytes.HasPrefix(voice.Media.Data, []byte("OggS")) {
		t.Fatalf("voice sent = type %s, mime %q, seconds %d, caption %q", voice.Type, voice.Media.MimeType, voice.Media.DurationSeconds, voice.Caption)
	}
	if rate := opusInputRate(t, voice.Media.Data); rate != 16000 {
		t.Fatalf("opus input rate = %d, want 16000", rate)
	}
	if start := voiceStart(t, voice.Media.Data); start != 0 {
		t.Fatalf("voice starts at %d samples, want 0", start)
	}
	if len(voice.Media.Waveform) != 64 {
		t.Fatalf("waveform has %d values, want 64", len(voice.Media.Waveform))
	}
	loudest := byte(0)
	for _, level := range voice.Media.Waveform {
		if level > 100 {
			t.Fatalf("waveform value %d, want 0 to 100", level)
		}
		loudest = max(loudest, level)
	}
	// O tom gravado tem som: a onda não pode vir toda zerada.
	if loudest != 100 {
		t.Fatalf("waveform loudest value = %d, want 100", loudest)
	}
	// O que vai para o WhatsApp é o mesmo arquivo guardado, que o painel toca.
	stored, err := e.Files.Open(t.Context(), file.StorageKey)
	if err != nil {
		t.Fatalf("open stored voice: %v", err)
	}
	defer func() { _ = stored.Close() }()
	raw, err := io.ReadAll(stored)
	if err != nil {
		t.Fatalf("read stored voice: %v", err)
	}
	if !bytes.Equal(raw, voice.Media.Data) {
		t.Fatalf("voice sent differs from the stored file: %d bytes sent, %d stored", len(voice.Media.Data), len(raw))
	}

	// A conversa informa a duração do áudio, para o painel mostrar ao lado do player.
	status, _, raw := e.get(fmt.Sprintf("/api/tickets/%d/messages", c.ticket.ID), c.biaToken)
	var listed []struct {
		Media *struct {
			DurationSeconds *int32 `json:"durationSeconds"`
		} `json:"media"`
	}
	if err := json.Unmarshal(raw, &listed); status != http.StatusOK || err != nil {
		t.Fatalf("list messages: status %d, error %v", status, err)
	}
	last := listed[len(listed)-1]
	if last.Media == nil || last.Media.DurationSeconds == nil || *last.Media.DurationSeconds != 2 {
		t.Fatalf("listed voice media = %+v", last.Media)
	}

	// Repetir o envio devolve a mesma mensagem, sem converter nem enviar de novo.
	if r := e.sendVoice(c.ticket.ID, c.anaToken, requestA, webm, ""); r.Status != http.StatusOK || id(r.Body) != got[0].ID {
		t.Fatalf("repeated voice: status %d, body %v", r.Status, r.Body)
	}
	if sent := e.WhatsApp.SentMessages(); len(sent) != 1 {
		t.Fatalf("repeated voice sent again: %d messages", len(sent))
	}
	if n := e.Count("media_files"); n != 1 {
		t.Fatalf("media files = %d, want 1", n)
	}

	// O player do painel busca trechos do arquivo para avançar e voltar.
	req, err := http.NewRequestWithContext(t.Context(), http.MethodGet, fmt.Sprintf("%s/api/media/%d", e.URL, *got[0].MediaID), nil)
	if err != nil {
		t.Fatal(err)
	}
	req.Header.Set("Range", "bytes=0-3")
	req.AddCookie(&http.Cookie{Name: auth.SessionCookie, Value: c.biaToken})
	res, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	defer res.Body.Close()
	part, _ := io.ReadAll(res.Body)
	if res.StatusCode != http.StatusPartialContent || string(part) != "OggS" || res.Header.Get("Content-Type") != "audio/ogg; codecs=opus" ||
		!strings.HasPrefix(res.Header.Get("Content-Disposition"), "inline") {
		t.Fatalf("range: status %d, body %q, headers %v", res.StatusCode, part, res.Header)
	}
}

func TestSafariRecordingGoesAsVoiceMessage(t *testing.T) {
	t.Parallel()
	c := newConversation(t)
	e := c.e
	c.assign()

	// O Safari manda MP4/AAC; a nota passa pelo mesmo ffmpeg e sai a 16 kHz com
	// a onda, como a gravação do Chrome (#399). O iPhone de verdade não dá
	// para testar aqui: fica anotado na PR.
	resp := e.sendVoiceAs(c.ticket.ID, c.anaToken, requestA, "gravacao.mp4", "audio/mp4", recordMP4(t, 2), "")
	if resp.Status != http.StatusOK || resp.Body["status"] != "sent" {
		t.Fatalf("safari voice: status %d, body %v", resp.Status, resp.Body)
	}
	sent := e.WhatsApp.SentMessages()
	if len(sent) != 1 {
		t.Fatalf("sent %d messages, want 1", len(sent))
	}
	voice, ok := sent[0].(messaging.MediaMessage)
	if !ok || voice.Type != messaging.TypeAudio || !bytes.HasPrefix(voice.Media.Data, []byte("OggS")) ||
		voice.Media.MimeType != "audio/ogg; codecs=opus" || voice.Media.DurationSeconds != 2 {
		t.Fatalf("voice sent = %#v", sent[0])
	}
	if rate := opusInputRate(t, voice.Media.Data); rate != 16000 {
		t.Fatalf("opus input rate = %d, want 16000", rate)
	}
	if start := voiceStart(t, voice.Media.Data); start != 0 {
		t.Fatalf("voice starts at %d samples, want 0", start)
	}
	if len(voice.Media.Waveform) != 64 || slices.Max(voice.Media.Waveform) != 100 {
		t.Fatalf("waveform = %d values, loudest %d", len(voice.Media.Waveform), slices.Max(voice.Media.Waveform))
	}
}

func TestDeliveryStatusOnlyMovesForward(t *testing.T) {
	t.Parallel()
	c := newConversation(t)
	e := c.e
	c.assign()
	events := e.subscribe(c.biaToken)

	if r := e.sendText(c.ticket.ID, c.anaToken, requestA, "Bom dia"); r.Status != http.StatusOK {
		t.Fatalf("send: status %d", r.Status)
	}
	// Gravada como pendente e atualizada após o envio: os dois avisos saem depois do commit.
	for range 2 {
		if ev := e.nextEvent(events); ev != helpdesk.TicketChanged(c.sector.ID, c.ticket.ID) {
			t.Fatalf("event = %+v", ev)
		}
	}
	msg := e.outbound(c.ticket.ID)[0]
	external := *msg.ExternalMessageID

	steps := []struct {
		status messaging.DeliveryStatus
		want   string
	}{
		{messaging.DeliveryDelivered, "delivered"},
		{messaging.DeliveryRead, "read"},
		// Confirmação de entrega atrasada não desfaz a leitura.
		{messaging.DeliveryDelivered, "read"},
		{messaging.DeliveryFailed, "read"},
	}
	for _, step := range steps {
		if err := e.WhatsApp.UpdateStatus(t.Context(), c.sector.ID, step.status, external); err != nil {
			t.Fatal(err)
		}
		if got := str(e.outbound(c.ticket.ID)[0].Status); got != step.want {
			t.Fatalf("after %s: status %s, want %s", step.status, got, step.want)
		}
	}
	// Só as mudanças efetivas avisam o painel.
	for range 2 {
		if ev := e.nextEvent(events); ev != helpdesk.TicketChanged(c.sector.ID, c.ticket.ID) {
			t.Fatalf("status event = %+v", ev)
		}
	}

	// Status de outro setor com o mesmo identificador não afeta a mensagem.
	other := e.Sector("Tributos")
	if err := e.WhatsApp.UpdateStatus(t.Context(), other.ID, messaging.DeliveryFailed, external); err != nil {
		t.Fatal(err)
	}
	if got := str(e.outbound(c.ticket.ID)[0].Status); got != "read" {
		t.Fatalf("status from another sector changed the message: %s", got)
	}
}

// O prefixo é o apelido atual de quem envia e fica gravado: reenviar ou repetir a
// requisição não o aplica de novo, e trocar o apelido só muda as mensagens seguintes.
func TestMessagesCarryTheNicknameOfTheSender(t *testing.T) {
	t.Parallel()
	c := newConversation(t)
	e := c.e
	c.assign()
	path := fmt.Sprintf("/api/users/%d", c.ana.ID)
	rename := func(nickname string) {
		t.Helper()
		resp := e.Do(http.MethodPut, path, c.adminToken, map[string]any{
			"name": "ana@exemplo.com", "nickname": nickname, "email": "ana@exemplo.com",
			"role": "agent", "sectorId": c.sector.ID, "active": true,
		})
		if resp.Status != http.StatusOK {
			t.Fatalf("rename: status %d, body %v", resp.Status, resp.Body)
		}
	}
	rename("Ana Souza")
	const (
		requestD = "9c4e9a6b-4a3d-4c8e-8f41-3d4e5f607182"
		requestE = "ad5fab7c-5b4e-4d9f-9a52-4e5f60718293"
	)

	// Texto; a repetição com o mesmo identificador devolve a mesma mensagem.
	first := e.sendText(c.ticket.ID, c.anaToken, requestA, "Primeira linha\nSegunda linha")
	if first.Status != http.StatusOK {
		t.Fatalf("send: status %d, body %v", first.Status, first.Body)
	}
	if r := e.sendText(c.ticket.ID, c.anaToken, requestA, "Primeira linha\nSegunda linha"); r.Status != http.StatusOK || id(r.Body) != id(first.Body) {
		t.Fatalf("repeated: status %d, body %v", r.Status, r.Body)
	}

	// Legenda em branco é anexo sem legenda.
	pdf := []byte("%PDF-1.7 balancete")
	if r := e.sendFile(c.ticket.ID, c.anaToken, requestB, "balancete.pdf", "application/pdf", pdf, "   "); r.Status != http.StatusOK {
		t.Fatalf("file: status %d, body %v", r.Status, r.Body)
	}

	// Falha com o apelido antigo; o reenvio depois da troca repete o texto gravado.
	if err := e.WhatsApp.Drop(t.Context(), c.sector.ID); err != nil {
		t.Fatal(err)
	}
	failed := e.sendText(c.ticket.ID, c.anaToken, requestC, "Segue o boleto")
	if failed.Status != http.StatusOK || failed.Body["status"] != "failed" {
		t.Fatalf("send while disconnected: status %d, body %v", failed.Status, failed.Body)
	}
	e.connectSector(c.sector.ID)
	rename("Aninha")
	retryPath := fmt.Sprintf("/api/messages/%d/retry", id(failed.Body))
	if r := e.Do(http.MethodPost, retryPath, c.anaToken, nil); r.Status != http.StatusOK || r.Body["status"] != "sent" {
		t.Fatalf("retry: status %d, body %v", r.Status, r.Body)
	}

	// A mensagem seguinte já sai com o apelido novo.
	if r := e.sendText(c.ticket.ID, c.anaToken, requestD, "Mais alguma dúvida?"); r.Status != http.StatusOK {
		t.Fatalf("send after rename: status %d, body %v", r.Status, r.Body)
	}

	got := e.outbound(c.ticket.ID)
	want := []string{"*Ana Souza:*\nPrimeira linha\nSegunda linha", "*Ana Souza:*", "*Ana Souza:*\nSegue o boleto", "*Aninha:*\nMais alguma dúvida?"}
	if len(got) != len(want) {
		t.Fatalf("messages = %+v", got)
	}
	for i, m := range got {
		if str(m.Body) != want[i] {
			t.Fatalf("message %d = %q, want %q", i, str(m.Body), want[i])
		}
	}
	var delivered []string
	for _, m := range e.WhatsApp.SentMessages() {
		switch msg := m.(type) {
		case messaging.TextMessage:
			delivered = append(delivered, msg.Body)
		case messaging.MediaMessage:
			delivered = append(delivered, msg.Caption)
		}
	}
	if !slices.Equal(delivered, want) {
		t.Fatalf("sent to WhatsApp = %q, want %q", delivered, want)
	}

	// Texto vazio continua recusado, sem virar uma mensagem só com o prefixo.
	if r := e.sendText(c.ticket.ID, c.anaToken, requestE, "   "); r.Status != http.StatusUnprocessableEntity {
		t.Fatalf("blank text: status %d", r.Status)
	}
	if got := e.outbound(c.ticket.ID); len(got) != len(want) {
		t.Fatalf("blank text created a message: %+v", got)
	}
}

func TestFailedMessageIsRetriedByTheAssignee(t *testing.T) {
	t.Parallel()
	c := newConversation(t)
	e := c.e
	c.assign()

	// Número desconectado: a mensagem fica registrada como falha, sem reenvio automático.
	if err := e.WhatsApp.Drop(t.Context(), c.sector.ID); err != nil {
		t.Fatal(err)
	}
	resp := e.sendText(c.ticket.ID, c.anaToken, requestA, "Segue o boleto")
	if resp.Status != http.StatusOK || resp.Body["status"] != "failed" || resp.Body["failureReason"] != "Número do setor desconectado." {
		t.Fatalf("send while disconnected: status %d, body %v", resp.Status, resp.Body)
	}
	msgID := int64(resp.Body["id"].(float64))
	retryPath := fmt.Sprintf("/api/messages/%d/retry", msgID)

	if r := e.Do(http.MethodPost, retryPath, c.anaToken, nil); r.Status != http.StatusOK || r.Body["status"] != "failed" {
		t.Fatalf("retry while disconnected: status %d, body %v", r.Status, r.Body)
	}
	e.connectSector(c.sector.ID)
	for name, token := range map[string]string{"agent of the sector": c.biaToken, "supervisor": c.supToken, "other sector": c.rhToken} {
		if r := e.Do(http.MethodPost, retryPath, token, nil); r.Status != http.StatusForbidden {
			t.Fatalf("retry by %s: status %d", name, r.Status)
		}
	}
	if r := e.Do(http.MethodPost, retryPath, c.anaToken, nil); r.Status != http.StatusOK || r.Body["status"] != "sent" {
		t.Fatalf("retry: status %d, body %v", r.Status, r.Body)
	}
	if reason := e.failureReason(msgID); reason != nil {
		t.Fatalf("failure reason kept after sending: %s", *reason)
	}
	// Mensagem já enviada não é reenviada.
	if r := e.Do(http.MethodPost, retryPath, c.anaToken, nil); r.Status != http.StatusConflict {
		t.Fatalf("retry of a sent message: status %d", r.Status)
	}
	if got := e.outbound(c.ticket.ID); len(got) != 1 {
		t.Fatalf("retries created messages: %+v", got)
	}
	if sent := e.WhatsApp.SentMessages(); len(sent) != 1 || sent[0].(messaging.TextMessage).IdempotencyKey != requestA {
		t.Fatalf("sent to WhatsApp = %+v", sent)
	}
	// Mensagem recebida não tem reenvio.
	inbound := e.messages(c.ticket.ID)[0]
	if r := e.Do(http.MethodPost, fmt.Sprintf("/api/messages/%d/retry", inbound.ID), c.anaToken, nil); r.Status != http.StatusConflict {
		t.Fatalf("retry of a received message: status %d", r.Status)
	}
}

func TestPendingMessagesFailOnRestart(t *testing.T) {
	t.Parallel()
	c := newConversation(t)
	e := c.e
	c.assign()

	if r := e.sendText(c.ticket.ID, c.anaToken, requestA, "Bom dia"); r.Status != http.StatusOK {
		t.Fatalf("send: status %d", r.Status)
	}
	msgID := e.outbound(c.ticket.ID)[0].ID
	// O serviço parou entre gravar a mensagem e receber a resposta do WhatsApp.
	if _, err := e.Pool.Exec(t.Context(), "update messages set status = 'pending', external_message_id = null where id = $1", msgID); err != nil {
		t.Fatal(err)
	}

	restarted := startServer(t, e.Pool, nil)
	n, err := restarted.TicketService.FailPending(t.Context())
	if err != nil || n != 1 {
		t.Fatalf("fail pending: %d, %v", n, err)
	}
	if got := restarted.outbound(c.ticket.ID)[0]; str(got.Status) != "failed" || str(restarted.failureReason(msgID)) != "O serviço foi reiniciado durante o envio." {
		t.Fatalf("after restart: %+v", got)
	}

	// O responsável reenvia com a mesma chave, sem duplicar no WhatsApp.
	restarted.connectSector(c.sector.ID)
	token := restarted.Login("ana@exemplo.com", testPassword)
	r := restarted.Do(http.MethodPost, fmt.Sprintf("/api/messages/%d/retry", msgID), token, nil)
	if r.Status != http.StatusOK || r.Body["status"] != "sent" {
		t.Fatalf("retry after restart: status %d, body %v", r.Status, r.Body)
	}
	if got := restarted.outbound(c.ticket.ID)[0]; str(got.ExternalMessageID) != "fake-msg-"+requestA {
		t.Fatalf("external id after retry = %s", str(got.ExternalMessageID))
	}
}

// Notas internas e "Falou com" saíram do sistema: as rotas deixam de existir
// e o detalhe do chamado não traz mais o campo.
func TestInternalNotesAndSpokeWithRemoved(t *testing.T) {
	t.Parallel()
	c := newConversation(t)
	e := c.e
	c.assign()
	notesPath := fmt.Sprintf("/api/tickets/%d/notes", c.ticket.ID)
	spokePath := fmt.Sprintf("/api/tickets/%d/spoke-with", c.ticket.ID)

	for name, token := range map[string]string{"assignee": c.anaToken, "supervisor": c.supToken, "admin": c.adminToken} {
		if r := e.Do(http.MethodPost, notesPath, token, map[string]string{"body": "Cliente pediu retorno à tarde"}); r.Status != http.StatusNotFound {
			t.Fatalf("create note by %s: status %d", name, r.Status)
		}
		if status, _, _ := e.get(notesPath, token); status != http.StatusNotFound {
			t.Fatalf("list notes by %s: status %d", name, status)
		}
		if r := e.Do(http.MethodPut, spokePath, token, map[string]string{"spokeWith": "Maria"}); r.Status != http.StatusNotFound {
			t.Fatalf("spoke with by %s: status %d", name, r.Status)
		}
	}

	detail := e.Do(http.MethodGet, fmt.Sprintf("/api/tickets/%d", c.ticket.ID), c.biaToken, nil)
	if _, ok := detail.Body["spokeWith"]; ok || detail.Status != http.StatusOK ||
		detail.Body["assignee"].(map[string]any)["name"] != "ana@exemplo.com" || detail.Body["protocol"] != c.ticket.Protocol {
		t.Fatalf("ticket detail: status %d, body %v", detail.Status, detail.Body)
	}
}

func TestHistoryByContactAndOrganization(t *testing.T) {
	t.Parallel()
	e := newTestEnv(t, nil)
	contab := e.Sector("Contabilidade")
	rh := e.Sector("RH")
	ana := e.User("ana@exemplo.com", db.UserRoleAgent, &contab.ID)
	e.User("sup@exemplo.com", db.UserRoleSupervisor, &contab.ID)
	e.User("rh@exemplo.com", db.UserRoleAgent, &rh.ID)
	e.User("admin@exemplo.com", db.UserRoleAdmin, nil)
	anaToken := e.Login("ana@exemplo.com", testPassword)
	supToken := e.Login("sup@exemplo.com", testPassword)
	rhToken := e.Login("rh@exemplo.com", testPassword)
	adminToken := e.Login("admin@exemplo.com", testPassword)

	org := e.Organization(supToken, "Câmara Municipal", "")
	maria := e.Contact(anaToken, "Maria", "5511988887777", org, contab.ID)
	joao := e.Contact(anaToken, "João", "5511977776666", org, contab.ID)

	// Maria: um chamado encerrado e outro aberto na Contabilidade, e um no RH. João: um na Contabilidade.
	first := e.queuedTicket(contab.ID, "M-1", "5511988887777")
	e.closeTicket(first.ID, ana.ID, org)
	second := e.queuedTicket(contab.ID, "M-2", "5511988887777")
	rhTicket := e.queuedTicket(rh.ID, "M-3", "5511988887777")
	joaoTicket := e.queuedTicket(contab.ID, "J-1", "5511977776666")

	ids := func(list []map[string]any) []int64 {
		out := make([]int64, len(list))
		for i, item := range list {
			out[i] = id(item)
		}
		return out
	}
	check := func(name string, got []int64, want ...int64) {
		t.Helper()
		if fmt.Sprint(got) != fmt.Sprint(want) {
			t.Fatalf("%s = %v, want %v", name, got, want)
		}
	}

	contactPath := fmt.Sprintf("/api/contacts/%d/tickets", maria)
	orgPath := fmt.Sprintf("/api/organizations/%d/tickets", org)
	// Do mais recente ao mais antigo, só dos setores do usuário.
	check("contact history of the sector", ids(e.DoPageItems(contactPath, anaToken)), second.ID, first.ID)
	check("contact history of another sector", ids(e.DoPageItems(contactPath, rhToken)), rhTicket.ID)
	check("contact history for the admin", ids(e.DoPageItems(contactPath, adminToken)), rhTicket.ID, second.ID, first.ID)
	check("organization history of the sector", ids(e.DoPageItems(orgPath, anaToken)), joaoTicket.ID, second.ID, first.ID)
	check("organization history of another sector", ids(e.DoPageItems(orgPath, rhToken)), rhTicket.ID)
	check("history of João", ids(e.DoPageItems(fmt.Sprintf("/api/contacts/%d/tickets", joao), anaToken)), joaoTicket.ID)

	list := e.DoPageItems(contactPath, anaToken)
	if list[1]["status"] != "closed" || list[1]["subject"] != "Dúvida" || list[1]["sectorName"] != "Contabilidade" ||
		list[1]["organizationName"] != "Câmara Municipal" || list[1]["municipalityName"] != "Itu" || list[1]["closedAt"] == nil {
		t.Fatalf("closed ticket in history = %v", list[1])
	}
	// A conversa de um chamado encerrado continua acessível a quem vê o setor.
	if status, _, _ := e.get(fmt.Sprintf("/api/tickets/%d/messages", first.ID), anaToken); status != http.StatusOK {
		t.Fatalf("messages of a closed ticket: status %d", status)
	}
	if status, _, _ := e.get(fmt.Sprintf("/api/tickets/%d/messages", first.ID), rhToken); status != http.StatusForbidden {
		t.Fatalf("messages of a closed ticket from another sector: status %d", status)
	}
}
