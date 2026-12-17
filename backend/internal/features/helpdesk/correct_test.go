package helpdesk_test

import (
	"fmt"
	"net/http"
	"reflect"
	"sync"
	"testing"
	"time"

	"github.com/gcaspp-labs/xet/backend/internal/db"
	"github.com/gcaspp-labs/xet/backend/internal/features/helpdesk"
)

type correction struct {
	closing
	startedAt time.Time
	endedAt   time.Time
}

func newCorrection(t *testing.T) correction {
	t.Helper()
	c := correction{closing: newClosing(t)}
	c.register()
	c.startedAt = c.ticket.ArrivedAt.Add(-30 * time.Minute).Truncate(time.Minute)
	c.endedAt = time.Now().Add(-10 * time.Minute).Truncate(time.Minute)
	form := with(with(c.form(c.org), "startedAt", c.startedAt), "endedAt", c.endedAt)
	if resp := c.e.closeForm(c.ticket.ID, c.anaToken, form); resp.Status != http.StatusOK {
		t.Fatalf("close: status %d, body %v", resp.Status, resp.Body)
	}
	return c
}

func (c correction) data(reason string) map[string]any {
	return map[string]any{
		"subject": "Contracheque", "resolution": "Enviada a segunda via.",
		"moduleIds": c.modules, "organizationId": c.org,
		"subjectModuleId": c.modules[0], "solutionModuleId": c.modules[0],
		"startedAt": c.startedAt, "endedAt": c.endedAt, "reason": reason,
	}
}

func (e *testEnv) correct(ticketID int64, token string, body map[string]any) response {
	e.T.Helper()
	return e.Do(http.MethodPost, fmt.Sprintf("/api/tickets/%d/correct", ticketID), token, body)
}

