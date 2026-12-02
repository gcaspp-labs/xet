package helpdesk_test

import (
	"fmt"
	"net/http"
	"net/url"
	"strings"
	"testing"
	"time"
	"unicode/utf8"
)

// historySearch is the contact history of a conversation, where the tests add
// closed tickets and messages and search them.
type historySearch struct {
	conversation
	org  int64
	path string
	next int
}

func newHistorySearch(t *testing.T) *historySearch {
	t.Helper()
	c := newConversation(t)
	return &historySearch{
		conversation: c,
		org:          c.e.Organization(c.supToken, "Prefeitura de Campinas", ""),
		path:         fmt.Sprintf("/api/contacts/%d/tickets", c.ticket.ContactID),
		next:         1000, // the protocol of the open ticket comes from the counter
	}
}

// ticket registers a closed ticket of the contact in the sector of the
// conversation, arriving right after the previous one of the test.
func (h *historySearch) addTicket(subject, resolution string) int64 {
	h.e.T.Helper()
	var id int64
	err := h.e.Pool.QueryRow(h.e.T.Context(), `
		insert into tickets (protocol, sector_id, contact_id, organization_id, status, assignee_id,
		    arrived_at, started_at, ended_at, closed_at, closed_by_id, closure_type, subject, resolution)
		values ($1, $2, $3, $4, 'closed', $5,
		    timestamptz '2026-01-01' + $6 * interval '1 minute', now(), now(), now(), $5, 'resolved', $7, $8)
		returning id`,
		fmt.Sprintf("8100-%06d", h.next), h.sector.ID, h.ticket.ContactID, h.org, h.ana.ID, h.next, subject, resolution).Scan(&id)
	if err != nil {
		h.e.T.Fatal(err)
	}
	h.next++
	return id
}

// message records a message of the ticket, received from the customer.
func (h *historySearch) message(ticketID int64, body string, sentAt time.Time) int64 {
	h.e.T.Helper()
	var id int64
	err := h.e.Pool.QueryRow(h.e.T.Context(), `
		insert into messages (ticket_id, sector_id, contact_id, direction, origin, type, body, status, sent_at)
		values ($1, $2, $3, 'inbound', 'customer', 'text', $4, 'sent', $5)
		returning id`,
		ticketID, h.sector.ID, h.ticket.ContactID, body, sentAt).Scan(&id)
	if err != nil {
		h.e.T.Fatal(err)
	}
	return id
}

// caption records an image received from the customer, whose body is the
// caption.
func (h *historySearch) caption(ticketID int64, body string, sentAt time.Time) int64 {
	h.e.T.Helper()
	var id int64
	err := h.e.Pool.QueryRow(h.e.T.Context(), `
		insert into messages (ticket_id, sector_id, contact_id, direction, origin, type, body, media_id, status, sent_at)
		values ($1, $2, $3, 'inbound', 'customer', 'image', $4, $5, 'sent', $6)
		returning id`,
		ticketID, h.sector.ID, h.ticket.ContactID, body, h.e.MediaFile(fmt.Sprintf("history-%d.jpg", sentAt.UnixNano())), sentAt).Scan(&id)
	if err != nil {
		h.e.T.Fatal(err)
	}
	return id
}

// search runs the history as ana with the term, through the API.
func (h *historySearch) search(token, q string) []map[string]any {
	h.e.T.Helper()
	return h.page(token, "?q="+url.QueryEscape(q))
}

func (h *historySearch) page(token, query string) []map[string]any {
	h.e.T.Helper()
	resp := h.e.Do(http.MethodGet, h.path+query, token, nil)
	if resp.Status != http.StatusOK {
		h.e.T.Fatalf("history%s: status %d, body %v", query, resp.Status, resp.Body)
	}
	items, ok := resp.Body["items"].([]any)
	if !ok {
		h.e.T.Fatalf("history%s: items %v", query, resp.Body["items"])
	}
	out := make([]map[string]any, len(items))
	for i, item := range items {
		out[i] = item.(map[string]any)
	}
	return out
}

// result is a page of the history and its response, to check the total; the
// query starts with ?.
func (h *historySearch) result(token, query string) ([]map[string]any, response) {
	h.e.T.Helper()
	items, resp := h.e.DoPage(h.path+query, token)
	if resp.Status != http.StatusOK {
		h.e.T.Fatalf("history%s: status %d, body %v", query, resp.Status, resp.Body)
	}
	return items, resp
}

