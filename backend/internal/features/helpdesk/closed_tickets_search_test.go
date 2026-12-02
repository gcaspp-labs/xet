package helpdesk_test

import (
	"fmt"
	"strings"
	"testing"
	"time"
	"unicode/utf8"
)

// closedSearch is the history of Atendimentos with content to search: the
// closed tickets of Contabilidade, the sector of Ana, with messages, captions,
// audios and transcriptions.
type closedSearch struct {
	closedList
	media int
}

// mediaKey is a storage key of a media file, unique in the test.
func (c *closedSearch) mediaKey(extension string) string {
	c.media++
	return fmt.Sprintf("closed-search-%d.%s", c.media, extension)
}

func newClosedSearch(t *testing.T) *closedSearch {
	t.Helper()
	return &closedSearch{closedList: newClosedList(t)}
}

// message records a message of the closed ticket, received from the customer.
func (c *closedSearch) message(ticketID int64, body string, sentAt time.Time) int64 {
	c.e.T.Helper()
	var id int64
	err := c.e.Pool.QueryRow(c.e.T.Context(), `
		insert into messages (ticket_id, sector_id, contact_id, direction, origin, type, body, status, sent_at)
		select t.id, t.sector_id, t.contact_id, 'inbound', 'customer', 'text', $2, 'sent', $3
		from tickets t where t.id = $1
		returning id`,
		ticketID, body, sentAt).Scan(&id)
	if err != nil {
		c.e.T.Fatal(err)
	}
	return id
}

// caption records an image received from the customer, whose body is the
// caption.
func (c *closedSearch) caption(ticketID int64, body string, sentAt time.Time) int64 {
	c.e.T.Helper()
	var id int64
	err := c.e.Pool.QueryRow(c.e.T.Context(), `
		insert into messages (ticket_id, sector_id, contact_id, direction, origin, type, body, media_id, status, sent_at)
		select t.id, t.sector_id, t.contact_id, 'inbound', 'customer', 'image', $2, $3, 'sent', $4
		from tickets t where t.id = $1
		returning id`,
		ticketID, body, c.e.MediaFile(c.mediaKey("jpg")), sentAt).Scan(&id)
	if err != nil {
		c.e.T.Fatal(err)
	}
	return id
}

// audio records an audio received from the customer, without a body.
func (c *closedSearch) audio(ticketID int64, sentAt time.Time) int64 {
	c.e.T.Helper()
	var id int64
	err := c.e.Pool.QueryRow(c.e.T.Context(), `
		insert into messages (ticket_id, sector_id, contact_id, direction, origin, type, media_id, status, sent_at)
		select t.id, t.sector_id, t.contact_id, 'inbound', 'customer', 'audio', $2, 'sent', $3
		from tickets t where t.id = $1
		returning id`,
		ticketID, c.e.MediaFile(c.mediaKey("ogg")), sentAt).Scan(&id)
	if err != nil {
		c.e.T.Fatal(err)
	}
	return id
}

// transcription records the state of the transcription of an audio, as the
// queue of the backend would: done carries the text, failed the short reason.
func (c *closedSearch) transcription(messageID int64, status, text string) {
	c.e.T.Helper()
	if _, err := c.e.Pool.Exec(c.e.T.Context(), `
		insert into message_transcriptions (message_id, status, text, failure_reason, requested_by_id, requested_at, finished_at)
		values ($1, $2::text::message_transcription_status,
		    case when $2::text = 'done' then $3::text end,
		    case when $2::text = 'failed' then $3::text end,
		    $4, now(),
		    case when $2::text in ('done', 'failed') then now() end)`,
		messageID, status, text, c.ana.ID); err != nil {
		c.e.T.Fatal(err)
	}
}

// deleteMessage soft-deletes a message as the customer deletion does.
func (c *closedSearch) deleteMessage(messageID int64) {
	c.e.T.Helper()
	if _, err := c.e.Pool.Exec(c.e.T.Context(), `
		update messages set deleted_at = now(), deletion_scope = 'local', deletion_origin = 'customer'
		where id = $1`, messageID); err != nil {
		c.e.T.Fatal(err)
	}
}