func TestCorrectionRecordsAuthorReasonAndChanges(t *testing.T) {
	t.Parallel()
	c := newCorrection(t)
	e := c.e
	other := e.Organization(c.supToken, "Câmara de Campinas", "")
	newStart := c.startedAt.Add(15 * time.Minute)
	newEnd := c.endedAt.Add(-5 * time.Minute)

	events := e.subscribe(c.biaToken)
	body := c.data("Assunto e horários registrados errados.")
	body["subject"] = "Segunda via do contracheque"
	body["organizationId"] = other
	body["moduleIds"] = []int64{c.modules[1]}
	body["startedAt"] = newStart
	body["endedAt"] = newEnd
	body["spokeWith"] = "Maria, esposa"
	resp := e.correct(c.ticket.ID, c.anaToken, body)
	if resp.Status != http.StatusOK || resp.Body["status"] != "closed" {
		t.Fatalf("correct: status %d, body %v", resp.Status, resp.Body)
	}
	if ev := e.nextEvent(events); ev != helpdesk.TicketChanged(c.sector.ID, c.ticket.ID) {
		t.Fatalf("event = %+v", ev)
	}

	detail := e.Do(http.MethodGet, fmt.Sprintf("/api/tickets/%d", c.ticket.ID), c.biaToken, nil).Body
	if detail["subject"] != "Segunda via do contracheque" || detail["resolution"] != "Enviada a segunda via." ||
		detail["organization"].(map[string]any)["name"] != "Câmara de Campinas" ||
		detail["closedBy"].(map[string]any)["id"] != float64(c.ana.ID) {
		t.Fatalf("detail = %v", detail)
	}
	if _, ok := detail["spokeWith"]; ok {
		t.Fatalf("detail has spokeWith: %v", detail)
	}
	var startedAt, endedAt time.Time
	if err := e.Pool.QueryRow(t.Context(), "select started_at, ended_at from tickets where id = $1", c.ticket.ID).
		Scan(&startedAt, &endedAt); err != nil {
		t.Fatal(err)
	}
	if !startedAt.Equal(newStart) || !endedAt.Equal(newEnd) {
		t.Fatalf("start %v, end %v", startedAt, endedAt)
	}
	modules := e.DoList(http.MethodGet, fmt.Sprintf("/api/tickets/%d/modules", c.ticket.ID), c.biaToken)
	if len(modules) != 1 || modules[0]["name"] != "Patrimônio" {
		t.Fatalf("modules = %v", modules)
	}

	var (
		actor  int64
		reason string
	)
	if err := e.Pool.QueryRow(t.Context(), `
		select actor_id, reason from audit_logs where ticket_id = $1 and action = 'ticket_corrected'`, c.ticket.ID).
		Scan(&actor, &reason); err != nil {
		t.Fatal(err)
	}
	if actor != c.ana.ID || reason != "Assunto e horários registrados errados." {
		t.Fatalf("audit actor %d, reason %q", actor, reason)
	}
	actions, changes := c.ticketActions()
	last := changes[len(changes)-1]
	if actions[len(actions)-1] != "ticket_corrected" || len(last) != 5 {
		t.Fatalf("audit = %v, %v", actions, last)
	}
	if _, ok := last["resolution"]; ok {
		t.Fatalf("unchanged resolution recorded: %v", last)
	}
	if last["subject"]["from"] != "Contracheque" || last["subject"]["to"] != "Segunda via do contracheque" ||
		last["organization_id"]["from"] != float64(c.org) || last["organization_id"]["to"] != float64(other) {
		t.Fatalf("changes = %v", last)
	}
	if _, ok := last["spoke_with"]; ok {
		t.Fatalf("spoke_with recorded in the audit: %v", last)
	}
	if from, _ := last["module_ids"]["from"].([]any); len(from) != 2 {
		t.Fatalf("module changes = %v", last["module_ids"])
	}

	history := e.DoList(http.MethodGet, fmt.Sprintf("/api/tickets/%d/corrections", c.ticket.ID), c.biaToken)
	if len(history) != 1 || history[0]["reason"] != "Assunto e horários registrados errados." ||
		history[0]["actor"].(map[string]any)["name"] != "ana@exemplo.com" || history[0]["createdAt"] == nil {
		t.Fatalf("history = %v", history)
	}
	fields := map[string]map[string]any{}
	for _, ch := range history[0]["changes"].([]any) {
		m := ch.(map[string]any)
		fields[m["field"].(string)] = m
	}
	if len(fields) != 5 || fields["organization"]["from"] != "Prefeitura de Campinas — Itu" || fields["organization"]["to"] != "Câmara de Campinas — Itu" {
		t.Fatalf("history changes = %v", fields)
	}
	if from, to := fields["modules"]["from"].([]any), fields["modules"]["to"].([]any); len(from) != 2 || from[0] != "Folha" || len(to) != 1 || to[0] != "Patrimônio" {
		t.Fatalf("module history = %v", fields["modules"])
	}
	if from, _ := time.Parse(time.RFC3339Nano, fields["started_at"]["from"].(string)); !from.Equal(c.startedAt) {
		t.Fatalf("start history = %v", fields["started_at"])
	}
	if _, ok := fields["spoke_with"]; ok {
		t.Fatalf("spoke_with in the history: %v", fields)
	}

	if _, err := e.Pool.Exec(t.Context(), `
		insert into audit_logs (ticket_id, entity_type, entity_id, action, actor_id, reason, changes)
		values ($1, 'ticket', $1, 'ticket_corrected', $2, 'Quem atendeu.', '{"spoke_with": {"from": null, "to": "Maria, esposa"}}')`,
		c.ticket.ID, c.ana.ID); err != nil {
		t.Fatal(err)
	}
	history = e.DoList(http.MethodGet, fmt.Sprintf("/api/tickets/%d/corrections", c.ticket.ID), c.biaToken)
	old, _ := history[len(history)-1]["changes"].([]any)
	if len(history) != 2 || len(old) != 1 || old[0].(map[string]any)["field"] != "spoke_with" || old[0].(map[string]any)["to"] != "Maria, esposa" {
		t.Fatalf("old correction = %v", history)
	}

	logs := e.DoList(http.MethodGet, fmt.Sprintf("/api/tickets/%d/assignments", c.ticket.ID), c.biaToken)
	if l := logs[len(logs)-1]; l["action"] != "ticket_corrected" || l["actor"].(map[string]any)["name"] != "ana@exemplo.com" {
		t.Fatalf("timeline = %v", logs)
	}
	if status, _, _ := e.get(fmt.Sprintf("/api/tickets/%d/corrections", c.ticket.ID), c.rhToken); status != http.StatusForbidden {
		t.Fatalf("history from another sector: status %d", status)
	}
}