// ticketProtocol is the protocol of the n-th ticket the test registered.
func ticketProtocol(n int) string {
	return fmt.Sprintf("8100-%06d", 999+n)
}

func protocols(items []map[string]any) string {
	var out []string
	for _, item := range items {
		out = append(out, item["protocol"].(string))
	}
	return fmt.Sprint(out)
}

// match returns the match of the protocol in the result, failing the test when
// the ticket carries none.
func match(t *testing.T, items []map[string]any, protocol string) map[string]any {
	t.Helper()
	for _, item := range items {
		if item["protocol"] != protocol {
			continue
		}
		m, ok := item["match"].(map[string]any)
		if !ok {
			t.Fatalf("match of %s: %v", protocol, item["match"])
		}
		return m
	}
	t.Fatalf("ticket %s not found in %v", protocol, protocols(items))
	return nil
}

func excerpt(t *testing.T, items []map[string]any, protocol string) string {
	t.Helper()
	value, ok := match(t, items, protocol)["excerpt"].(string)
	if !ok {
		t.Fatalf("excerpt of %s: %v", protocol, match(t, items, protocol))
	}
	return value
}

// O termo achado na mensagem, no assunto ou na resolução filtra o histórico e
// volta com o campo e o trecho.
func TestContactHistorySearchFindsMessageSubjectAndResolution(t *testing.T) {
	t.Parallel()
	h := newHistorySearch(t)
	message := h.addTicket("Outro assunto", "Enviada por e-mail")
	h.message(message, "Preciso da NOTA FISCAL, por favor.", time.Date(2026, 1, 5, 10, 0, 0, 0, time.UTC))
	h.addTicket("Segunda via de Nota Fiscal", "Enviada por e-mail")
	h.addTicket("Férias", "Nota fiscal emitida no sistema")
	other := h.addTicket("Contracheque", "Enviada por e-mail")
	h.message(other, "Bom dia, tudo bem?", time.Date(2026, 1, 5, 10, 0, 0, 0, time.UTC))

	items := h.search(h.anaToken, "nota fiscal")
	want := fmt.Sprint([]string{ticketProtocol(3), ticketProtocol(2), ticketProtocol(1)})
	if got := protocols(items); got != want {
		t.Fatalf("protocols %s, esperado %s", got, want)
	}
	if field := match(t, items, ticketProtocol(2))["field"]; field != "subject" {
		t.Errorf("assunto: campo %v", field)
	}
	if text := excerpt(t, items, ticketProtocol(2)); !strings.Contains(text, "Nota Fiscal") {
		t.Errorf("assunto: trecho %q sem o termo como foi escrito", text)
	}
	if field := match(t, items, ticketProtocol(3))["field"]; field != "resolution" {
		t.Errorf("resolução: campo %v", field)
	}
	if text := excerpt(t, items, ticketProtocol(3)); !strings.Contains(text, "Nota fiscal") {
		t.Errorf("resolução: trecho %q sem o termo como foi escrito", text)
	}
	if field := match(t, items, ticketProtocol(1))["field"]; field != "message" {
		t.Errorf("mensagem: campo %v", field)
	}
	if text := excerpt(t, items, ticketProtocol(1)); !strings.Contains(text, "NOTA FISCAL") {
		t.Errorf("mensagem: trecho %q sem o termo como foi escrito", text)
	}

	// A legenda do anexo também é buscada.
	caption := h.addTicket("Comprovante", "Recebido")
	h.caption(caption, "Segue o comprovante do aluguel", time.Date(2026, 1, 5, 10, 0, 0, 0, time.UTC))
	items = h.search(h.anaToken, "ALUGUEL")
	if len(items) != 1 || match(t, items, ticketProtocol(5))["field"] != "message" {
		t.Fatalf("legenda: %v", items)
	}

	// Sem a busca, o histórico é o de sempre, sem match.
	items = h.page(h.anaToken, "")
	if len(items) != 6 || items[0]["match"] != nil {
		t.Fatalf("sem busca: %v", items)
	}
}