// setSubject and setResolution rewrite the texts of the closed ticket, so a test
// can put the search term in the subject or in the resolution.
func (c *closedSearch) setSubject(ticketID int64, subject string) {
	c.e.T.Helper()
	if _, err := c.e.Pool.Exec(c.e.T.Context(), "update tickets set subject = $2 where id = $1", ticketID, subject); err != nil {
		c.e.T.Fatal(err)
	}
}

func (c *closedSearch) setResolution(ticketID int64, resolution string) {
	c.e.T.Helper()
	if _, err := c.e.Pool.Exec(c.e.T.Context(), "update tickets set resolution = $2 where id = $1", ticketID, resolution); err != nil {
		c.e.T.Fatal(err)
	}
}

// items lists the history through the API with the query, which starts with ?.
func (c *closedSearch) items(token, query string) []map[string]any {
	c.e.T.Helper()
	return c.e.DoPageItems("/api/closed-tickets"+query, token)
}

// noMatch fails when the ticket is not in the result or carries a match.
func noMatch(t *testing.T, items []map[string]any, protocol string) {
	t.Helper()
	for _, item := range items {
		if item["protocol"] != protocol {
			continue
		}
		if item["match"] != nil {
			t.Fatalf("match of %s = %v, quer nenhum", protocol, item["match"])
		}
		return
	}
	t.Fatalf("chamado %s fora de %s", protocol, protocols(items))
}

// O termo aparece no texto de uma mensagem, na legenda de um anexo, na
// transcrição pronta de um áudio, no assunto e na resolução.
func TestClosedTicketsSearchFindsMessageCaptionTranscriptionSubjectAndResolution(t *testing.T) {
	t.Parallel()
	c := newClosedSearch(t)
	sentAt := dayStart(t, -2).Add(10 * time.Hour)
	c.message(c.closedToday, "Preciso do alvará da obra", sentAt)
	c.caption(c.closedYesterday, "Segue o comprovante do aluguel", sentAt)
	c.transcription(c.audio(c.closedTenDaysAgo, sentAt), "done", "O empenho da folha saiu")

	for _, tc := range []struct {
		q, protocol, field, excerpt string
	}{
		{"alvara", "9001-000001", "message", "alvará da obra"},
		{"ALUGUEL", "9001-000002", "message", "comprovante do aluguel"},
		{"empenho", "9001-000003", "transcription", "empenho da folha"},
		{"contracheque", "9001-000001", "subject", "Contracheque atrasado"},
	} {
		items := c.items(c.supToken, qs("q", tc.q))
		if got := protocols(items); got != fmt.Sprint([]string{tc.protocol}) {
			t.Errorf("q=%q: chamados %s, esperado só %s", tc.q, got, tc.protocol)
			continue
		}
		if field := match(t, items, tc.protocol)["field"]; field != tc.field {
			t.Errorf("q=%q: campo %v, esperado %s", tc.q, field, tc.field)
		}
		if text := excerpt(t, items, tc.protocol); !strings.Contains(text, tc.excerpt) {
			t.Errorf("q=%q: trecho %q sem %q", tc.q, text, tc.excerpt)
		}
	}

	// A resolução é buscada em todos os chamados, cada um com o próprio achado.
	resolved := c.items(c.supToken, qs("q", "resolvido"))
	if got := protocols(resolved); got != fmt.Sprint([]string{"9001-000001", "9001-000002", "9001-000003", "9001-000004"}) {
		t.Errorf("q=resolvido: chamados %s", got)
	}
	for _, protocol := range []string{"9001-000001", "9001-000002", "9001-000003", "9001-000004"} {
		if field := match(t, resolved, protocol)["field"]; field != "resolution" {
			t.Errorf("q=resolvido em %s: campo %v", protocol, field)
		}
	}

	// Sem busca, a resposta é a de hoje, com o match nulo em toda linha.
	items := c.items(c.supToken, "")
	if len(items) != 4 {
		t.Fatalf("sem busca: %v", protocols(items))
	}
	for _, item := range items {
		if item["match"] != nil {
			t.Errorf("sem busca: match de %v = %v", item["protocol"], item["match"])
		}
	}
}