func TestCorrectionWithoutReasonIsRefused(t *testing.T) {
	t.Parallel()
	c := newCorrection(t)
	e := c.e

	for name, reason := range map[string]any{"no reason": nil, "empty": "", "blank": "   "} {
		body := with(c.data("x"), "reason", reason)
		body["subject"] = "Outro assunto"
		resp := e.correct(c.ticket.ID, c.anaToken, body)
		if resp.Status != http.StatusUnprocessableEntity || resp.Body["error"] != "Informe o motivo da correção." {
			t.Fatalf("%s: status %d, body %v", name, resp.Status, resp.Body)
		}
	}
	var subject string
	if err := e.Pool.QueryRow(t.Context(), "select subject from tickets where id = $1", c.ticket.ID).Scan(&subject); err != nil {
		t.Fatal(err)
	}
	if subject != "Contracheque" {
		t.Fatalf("subject changed to %q", subject)
	}
	if actions, _ := c.ticketActions(); actions[len(actions)-1] != "ticket_closed" {
		t.Fatalf("audit actions = %v", actions)
	}

	_, err := e.Pool.Exec(t.Context(), `
		insert into audit_logs (ticket_id, entity_type, entity_id, action, actor_id, changes)
		values ($1, 'ticket', $1, 'ticket_corrected', $2, '{}')`, c.ticket.ID, c.ana.ID)
	if err == nil {
		t.Fatal("correction without reason accepted by the database")
	}
}

func TestOnlyWhoClosedAndSupervisionCorrect(t *testing.T) {
	t.Parallel()
	c := newCorrection(t)
	e := c.e

	body := c.data("Assunto errado.")
	body["subject"] = "Pela Bia"
	resp := e.correct(c.ticket.ID, c.biaToken, body)
	if resp.Status != http.StatusForbidden || resp.Body["error"] != "Apenas quem encerrou o atendimento e a supervisão do setor podem corrigi-lo." {
		t.Fatalf("agent who did not close: status %d, body %v", resp.Status, resp.Body)
	}
	if resp := e.correct(c.ticket.ID, c.rhToken, body); resp.Status != http.StatusForbidden {
		t.Fatalf("other sector: status %d", resp.Status)
	}
	if resp := e.correct(c.ticket.ID, "", body); resp.Status != http.StatusUnauthorized {
		t.Fatalf("without session: status %d", resp.Status)
	}
	if actions, _ := c.ticketActions(); actions[len(actions)-1] != "ticket_closed" {
		t.Fatalf("blocked correction recorded: %v", actions)
	}

	for name, token := range map[string]string{"closer": c.anaToken, "supervisor": c.supToken, "admin": c.adminToken} {
		body := c.data("Assunto errado.")
		body["subject"] = "Por " + name
		if resp := e.correct(c.ticket.ID, token, body); resp.Status != http.StatusOK {
			t.Fatalf("%s: status %d, body %v", name, resp.Status, resp.Body)
		}
	}
	if actions, _ := c.ticketActions(); len(actions) != 6 {
		t.Fatalf("audit actions = %v", actions)
	}

	queued := e.queuedTicket(c.sector.ID, "MSG-2", "5511977776666")
	if resp := e.correct(queued.ID, c.supToken, c.data("Assunto errado.")); resp.Status != http.StatusConflict {
		t.Fatalf("queued ticket: status %d", resp.Status)
	}
	if resp := e.assign(queued.ID, c.anaToken); resp.Status != http.StatusOK {
		t.Fatalf("assign: status %d", resp.Status)
	}
	if resp := e.correct(queued.ID, c.anaToken, c.data("Assunto errado.")); resp.Status != http.StatusConflict {
		t.Fatalf("ticket in progress: status %d", resp.Status)
	}
}