// A busca ignora maiúsculas e acentos, como as outras do XET.
func TestContactHistorySearchIgnoresCaseAndAccents(t *testing.T) {
	t.Parallel()
	h := newHistorySearch(t)
	h.addTicket("Férias regulamentares", "Aprovado")
	h.addTicket("Licença prêmio", "Deferida")

	for _, q := range []string{"FÉRIAS", "ferias", "Férias"} {
		if items := h.search(h.anaToken, q); len(items) != 1 || items[0]["subject"] != "Férias regulamentares" {
			t.Errorf("q=%q: %v", q, protocols(items))
		}
	}
	for _, q := range []string{"LICENCA PREMIO", "licença prêmio", "  licenca  "} {
		if items := h.search(h.anaToken, q); len(items) != 1 || items[0]["subject"] != "Licença prêmio" {
			t.Errorf("q=%q: %v", q, protocols(items))
		}
	}
	if items := h.search(h.anaToken, "licenca premio extra"); len(items) != 0 {
		t.Errorf("termo a mais: %v", protocols(items))
	}
}

// Mensagem excluída não entra na busca, e a editada conta pelo texto atual.
func TestContactHistorySearchIgnoresDeletedMessagesAndUsesTheCurrentText(t *testing.T) {
	t.Parallel()
	h := newHistorySearch(t)
	deleted := h.addTicket("Assunto", "Resolução")
	message := h.message(deleted, "conteúdo sigiloso", time.Date(2026, 1, 5, 10, 0, 0, 0, time.UTC))
	if _, err := h.e.Pool.Exec(h.e.T.Context(), `
		update messages set deleted_at = now(), deletion_scope = 'local', deletion_origin = 'customer'
		where id = $1`, message); err != nil {
		t.Fatal(err)
	}
	edited := h.addTicket("Assunto", "Resolução")
	message = h.message(edited, "texto original", time.Date(2026, 1, 5, 11, 0, 0, 0, time.UTC))
	if _, err := h.e.Pool.Exec(h.e.T.Context(),
		"update messages set body = 'texto revisado', edited_at = now() where id = $1", message); err != nil {
		t.Fatal(err)
	}

	if items := h.search(h.anaToken, "sigiloso"); len(items) != 0 {
		t.Errorf("mensagem excluída veio: %v", protocols(items))
	}
	if items := h.search(h.anaToken, "original"); len(items) != 0 {
		t.Errorf("versão antiga veio: %v", protocols(items))
	}
	items := h.search(h.anaToken, "revisado")
	if got := protocols(items); got != fmt.Sprint([]string{ticketProtocol(2)}) {
		t.Fatalf("texto atual: %s", got)
	}
	if text := excerpt(t, items, ticketProtocol(2)); !strings.Contains(text, "texto revisado") {
		t.Errorf("trecho %q não é o texto atual", text)
	}
}

// A busca respeita os setores do usuário; o administrador vê todos.
func TestContactHistorySearchStaysInTheSectorsOfTheUser(t *testing.T) {
	t.Parallel()
	h := newHistorySearch(t)
	rh, err := h.e.Q.GetUserByEmail(h.e.T.Context(), "rh@exemplo.com")
	if err != nil {
		t.Fatal(err)
	}
	var ticket int64
	err = h.e.Pool.QueryRow(h.e.T.Context(), `
		insert into tickets (protocol, sector_id, contact_id, organization_id, status, assignee_id,
		    arrived_at, started_at, ended_at, closed_at, closed_by_id, closure_type, subject, resolution)
		values ('8100-900001', $1, $2, $3, 'closed', $4, now(), now(), now(), now(), $4, 'resolved',
		    'Licença prêmio', 'Deferida') returning id`,
		*rh.SectorID, h.ticket.ContactID, h.org, h.ana.ID).Scan(&ticket)
	if err != nil {
		t.Fatal(err)
	}

	if items := h.search(h.anaToken, "licenca"); len(items) != 0 {
		t.Errorf("outro setor veio para o atendente: %v", protocols(items))
	}
	if items := h.search(h.rhToken, "licenca"); len(items) != 1 || id(items[0]) != ticket {
		t.Errorf("setor do RH: %v", protocols(items))
	}
	if items := h.search(h.adminToken, "licenca"); len(items) != 1 || id(items[0]) != ticket {
		t.Errorf("administrador: %v", protocols(items))
	}
}