// Mensagem excluída, áudio excluído e transcrição que não está pronta não
// contam; a mensagem editada conta pelo texto atual.
func TestClosedTicketsSearchSkipsDeletedAndUnfinishedContent(t *testing.T) {
	t.Parallel()
	c := newClosedSearch(t)
	sentAt := dayStart(t, -2).Add(10 * time.Hour)
	deleted := c.message(c.closedToday, "conteúdo sigiloso", sentAt)
	c.deleteMessage(deleted)
	for _, status := range []string{"pending", "processing"} {
		c.transcription(c.audio(c.closedYesterday, sentAt.Add(time.Minute)), status, "")
	}
	failed := c.audio(c.closedYesterday, sentAt.Add(2*time.Minute))
	c.transcription(failed, "failed", "falha com o alvo dentro")
	silent := c.audio(c.closedTenDaysAgo, sentAt)
	c.transcription(silent, "done", "o sigiloso estava neste áudio")
	c.deleteMessage(silent)

	if items := c.items(c.supToken, qs("q", "sigiloso")); len(items) != 0 {
		t.Errorf("conteúdo excluído veio: %v", protocols(items))
	}
	if items := c.items(c.supToken, qs("q", "alvo")); len(items) != 0 {
		t.Errorf("conteúdo de transcrição que falhou veio: %v", protocols(items))
	}

	// A versão antiga de uma mensagem editada não conta; o texto atual conta.
	edited := c.message(c.transferredFortyDaysAgo, "texto original", sentAt)
	if _, err := c.e.Pool.Exec(c.e.T.Context(),
		"update messages set body = 'texto revisado', edited_at = now() where id = $1", edited); err != nil {
		t.Fatal(err)
	}
	if items := c.items(c.supToken, qs("q", "original")); len(items) != 0 {
		t.Errorf("versão antiga veio: %v", protocols(items))
	}
	items := c.items(c.supToken, qs("q", "revisado"))
	if got := protocols(items); got != fmt.Sprint([]string{"9001-000004"}) {
		t.Fatalf("texto atual: %s", got)
	}
	if text := excerpt(t, items, "9001-000004"); !strings.Contains(text, "texto revisado") {
		t.Errorf("trecho %q não é o texto atual", text)
	}
}

// Com uma ou duas letras o conteúdo não é olhado; a partir de três, é. A busca
// por protocolo, nome, órgão e telefone continua nos dois casos.
func TestClosedTicketsSearchStartsAtThreeCharacters(t *testing.T) {
	t.Parallel()
	c := newClosedSearch(t)
	c.message(c.closedToday, "o alvo está aqui", dayStart(t, -2).Add(time.Hour))

	for _, q := range []string{"al", "AL", " vo "} {
		if items := c.items(c.supToken, qs("q", q)); len(items) != 0 {
			t.Errorf("q=%q olhou o conteúdo: %v", q, protocols(items))
		}
	}
	items := c.items(c.supToken, qs("q", "alv"))
	if got := protocols(items); got != fmt.Sprint([]string{"9001-000001"}) {
		t.Fatalf("q=alv: %s", got)
	}
	if field := match(t, items, "9001-000001")["field"]; field != "message" {
		t.Errorf("q=alv: campo %v", field)
	}

	// Duas letras continuam achando por nome, e três por telefone.
	if got := protocols(c.items(c.supToken, qs("q", "jo"))); got != fmt.Sprint([]string{"9001-000002"}) {
		t.Errorf("q=jo: %s", got)
	}
	if got := protocols(c.items(c.supToken, qs("q", "666"))); got != fmt.Sprint([]string{"9001-000002", "9001-000004"}) {
		t.Errorf("q=666: %s", got)
	}
	if got := protocols(c.items(c.supToken, qs("q", "9001-000003"))); got != fmt.Sprint([]string{"9001-000003"}) {
		t.Errorf("protocolo: %s", got)
	}
}