func TestCorrectionFollowsTheClosingRules(t *testing.T) {
	t.Parallel()
	c := newCorrection(t)
	e := c.e
	base := c.data("Ajuste.")

	for name, body := range map[string]map[string]any{
		"blank subject":            with(base, "subject", " "),
		"blank resolution":         with(base, "resolution", " "),
		"no modules":               with(base, "moduleIds", []int64{}),
		"new inactive module":      with(base, "moduleIds", []int64{c.modules[0], c.inactive}),
		"module of another sector": with(base, "moduleIds", []int64{c.modules[0], c.rhModule}),
		"unknown organization":     with(base, "organizationId", 999999),
		"no start":                 with(base, "startedAt", nil),
		"end before start":         with(base, "endedAt", c.startedAt.Add(-time.Minute)),
		"end in the future":        with(base, "endedAt", time.Now().Add(time.Hour)),
	} {
		if resp := e.correct(c.ticket.ID, c.anaToken, body); resp.Status != http.StatusUnprocessableEntity {
			t.Fatalf("%s: status %d, body %v", name, resp.Status, resp.Body)
		}
	}

	resp := e.correct(c.ticket.ID, c.anaToken, with(with(base, "subject", "  Contracheque "), "spokeWith", "Maria"))
	if resp.Status != http.StatusUnprocessableEntity || resp.Body["error"] != "Nenhum dado foi alterado." {
		t.Fatalf("no changes: status %d, body %v", resp.Status, resp.Body)
	}
	if actions, _ := c.ticketActions(); actions[len(actions)-1] != "ticket_closed" {
		t.Fatalf("audit actions = %v", actions)
	}
	if n := e.Count("ticket_modules"); n != 2 {
		t.Fatalf("ticket_modules rows = %d", n)
	}

	if _, err := e.Q.UpdateModule(t.Context(), db.UpdateModuleParams{ID: c.modules[0], Name: "Folha", Active: false}); err != nil {
		t.Fatal(err)
	}
	if resp := e.correct(c.ticket.ID, c.anaToken, with(base, "resolution", "Enviada por e-mail.")); resp.Status != http.StatusOK {
		t.Fatalf("keeping a deactivated module: status %d, body %v", resp.Status, resp.Body)
	}
	if modules := e.DoList(http.MethodGet, fmt.Sprintf("/api/tickets/%d/modules", c.ticket.ID), c.anaToken); len(modules) != 2 {
		t.Fatalf("modules = %v", modules)
	}
}

func TestConcurrentCorrectionsChainTheirChanges(t *testing.T) {
	t.Parallel()
	c := newCorrection(t)
	e := c.e

	const attempts = 5
	statuses := make([]int, attempts)
	var wg sync.WaitGroup
	for i := range attempts {
		wg.Go(func() {
			body := c.data("Assunto errado.")
			body["subject"] = fmt.Sprintf("Assunto %d", i)
			statuses[i] = e.correct(c.ticket.ID, c.supToken, body).Status
		})
	}
	wg.Wait()
	for _, s := range statuses {
		if s != http.StatusOK {
			t.Fatalf("statuses = %v", statuses)
		}
	}

	actions, changes := c.ticketActions()
	corrections := changes[len(changes)-attempts:]
	if len(actions) != 3+attempts {
		t.Fatalf("audit actions = %v", actions)
	}
	prev := "Contracheque"
	for _, ch := range corrections {
		if ch["subject"]["from"] != prev {
			t.Fatalf("corrections = %v", corrections)
		}
		prev = ch["subject"]["to"].(string)
	}
	var subject string
	if err := e.Pool.QueryRow(t.Context(), "select subject from tickets where id = $1", c.ticket.ID).Scan(&subject); err != nil {
		t.Fatal(err)
	}
	if subject != prev {
		t.Fatalf("subject %q, last correction %q", subject, prev)
	}
}