// A paginação de 20 continua, e o total acompanha o filtro.
func TestContactHistorySearchPaginates(t *testing.T) {
	t.Parallel()
	h := newHistorySearch(t)
	for i := 1; i <= 21; i++ {
		h.addTicket(fmt.Sprintf("Pendência de pagamento %02d", i), "Enviada")
	}
	items, resp := h.result(h.anaToken, "?q=pendencia")
	if resp.Body["total"] != float64(21) || resp.Body["page"] != float64(1) || len(items) != 20 {
		t.Fatalf("primeira página: total %v, page %v, itens %d", resp.Body["total"], resp.Body["page"], len(items))
	}
	if items[0]["protocol"] != ticketProtocol(21) || items[19]["protocol"] != ticketProtocol(2) {
		t.Errorf("ordem da primeira página: %s", protocols(items))
	}
	items, resp = h.result(h.anaToken, "?q=pendencia&page=2")
	if resp.Body["total"] != float64(21) || resp.Body["page"] != float64(2) || len(items) != 1 {
		t.Fatalf("segunda página: total %v, page %v, itens %d", resp.Body["total"], resp.Body["page"], len(items))
	}
	if items[0]["protocol"] != ticketProtocol(1) {
		t.Errorf("segunda página: %s", protocols(items))
	}
	// O total considera o filtro, não o histórico inteiro.
	if _, resp := h.result(h.anaToken, "?q="+url.QueryEscape("pagamento 20")); resp.Body["total"] != float64(1) {
		t.Errorf("total do termo específico: %v", resp.Body["total"])
	}
	// A página pedida além da última volta para a última do filtro.
	if items, resp := h.result(h.anaToken, "?q="+url.QueryEscape("pagamento 20")+"&page=9"); resp.Body["page"] != float64(1) || len(items) != 1 {
		t.Errorf("página além da última: page %v, itens %d", resp.Body["page"], len(items))
	}
}

// Menos de dois caracteres, depois de aparar os espaços, é o mesmo que sem
// busca.
func TestContactHistorySearchIgnoresShortTerms(t *testing.T) {
	t.Parallel()
	h := newHistorySearch(t)
	h.addTicket("Nota fiscal", "Enviada")
	all := h.page(h.anaToken, "")
	for _, q := range []string{"", " ", "   ", "a", " á "} {
		items := h.search(h.anaToken, q)
		if got, want := protocols(items), protocols(all); got != want {
			t.Errorf("q=%q: %s, esperado %s", q, got, want)
		}
		for _, item := range items {
			if item["match"] != nil {
				t.Errorf("q=%q: match sem busca: %v", q, item["match"])
			}
		}
	}
	// Duas letras já buscam.
	if items := h.search(h.anaToken, "no"); len(items) == 0 {
		t.Error("duas letras não buscaram")
	}
}

// O trecho tem até 120 caracteres, com reticências quando cortado, e é da
// mensagem mais recente que casa.
func TestContactHistorySearchExcerpt(t *testing.T) {
	t.Parallel()
	h := newHistorySearch(t)
	loud := h.addTicket("Assunto", "Resolução")
	h.message(loud, strings.Repeat("palavra ", 30)+"Alvo especial"+strings.Repeat(" resto", 60),
		time.Date(2026, 1, 5, 10, 0, 0, 0, time.UTC))
	items := h.search(h.anaToken, "alvo especial")
	text := excerpt(t, items, ticketProtocol(1))
	if n := utf8.RuneCountInString(text); n > 120 {
		t.Errorf("trecho com %d caracteres: %q", n, text)
	}
	if !strings.Contains(text, "Alvo especial") {
		t.Errorf("trecho %q sem o termo", text)
	}
	if !strings.HasPrefix(text, "…") || !strings.HasSuffix(text, "…") {
		t.Errorf("trecho %q sem as reticências dos dois lados", text)
	}

	// Termo perto do começo: sem reticências no começo.
	near := h.addTicket("Assunto", "Resolução")
	h.message(near, "Alvo no começo"+strings.Repeat(" resto", 60), time.Date(2026, 1, 5, 11, 0, 0, 0, time.UTC))
	text = excerpt(t, h.search(h.anaToken, "alvo no começo"), ticketProtocol(2))
	if strings.HasPrefix(text, "…") || !strings.HasSuffix(text, "…") || !strings.Contains(text, "Alvo no começo") {
		t.Errorf("trecho perto do começo: %q", text)
	}

	// Várias mensagens casam: vale a mais recente.
	latest := h.addTicket("Assunto", "Resolução")
	h.message(latest, "o alvo antigo", time.Date(2026, 1, 5, 12, 0, 0, 0, time.UTC))
	h.message(latest, "o alvo atual", time.Date(2026, 1, 5, 13, 0, 0, 0, time.UTC))
	text = excerpt(t, h.search(h.anaToken, "alvo"), ticketProtocol(3))
	if !strings.Contains(text, "alvo atual") {
		t.Errorf("trecho %q não é da mensagem mais recente", text)
	}
}