// A busca ignora maiúsculas e acentos, no conteúdo e nos outros campos.
func TestClosedTicketsSearchIgnoresCaseAndAccents(t *testing.T) {
	t.Parallel()
	c := newClosedSearch(t)
	c.message(c.closedToday, "Preciso da NOTA FISCAL, por favor.", dayStart(t, -2).Add(time.Hour))

	for _, q := range []string{"FÉRIAS", "ferias", "  ferias  "} {
		items := c.items(c.supToken, qs("q", q))
		if got := protocols(items); got != fmt.Sprint([]string{"9001-000002"}) {
			t.Errorf("q=%q: %s", q, got)
			continue
		}
		if text := excerpt(t, items, "9001-000002"); !strings.Contains(text, "Férias") {
			t.Errorf("q=%q: trecho %q sem o assunto como foi escrito", q, text)
		}
	}
	for _, q := range []string{"nota fiscal", "NOTA FISCAL", "nota físcal"} {
		items := c.items(c.supToken, qs("q", q))
		if got := protocols(items); got != fmt.Sprint([]string{"9001-000001"}) {
			t.Errorf("q=%q: %s", q, got)
			continue
		}
		if text := excerpt(t, items, "9001-000001"); !strings.Contains(text, "NOTA FISCAL") {
			t.Errorf("q=%q: trecho %q sem o termo como foi escrito", q, text)
		}
	}
}

// Um achado por chamado, na ordem mensagem, transcrição, assunto e resolução,
// com a mensagem mais recente de cada tipo.
func TestClosedTicketsSearchHitOrderAndLatestMessage(t *testing.T) {
	t.Parallel()
	c := newClosedSearch(t)
	sentAt := dayStart(t, -2).Add(10 * time.Hour)
	// Os quatro chamados do setor casam pelo conteúdo, cada um num campo
	// diferente, e o primeiro casa também no assunto e na resolução.
	c.message(c.closedToday, "o alvo na mensagem antiga", sentAt)
	c.message(c.closedToday, "o alvo na mensagem atual", sentAt.Add(time.Minute))
	c.transcription(c.audio(c.closedToday, sentAt.Add(2*time.Minute)), "done", "o alvo no áudio")
	c.setSubject(c.closedToday, "o alvo no assunto")
	c.setResolution(c.closedToday, "o alvo na resolução")

	c.transcription(c.audio(c.closedYesterday, sentAt), "done", "o alvo no áudio")
	c.setSubject(c.closedYesterday, "o alvo no assunto")
	c.setResolution(c.closedYesterday, "o alvo na resolução")

	c.setSubject(c.closedTenDaysAgo, "o alvo no assunto")
	c.setResolution(c.closedTenDaysAgo, "o alvo na resolução")

	c.setResolution(c.transferredFortyDaysAgo, "o alvo na resolução")

	items := c.items(c.supToken, qs("q", "alvo"))
	want := fmt.Sprint([]string{"9001-000001", "9001-000002", "9001-000003", "9001-000004"})
	if got := protocols(items); got != want {
		t.Fatalf("chamados %s, esperado %s", got, want)
	}
	for _, tc := range []struct {
		protocol, field, excerpt string
	}{
		{"9001-000001", "message", "mensagem atual"},
		{"9001-000002", "transcription", "no áudio"},
		{"9001-000003", "subject", "no assunto"},
		{"9001-000004", "resolution", "na resolução"},
	} {
		if field := match(t, items, tc.protocol)["field"]; field != tc.field {
			t.Errorf("%s: campo %v, esperado %s", tc.protocol, field, tc.field)
		}
		if text := excerpt(t, items, tc.protocol); !strings.Contains(text, tc.excerpt) {
			t.Errorf("%s: trecho %q não é de %s", tc.protocol, text, tc.field)
		}
	}
}