func TestTransferredStepIsNotCorrected(t *testing.T) {
	t.Parallel()
	for name, withForm := range map[string]bool{"without form": false, "old, with form": true} {
		t.Run(name, func(t *testing.T) {
			t.Parallel()
			c := newSectorTransfer(t)
			e := c.e
			var resp response
			if withForm {
				resp = e.legacyTransfer(c.ticket.ID, c.anaToken, c.rh, c.org, "Contracheque", "Enviada a segunda via.", c.modules...)
			} else {
				resp = e.sectorTransfer(c.ticket.ID, c.anaToken, map[string]any{"sectorId": c.rh})
			}
			if resp.Status != http.StatusOK {
				t.Fatalf("transfer: status %d, body %v", resp.Status, resp.Body)
			}
			before := e.originStep(c.ticket.ID)
			actionsBefore, _ := c.ticketActions()

			body := map[string]any{
				"subject": "Outro assunto", "resolution": "Outra resolução.",
				"moduleIds": c.modules, "organizationId": c.org,
				"startedAt": c.ticket.ArrivedAt.Add(-30 * time.Minute).Truncate(time.Minute),
				"endedAt":   time.Now().Add(-10 * time.Minute).Truncate(time.Minute),
				"reason":    "Tentativa de correção.",
			}
			for who, token := range map[string]string{"who transferred": c.anaToken, "supervisor": c.supToken, "admin": c.adminToken} {
				resp := e.correct(c.ticket.ID, token, body)
				if resp.Status != http.StatusConflict || resp.Body["error"] != "Chamado transferido para outro setor não é corrigido." {
					t.Fatalf("%s: status %d, body %v", who, resp.Status, resp.Body)
				}
			}

			if after := e.originStep(c.ticket.ID); !reflect.DeepEqual(after, before) {
				t.Fatalf("origin changed: %+v, was %+v", after, before)
			}
			if actions, _ := c.ticketActions(); fmt.Sprint(actions) != fmt.Sprint(actionsBefore) {
				t.Fatalf("audit actions = %v, was %v", actions, actionsBefore)
			}
		})
	}
}