// O trecho é contado no texto como foi escrito, não no texto sem acentos: um
// caractere que o unaccent transforma em vários ("…" vira "...") não desloca
// a posição, e o termo sai no trecho mesmo com muitos deles antes.
func TestContactHistorySearchExcerptPosition(t *testing.T) {
	t.Parallel()
	h := newHistorySearch(t)

	// Termo no fim: nada foi cortado depois dele.
	end := h.addTicket("Assunto", "Resolução")
	h.message(end, strings.Repeat("b", 200)+"assunto do fim", time.Date(2026, 1, 5, 10, 0, 0, 0, time.UTC))
	text := excerpt(t, h.search(h.anaToken, "assunto do fim"), ticketProtocol(1))
	if !strings.HasPrefix(text, "…") || strings.HasSuffix(text, "…") || !strings.Contains(text, "assunto do fim") {
		t.Errorf("termo no fim: %q", text)
	}

	// Texto de exatamente 120 caracteres volta inteiro, sem reticências.
	exact := h.addTicket("Assunto", "Resolução")
	body := "alvo " + strings.Repeat("x", 120-5)
	if n := utf8.RuneCountInString(body); n != 120 {
		t.Fatalf("corpo com %d caracteres", n)
	}
	h.message(exact, body, time.Date(2026, 1, 5, 11, 0, 0, 0, time.UTC))
	if text := excerpt(t, h.search(h.anaToken, "alvo"), ticketProtocol(2)); text != body {
		t.Errorf("texto de 120 caracteres mudou: %q", text)
	}

	// Muitos "…" antes do termo: a posição continua no texto original.
	punct := h.addTicket("Assunto", "Resolução")
	h.message(punct, strings.Repeat("…", 200)+"alvo certo", time.Date(2026, 1, 5, 12, 0, 0, 0, time.UTC))
	text = excerpt(t, h.search(h.anaToken, "alvo certo"), ticketProtocol(3))
	if !strings.Contains(text, "alvo certo") {
		t.Errorf("reticências antes do termo: trecho %q sem o termo", text)
	}

	// Um símbolo que o unaccent troca por outro texto ("©" vira "(c)") também
	// sai no trecho como foi escrito.
	symbol := h.addTicket("Assunto", "Resolução")
	h.message(symbol, strings.Repeat("x", 200)+" © "+strings.Repeat("y", 200), time.Date(2026, 1, 5, 13, 0, 0, 0, time.UTC))
	text = excerpt(t, h.search(h.anaToken, "(c)"), ticketProtocol(4))
	if !strings.Contains(text, "©") {
		t.Errorf("símbolo antes do termo: trecho %q sem o símbolo", text)
	}
}

// Um achado por chamado: com o termo na mensagem e no assunto, vale a
// mensagem.
func TestContactHistorySearchOneHitPerTicket(t *testing.T) {
	t.Parallel()
	h := newHistorySearch(t)
	both := h.addTicket("Nota fiscal", "Nota fiscal enviada")
	h.message(both, "A nota fiscal segue em anexo", time.Date(2026, 1, 5, 10, 0, 0, 0, time.UTC))
	// Assunto e resolução: vale o assunto.
	h.addTicket("Nota fiscal", "Nota fiscal enviada")

	items := h.search(h.anaToken, "nota fiscal")
	if got := protocols(items); got != fmt.Sprint([]string{ticketProtocol(2), ticketProtocol(1)}) {
		t.Fatalf("chamados repetidos: %s", got)
	}
	if field := match(t, items, ticketProtocol(1))["field"]; field != "message" {
		t.Errorf("mensagem e assunto: campo %v", field)
	}
	if text := excerpt(t, items, ticketProtocol(1)); !strings.Contains(text, "segue em anexo") {
		t.Errorf("mensagem e assunto: trecho %q não é da mensagem", text)
	}
	if field := match(t, items, ticketProtocol(2))["field"]; field != "subject" {
		t.Errorf("assunto e resolução: campo %v", field)
	}
}