// O trecho é o do Histórico do contato: até 120 caracteres, com reticências e
// com o texto original.
func TestClosedTicketsSearchExcerpt(t *testing.T) {
	t.Parallel()
	c := newClosedSearch(t)
	c.message(c.closedToday,
		strings.Repeat("palavra ", 30)+"Alvo especial"+strings.Repeat(" resto", 60),
		dayStart(t, -2).Add(time.Hour))
	text := excerpt(t, c.items(c.supToken, qs("q", "alvo especial")), "9001-000001")
	if n := utf8.RuneCountInString(text); n > 120 {
		t.Errorf("trecho com %d caracteres: %q", n, text)
	}
	if !strings.Contains(text, "Alvo especial") {
		t.Errorf("trecho %q sem o termo", text)
	}
	if !strings.HasPrefix(text, "…") || !strings.HasSuffix(text, "…") {
		t.Errorf("trecho %q sem as reticências dos dois lados", text)
	}
}

// O achado aparece quando o termo também está no nome do contato, e some
// quando ele só casou em protocolo, nome, órgão ou telefone.
func TestClosedTicketsSearchMatchWithAndWithoutContactName(t *testing.T) {
	t.Parallel()
	c := newClosedSearch(t)
	c.message(c.closedToday, "a Maria ligou de novo", dayStart(t, -2).Add(time.Hour))

	items := c.items(c.supToken, qs("q", "maria"))
	if got := protocols(items); got != fmt.Sprint([]string{"9001-000001", "9001-000003"}) {
		t.Fatalf("q=maria: %s", got)
	}
	if field := match(t, items, "9001-000001")["field"]; field != "message" {
		t.Errorf("nome e mensagem: campo %v", field)
	}
	if text := excerpt(t, items, "9001-000001"); !strings.Contains(text, "Maria ligou") {
		t.Errorf("nome e mensagem: trecho %q não é da mensagem", text)
	}
	noMatch(t, items, "9001-000003")

	// Termos que só casam nos outros campos não têm achado.
	for _, tc := range []struct{ q, protocol string }{
		{"joão", "9001-000002"},
		{"9001-000002", "9001-000002"},
		{"camara", "9001-000002"},
		{"96666", "9001-000002"},
	} {
		items := c.items(c.supToken, qs("q", tc.q))
		if got := protocols(items); got != fmt.Sprint([]string{tc.protocol}) {
			t.Errorf("q=%q: %s", tc.q, got)
			continue
		}
		noMatch(t, items, tc.protocol)
	}
}

// Os sinais do LIKE digitados no campo são buscados como texto, e não como
// curinga.
func TestClosedTicketsSearchKeepsLikeSignsAsText(t *testing.T) {
	t.Parallel()
	c := newClosedSearch(t)
	c.message(c.closedToday, "desconto de 100% na folha", dayStart(t, -2).Add(time.Hour))

	if got := protocols(c.items(c.supToken, qs("q", "100%"))); got != fmt.Sprint([]string{"9001-000001"}) {
		t.Errorf("q=100%%: %s", got)
	}
	if got := protocols(c.items(c.supToken, qs("q", "100% na folha"))); got != fmt.Sprint([]string{"9001-000001"}) {
		t.Errorf("q=100%% na folha: %s", got)
	}
	if items := c.items(c.supToken, qs("q", "100_")); len(items) != 0 {
		t.Errorf("q=100_: %v", protocols(items))
	}
}