func TestCorrectionClassification(t *testing.T) {
	t.Parallel()
	c := newCorrection(t)
	e := c.e
	class := e.createClassification(0, c.supToken, "Abertura", "Abertura")
	classID := int64(class["id"].(float64))
	other := e.createClassification(0, c.supToken, "Dúvidas", "")
	otherID := int64(other["id"].(float64))
	inactive := e.createClassification(0, c.supToken, "Antiga", "")
	inactiveID := int64(inactive["id"].(float64))
	if resp := e.Do(http.MethodPut, classificationActivePath(inactiveID), c.supToken, map[string]any{"active": false}); resp.Status != http.StatusOK {
		t.Fatalf("deactivate classification: status %d, body %v", resp.Status, resp.Body)
	}
	rh := e.Sector("Compras")
	otherSector := e.createClassification(rh.ID, c.adminToken, "Outra", "")
	otherSectorID := int64(otherSector["id"].(float64))

	detailPath := fmt.Sprintf("/api/tickets/%d", c.ticket.ID)
	classificationOf := func() any {
		t.Helper()
		detail := e.Do(http.MethodGet, detailPath, c.anaToken, nil)
		if detail.Status != http.StatusOK {
			t.Fatalf("detail: status %d, body %v", detail.Status, detail.Body)
		}
		return detail.Body["classification"]
	}
	if got := classificationOf(); got != nil {
		t.Fatalf("classification of ticket without one: %v", got)
	}

	linked := func() *int64 {
		t.Helper()
		var id *int64
		if err := e.Pool.QueryRow(t.Context(), "select classification_id from tickets where id = $1", c.ticket.ID).Scan(&id); err != nil {
			t.Fatal(err)
		}
		return id
	}
	historyFields := func() map[string]map[string]any {
		t.Helper()
		history := e.DoList(http.MethodGet, fmt.Sprintf("/api/tickets/%d/corrections", c.ticket.ID), c.biaToken)
		fields := map[string]map[string]any{}
		last := history[len(history)-1]["changes"].([]any)
		for _, change := range last {
			m := change.(map[string]any)
			fields[m["field"].(string)] = m
		}
		return fields
	}

	body := c.data("Classificar o atendimento.")
	body["classificationId"] = classID
	if resp := e.correct(c.ticket.ID, c.anaToken, body); resp.Status != http.StatusOK {
		t.Fatalf("put classification: status %d, body %v", resp.Status, resp.Body)
	}
	if id := linked(); id == nil || *id != classID {
		t.Fatalf("ticket classification = %v, want %d", id, classID)
	}
	if got := classificationOf().(map[string]any); got["id"] != float64(classID) || got["name"] != "Abertura" || got["active"] != true {
		t.Fatalf("ticket detail classification = %v", got)
	}
	_, auditChanges := c.ticketActions()
	lastChange := auditChanges[len(auditChanges)-1]
	if len(lastChange) != 1 || lastChange["classification_id"]["from"] != nil || lastChange["classification_id"]["to"] != float64(classID) {
		t.Fatalf("classification-only correction audit = %v", lastChange)
	}
	fields := historyFields()
	if len(fields) != 1 || fields["classification"]["from"] != nil || fields["classification"]["to"] != "Abertura" {
		t.Fatalf("classification history = %v", fields)
	}

	body = c.data("Trocar a classificação.")
	body["classificationId"] = otherID
	if resp := e.correct(c.ticket.ID, c.anaToken, body); resp.Status != http.StatusOK {
		t.Fatalf("swap classification: status %d, body %v", resp.Status, resp.Body)
	}
	if id := linked(); id == nil || *id != otherID {
		t.Fatalf("ticket classification = %v, want %d", id, otherID)
	}
	fields = historyFields()
	if len(fields) != 1 || fields["classification"]["from"] != "Abertura" || fields["classification"]["to"] != "Dúvidas" {
		t.Fatalf("swap history = %v", fields)
	}

	body = c.data("Tirar a classificação.")
	body["classificationId"] = nil
	if resp := e.correct(c.ticket.ID, c.anaToken, body); resp.Status != http.StatusOK {
		t.Fatalf("clear classification: status %d, body %v", resp.Status, resp.Body)
	}
	if id := linked(); id != nil {
		t.Fatalf("ticket classification = %v, want nil", id)
	}
	if got := classificationOf(); got != nil {
		t.Fatalf("ticket detail classification = %v, want nil", got)
	}
	fields = historyFields()
	if len(fields) != 1 || fields["classification"]["from"] != "Dúvidas" || fields["classification"]["to"] != nil {
		t.Fatalf("clear history = %v", fields)
	}
	_, auditChanges = c.ticketActions()
	lastChange = auditChanges[len(auditChanges)-1]
	if lastChange["classification_id"]["from"] != float64(otherID) || lastChange["classification_id"]["to"] != nil {
		t.Fatalf("clear audit = %v", lastChange)
	}

	if resp := e.correct(c.ticket.ID, c.anaToken, with(c.data("Sem mudança."), "classificationId", otherID)); resp.Status != http.StatusOK {
		t.Fatalf("set classification back: status %d, body %v", resp.Status, resp.Body)
	}
	actionsBefore, _ := c.ticketActions()
	for name, id := range map[string]int64{"inactive": inactiveID, "other sector": otherSectorID, "unknown": 999999} {
		resp := e.correct(c.ticket.ID, c.anaToken, with(c.data("Tentar."), "classificationId", id))
		if resp.Status != http.StatusUnprocessableEntity || resp.Body["error"] != "Escolha uma classificação ativa do setor do chamado." {
			t.Fatalf("%s: status %d, body %v", name, resp.Status, resp.Body)
		}
	}
	if id := linked(); id == nil || *id != otherID {
		t.Fatalf("ticket classification changed by refusal: %v", id)
	}
	if actions, _ := c.ticketActions(); len(actions) != len(actionsBefore) {
		t.Fatalf("refused corrections recorded: %v", actions)
	}

	body = c.data("Manter a classificação.")
	body["classificationId"] = classID
	if resp := e.correct(c.ticket.ID, c.anaToken, body); resp.Status != http.StatusOK {
		t.Fatalf("set classification for keeping: status %d, body %v", resp.Status, resp.Body)
	}
	if resp := e.Do(http.MethodPut, classificationActivePath(classID), c.supToken, map[string]any{"active": false}); resp.Status != http.StatusOK {
		t.Fatalf("deactivate chosen classification: status %d, body %v", resp.Status, resp.Body)
	}
	if got := classificationOf().(map[string]any); got["id"] != float64(classID) || got["name"] != "Abertura" || got["active"] != false {
		t.Fatalf("inactive classification in detail = %v", got)
	}
	form := e.Do(http.MethodGet, fmt.Sprintf("/api/tickets/%d/closing-form", c.ticket.ID), c.anaToken, nil)
	if form.Status != http.StatusOK {
		t.Fatalf("closing form: status %d, body %v", form.Status, form.Body)
	}
	for _, item := range form.Body["classifications"].([]any) {
		if item.(map[string]any)["id"] == float64(classID) {
			t.Fatalf("inactive classification offered in the form: %v", form.Body["classifications"])
		}
	}

	body = c.data("Corrigir o assunto mantendo a classificação desativada.")
	body["subject"] = "Contracheque ajustado"
	body["classificationId"] = classID
	if resp := e.correct(c.ticket.ID, c.anaToken, body); resp.Status != http.StatusOK {
		t.Fatalf("keep inactive classification: status %d, body %v", resp.Status, resp.Body)
	}
	if id := linked(); id == nil || *id != classID {
		t.Fatalf("ticket classification = %v, want inactive %d", id, classID)
	}
	fields = historyFields()
	if _, ok := fields["classification"]; ok || fields["subject"]["to"] != "Contracheque ajustado" {
		t.Fatalf("kept classification in history = %v", fields)
	}

	resp := e.correct(c.ticket.ID, c.anaToken, with(c.data("Trocar para outra desativada."), "classificationId", inactiveID))
	if resp.Status != http.StatusUnprocessableEntity || resp.Body["error"] != "Escolha uma classificação ativa do setor do chamado." {
		t.Fatalf("swap to another inactive: status %d, body %v", resp.Status, resp.Body)
	}

	body = c.data("Tirar a classificação desativada.")
	body["classificationId"] = nil
	if resp := e.correct(c.ticket.ID, c.anaToken, body); resp.Status != http.StatusOK {
		t.Fatalf("clear inactive classification: status %d, body %v", resp.Status, resp.Body)
	}
	if id := linked(); id != nil {
		t.Fatalf("ticket classification = %v, want nil", id)
	}
	fields = historyFields()
	if fields["classification"]["from"] != "Abertura" || fields["classification"]["to"] != nil {
		t.Fatalf("clear inactive history = %v", fields)
	}
}