// audio records an audio received from the customer, without a body.
func (h *historySearch) audio(ticketID int64, sentAt time.Time) int64 {
	h.e.T.Helper()
	var id int64
	err := h.e.Pool.QueryRow(h.e.T.Context(), `
		insert into messages (ticket_id, sector_id, contact_id, direction, origin, type, media_id, status, sent_at)
		values ($1, $2, $3, 'inbound', 'customer', 'audio', $4, 'sent', $5)
		returning id`,
		ticketID, h.sector.ID, h.ticket.ContactID,
		h.e.MediaFile(fmt.Sprintf("history-%d-%d.ogg", ticketID, sentAt.UnixNano())), sentAt).Scan(&id)
	if err != nil {
		h.e.T.Fatal(err)
	}
	return id
}

// transcription records the state of the transcription of an audio, as the
// queue of the backend would: done carries the text, failed the short reason.
func (h *historySearch) transcription(messageID int64, status, text string) {
	h.e.T.Helper()
	if _, err := h.e.Pool.Exec(h.e.T.Context(), `
		insert into message_transcriptions (message_id, status, text, failure_reason, requested_by_id, requested_at, finished_at)
		values ($1, $2::text::message_transcription_status,
		    case when $2::text = 'done' then $3::text end,
		    case when $2::text = 'failed' then $3::text end,
		    $4, now(),
		    case when $2::text in ('done', 'failed') then now() end)`,
		messageID, status, text, h.ana.ID); err != nil {
		h.e.T.Fatal(err)
	}
}

// O termo dito num áudio com a transcrição pronta filtra o histórico e volta como
// transcrição, com o trecho do texto da transcrição.
func TestContactHistorySearchFindsTranscription(t *testing.T) {
	t.Parallel()
	h := newHistorySearch(t)
	spoken := h.addTicket("Outro assunto", "Enviada por e-mail")
	h.transcription(h.audio(spoken, time.Date(2026, 1, 5, 10, 0, 0, 0, time.UTC)),
		"done", "O alvará da obra venceu no mês passado")
	other := h.addTicket("Contracheque", "Enviada por e-mail")
	h.message(other, "Bom dia, tudo bem?", time.Date(2026, 1, 5, 10, 0, 0, 0, time.UTC))

	items := h.search(h.anaToken, "ALVARA")
	if got := protocols(items); got != fmt.Sprint([]string{ticketProtocol(1)}) {
		t.Fatalf("chamados: %s", got)
	}
	if field := match(t, items, ticketProtocol(1))["field"]; field != "transcription" {
		t.Errorf("campo %v", field)
	}
	if text := excerpt(t, items, ticketProtocol(1)); !strings.Contains(text, "alvará") {
		t.Errorf("trecho %q sem a transcrição como foi escrita", text)
	}

	// Sem a busca, o histórico é o de sempre, sem match.
	items = h.page(h.anaToken, "")
	if len(items) != 3 || items[0]["match"] != nil {
		t.Fatalf("sem busca: %v", items)
	}
}

// Transcrição que ainda não terminou não casa: o texto só existe em done, e o
// motivo da falha não é buscado.
func TestContactHistorySearchSkipsUnfinishedTranscriptions(t *testing.T) {
	t.Parallel()
	h := newHistorySearch(t)
	for _, status := range []string{"pending", "processing"} {
		ticket := h.addTicket("Assunto", "Resolução")
		h.transcription(h.audio(ticket, time.Date(2026, 1, 5, 10, 0, 0, 0, time.UTC)), status, "")
	}
	failed := h.addTicket("Assunto", "Resolução")
	h.transcription(h.audio(failed, time.Date(2026, 1, 5, 11, 0, 0, 0, time.UTC)),
		"failed", "falha com o alvo dentro")

	if items := h.search(h.anaToken, "alvo"); len(items) != 0 {
		t.Errorf("transcrição não concluída veio: %v", protocols(items))
	}
}