// A contagem é igual ao número de linhas da lista, e a paginação de 20 continua.
func TestClosedTicketsSearchCountsAndPaginates(t *testing.T) {
	t.Parallel()
	c := newClosedSearch(t)
	sentAt := dayStart(t, -2).Add(time.Hour)
	for n := 1; n <= 21; n++ {
		id := c.e.insertClosed(closedTicket{
			protocol: fmt.Sprintf("9002-%06d", n), closureType: "resolved", sector: c.sector.ID,
			contact: c.maria, organization: &c.org, assignee: c.ana.ID,
			subject: "Pendência de pagamento", closedAt: dayStart(t, 0).Add(time.Duration(n) * time.Minute),
		})
		c.message(id, fmt.Sprintf("o pagamento %02d saiu", n), sentAt.Add(time.Duration(n)*time.Minute))
	}

	first, resp := c.e.DoPage("/api/closed-tickets"+qs("q", "pagamento"), c.supToken)
	if resp.Body["total"] != float64(21) || resp.Body["page"] != float64(1) || len(first) != 20 {
		t.Fatalf("primeira página: total %v, page %v, itens %d", resp.Body["total"], resp.Body["page"], len(first))
	}
	second, resp := c.e.DoPage("/api/closed-tickets"+qs("q", "pagamento", "page", "2"), c.supToken)
	if resp.Body["total"] != float64(21) || resp.Body["page"] != float64(2) || len(second) != 1 {
		t.Fatalf("segunda página: total %v, page %v, itens %d", resp.Body["total"], resp.Body["page"], len(second))
	}
	// Nenhum chamado repete entre as páginas.
	seen := map[float64]bool{}
	for _, item := range append(first, second...) {
		if seen[item["id"].(float64)] {
			t.Fatalf("chamado %v repetido entre as páginas", item["protocol"])
		}
		seen[item["id"].(float64)] = true
	}
	// Um termo que não casa em nada tem total zero e lista vazia.
	if items, resp := c.e.DoPage("/api/closed-tickets"+qs("q", "inexistente"), c.supToken); resp.Body["total"] != float64(0) || len(items) != 0 {
		t.Errorf("sem resultado: total %v, itens %d", resp.Body["total"], len(items))
	}
}

// A busca por conteúdo respeita os setores do usuário e combina com os filtros.
func TestClosedTicketsSearchRespectsSectorsAndFilters(t *testing.T) {
	t.Parallel()
	c := newClosedSearch(t)
	sentAt := dayStart(t, -2).Add(time.Hour)
	c.message(c.closedToday, "o alvo no setor", sentAt)
	c.message(c.closedYesterday, "o alvo no setor", sentAt)
	c.message(c.closedTenDaysAgo, "o alvo no setor", sentAt)
	c.message(c.transferredFortyDaysAgo, "o alvo no setor", sentAt)
	c.message(c.rhDone, "o alvo no RH", sentAt)

	// Atendente e supervisor só veem o próprio setor; o administrador vê todos
	// ou o escolhido no filtro.
	if got := protocols(c.items(c.anaToken, qs("q", "alvo"))); got != fmt.Sprint([]string{"9001-000001", "9001-000002", "9001-000003", "9001-000004"}) {
		t.Errorf("atendente: %s", got)
	}
	if got := protocols(c.items(c.rhToken, qs("q", "alvo"))); got != fmt.Sprint([]string{"9001-000005"}) {
		t.Errorf("outro setor: %s", got)
	}
	if got := protocols(c.items(c.adminToken, qs("q", "alvo"))); got != fmt.Sprint([]string{"9001-000005", "9001-000001", "9001-000002", "9001-000003", "9001-000004"}) {
		t.Errorf("administrador: %s", got)
	}
	if got := protocols(c.items(c.adminToken, qs("q", "alvo", "sectorId", fmt.Sprint(c.rh)))); got != fmt.Sprint([]string{"9001-000005"}) {
		t.Errorf("administrador no setor: %s", got)
	}

	// Os filtros continuam valendo junto com a busca.
	for _, tc := range []struct {
		query string
		want  []string
	}{
		{qs("q", "alvo", "assigneeId", fmt.Sprint(c.ana.ID)), []string{"9001-000001", "9001-000004"}},
		{qs("q", "alvo", "assigneeId", fmt.Sprint(c.ana.ID), "period", "today"), []string{"9001-000001"}},
		{qs("q", "alvo", "channel", "phone"), []string{}},
		{qs("q", "alvo", "channel", "whatsapp", "period", "30d"), []string{"9001-000001", "9001-000002", "9001-000003"}},
		{qs("q", "alvo", "module", "folha"), []string{"9001-000001", "9001-000002"}},
		{qs("q", "alvo", "subject", "contra"), []string{"9001-000001"}},
	} {
		if got := c.protocols(c.supToken, tc.query); fmt.Sprint(got) != fmt.Sprint(tc.want) {
			t.Errorf("%s: %v, esperado %v", tc.query, got, tc.want)
		}
	}
}