// Áudio excluído não casa pela transcrição, mesmo com a linha da transcrição
// ainda no banco.
func TestContactHistorySearchSkipsTranscriptionOfDeletedAudio(t *testing.T) {
	t.Parallel()
	h := newHistorySearch(t)
	ticket := h.addTicket("Assunto", "Resolução")
	audio := h.audio(ticket, time.Date(2026, 1, 5, 10, 0, 0, 0, time.UTC))
	h.transcription(audio, "done", "O alvo estava neste áudio")
	if _, err := h.e.Pool.Exec(h.e.T.Context(), `
		update messages set deleted_at = now(), deletion_scope = 'local', deletion_origin = 'customer'
		where id = $1`, audio); err != nil {
		t.Fatal(err)
	}

	if items := h.search(h.anaToken, "alvo"); len(items) != 0 {
		t.Errorf("áudio excluído veio pela transcrição: %v", protocols(items))
	}
}

// A mensagem continua na frente da transcrição, que vem antes do assunto e da
// resolução.
func TestContactHistorySearchTranscriptionOrderInTheHit(t *testing.T) {
	t.Parallel()
	h := newHistorySearch(t)

	// Mensagem e transcrição: vale a mensagem.
	both := h.addTicket("Assunto", "Resolução")
	h.message(both, "o alvo na mensagem", time.Date(2026, 1, 5, 10, 0, 0, 0, time.UTC))
	h.transcription(h.audio(both, time.Date(2026, 1, 5, 10, 1, 0, 0, time.UTC)),
		"done", "o alvo no áudio")

	// Transcrição e assunto: vale a transcrição.
	withSubject := h.addTicket("o alvo no assunto", "Resolução")
	h.transcription(h.audio(withSubject, time.Date(2026, 1, 5, 10, 2, 0, 0, time.UTC)),
		"done", "o alvo no áudio")

	// Transcrição e resolução: vale a transcrição.
	withResolution := h.addTicket("Assunto", "o alvo na resolução")
	h.transcription(h.audio(withResolution, time.Date(2026, 1, 5, 10, 3, 0, 0, time.UTC)),
		"done", "o alvo no áudio")

	items := h.search(h.anaToken, "alvo")
	if got := protocols(items); got != fmt.Sprint([]string{ticketProtocol(3), ticketProtocol(2), ticketProtocol(1)}) {
		t.Fatalf("chamados: %s", got)
	}
	for _, tc := range []struct {
		protocol int
		field    string
		excerpt  string
	}{
		{1, "message", "na mensagem"},
		{2, "transcription", "no áudio"},
		{3, "transcription", "no áudio"},
	} {
		if field := match(t, items, ticketProtocol(tc.protocol))["field"]; field != tc.field {
			t.Errorf("chamado %d: campo %v, esperado %s", tc.protocol, field, tc.field)
		}
		if text := excerpt(t, items, ticketProtocol(tc.protocol)); !strings.Contains(text, tc.excerpt) {
			t.Errorf("chamado %d: trecho %q não é de %s", tc.protocol, text, tc.field)
		}
	}
}

// O histórico do órgão não tem busca: as colunas de achado vêm vazias e a
// resposta não muda, com match nulo, mesmo que a URL traga um termo.
func TestOrganizationHistoryHasNoMatch(t *testing.T) {
	t.Parallel()
	h := newHistorySearch(t)
	h.addTicket("Nota fiscal", "Enviada por e-mail")
	org := fmt.Sprintf("/api/organizations/%d/tickets", h.org)
	for _, query := range []string{"", "?q=nota"} {
		resp := h.e.Do(http.MethodGet, org+query, h.anaToken, nil)
		if resp.Status != http.StatusOK {
			t.Fatalf("histórico do órgão%s: status %d, body %v", query, resp.Status, resp.Body)
		}
		items, ok := resp.Body["items"].([]any)
		if !ok || len(items) == 0 {
			t.Fatalf("histórico do órgão%s: items %v", query, resp.Body["items"])
		}
		for _, item := range items {
			if item.(map[string]any)["match"] != nil {
				t.Errorf("histórico do órgão%s: match %v", query, item)
			}
		}
	}
}
