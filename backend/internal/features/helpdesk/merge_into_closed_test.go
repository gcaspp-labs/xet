package helpdesk_test

import (
	"encoding/json"
	"fmt"
	"net/http"
	"sync"
	"testing"
	"time"

	"github.com/gcaspp-labs/xet/backend/internal/db"
)

const mergePhone = "5511988887777"

// mergeTargets asks for the destinations of a new ticket, as the window does.
func (e *testEnv) mergeTargets(ticketID int64, token string) (int, []map[string]any) {
	e.T.Helper()
	status, _, raw := e.get(fmt.Sprintf("/api/tickets/%d/merge-targets", ticketID), token)
	if status != http.StatusOK {
		return status, nil
	}
	var out []map[string]any
	if err := json.Unmarshal(raw, &out); err != nil {
		e.T.Fatalf("decode merge targets: %v", err)
	}
	return status, out
}

// mergeIntoClosed merges the new ticket into the closed one, as the screen does.
func (e *testEnv) mergeIntoClosed(ticketID int64, token, via string, targetID int64) response {
	e.T.Helper()
	return e.Do(http.MethodPost, fmt.Sprintf("/api/tickets/%d/merge-into-closed", ticketID), token,
		map[string]any{"targetTicketId": targetID, "via": via})
}

// closeTargetTicket registers the contact of the ticket and closes it with the
// form, as Ana.
func (e *testEnv) closeTargetTicket(ticketID, contactID int64, token string, sectorID, org, module int64, subject, phone string) {
	e.T.Helper()
	if resp := e.Do(http.MethodPut, fmt.Sprintf("/api/contacts/%d", contactID), token, map[string]any{
		"name": "Maria", "phone": phone, "organizationId": org, "sectorIds": []int64{sectorID},
	}); resp.Status != http.StatusOK {
		e.T.Fatalf("register contact: status %d, body %v", resp.Status, resp.Body)
	}
	if resp := e.closeForm(ticketID, token, map[string]any{
		"subject": subject, "resolution": "Enviada a segunda via.",
		"moduleIds": []int64{module}, "organizationId": org,
	}); resp.Status != http.StatusOK {
		e.T.Fatalf("close target: status %d, body %v", resp.Status, resp.Body)
	}
}

// newTicketOfContact makes the contact write again and returns the new queued
// ticket opened by the message.
func (e *testEnv) newTicketOfContact(sectorID, contactID int64, msgID, phone string) ticketRow {
	e.T.Helper()
	e.receive(sectorID, text(msgID, phone+"@s.whatsapp.net", phone, "Voltei"))
	return e.queuedTicketOf(sectorID, contactID)
}

// launchSituationJSON reads the launch field of a merge destination.
func launchSituationJSON(t *testing.T, target map[string]any) map[string]any {
	t.Helper()
	launch, ok := target["launch"].(map[string]any)
	if !ok {
		t.Fatalf("target without launch situation: %v", target)
	}
	return launch
}

// TestMergeTargetsListsEligibleClosedTickets covers the list of destinations,
// the order, the data of each one and the situation of the launch (#682, spec
// #681).
func TestMergeTargetsListsEligibleClosedTickets(t *testing.T) {
	t.Parallel()
	c := newConversation(t)
	e := c.e
	c.assign()
	org := e.Organization(c.supToken, "Prefeitura de Campinas", "")
	module := e.moduleOf(c.sector.ID, "Folha")

	closed := make([]ticketRow, 0, 5)
	c.closeTargetTicketOf(c.ticket, c.anaToken, c.sector.ID, org, module, "Assunto 1")
	closed = append(closed, c.ticket)
	for i := 2; i <= 5; i++ {
		tk := e.newTicketOfContact(c.sector.ID, c.ticket.ContactID, fmt.Sprintf("MSG-%d", i), mergePhone)
		if resp := e.assign(tk.ID, c.anaToken); resp.Status != http.StatusOK {
			t.Fatalf("assign %d: status %d, body %v", i, resp.Status, resp.Body)
		}
		e.closeTargetTicket(tk.ID, tk.ContactID, c.anaToken, c.sector.ID, org, module, fmt.Sprintf("Assunto %d", i), mergePhone)
		closed = append(closed, tk)
	}

	// A situação do lançamento de cada destino: lançado, a lançar, erro,
	// enviando e sem lançamento.
	launchedAt := time.Date(2026, 12, 1, 10, 0, 0, 0, time.UTC)
	if _, err := e.Pool.Exec(t.Context(),
		"insert into legacy_launches (ticket_id, status, legacy_number, launched_at) values ($1, 'launched', '9001', $2)",
		closed[0].ID, launchedAt); err != nil {
		t.Fatal(err)
	}
	if _, err := e.Pool.Exec(t.Context(),
		"insert into legacy_launches (ticket_id, status) values ($1, 'pending')", closed[1].ID); err != nil {
		t.Fatal(err)
	}
	if _, err := e.Pool.Exec(t.Context(),
		"insert into legacy_launches (ticket_id, status, error_kind, error_reason) values ($1, 'failed', 'login_refused', 'Senha expirada.')",
		closed[2].ID); err != nil {
		t.Fatal(err)
	}
	if _, err := e.Pool.Exec(t.Context(),
		"insert into legacy_launches (ticket_id, status, claimed_at, claim_id) values ($1, 'pending', now(), gen_random_uuid())",
		closed[3].ID); err != nil {
		t.Fatal(err)
	}
	// closed[4] fica sem linha em legacy_launches.

	next := e.newTicketOfContact(c.sector.ID, c.ticket.ContactID, "MSG-6", mergePhone)

	// Na fila, qualquer pessoa do setor lê os destinos, sem assumir. O último
	// encerrado vem primeiro.
	status, targets := e.mergeTargets(next.ID, c.biaToken)
	if status != http.StatusOK {
		t.Fatalf("merge targets: status %d", status)
	}
	if len(targets) != 5 {
		t.Fatalf("merge targets = %v, want the five closed tickets", targets)
	}
	wantOrder := []int64{closed[4].ID, closed[3].ID, closed[2].ID, closed[1].ID, closed[0].ID}
	for i, want := range wantOrder {
		if int64(targets[i]["id"].(float64)) != want {
			t.Fatalf("target %d = %v, want %d", i, targets[i]["id"], want)
		}
	}
	first := targets[0]
	if first["protocol"] != closed[4].Protocol || first["closedAt"] == nil ||
		first["subject"] != "Assunto 5" || first["resolution"] != "Enviada a segunda via." ||
		first["assigneeName"] != "ana@exemplo.com" {
		t.Fatalf("first target = %v", first)
	}
	modules, _ := first["modules"].([]any)
	if len(modules) != 1 || modules[0] != "Folha" {
		t.Fatalf("modules of the first target = %v", first["modules"])
	}
	if got := launchSituationJSON(t, first)["status"]; got != "none" {
		t.Fatalf("launch of a target without a launch = %v", got)
	}
	if got := launchSituationJSON(t, targets[1]); got["status"] != "sending" {
		t.Fatalf("launch of the reserved target = %v", got)
	}
	if got := launchSituationJSON(t, targets[2]); got["status"] != "failed" || got["errorReason"] != "Senha expirada." {
		t.Fatalf("launch of the failed target = %v", got)
	}
	if got := launchSituationJSON(t, targets[3]); got["status"] != "pending" {
		t.Fatalf("launch of the pending target = %v", got)
	}
	if got := launchSituationJSON(t, targets[4]); got["status"] != "launched" ||
		got["legacyNumber"] != "9001" || got["launchedAt"] == nil {
		t.Fatalf("launch of the launched target = %v", got)
	}

	// Chamado inexistente responde 404, e um destino que não existe também.
	if status, _ := e.mergeTargets(999999, c.biaToken); status != http.StatusNotFound {
		t.Fatalf("merge targets of an unknown ticket: status %d, want 404", status)
	}
	if resp := e.mergeIntoClosed(next.ID, c.biaToken, "queue", 999999); resp.Status != http.StatusNotFound {
		t.Fatalf("merge into an unknown target: status %d, body %v", resp.Status, resp.Body)
	}

	// Em atendimento, só o responsável lê. Supervisor e administrador não são
	// exceção, e o setor de fora não vê.
	if resp := e.assign(next.ID, c.anaToken); resp.Status != http.StatusOK {
		t.Fatalf("assign: status %d, body %v", resp.Status, resp.Body)
	}
	for name, token := range map[string]string{
		"another agent": c.biaToken, "supervisor": c.supToken, "admin": c.adminToken, "another sector": c.rhToken,
	} {
		if status, _ := e.mergeTargets(next.ID, token); status != http.StatusForbidden {
			t.Fatalf("%s reading the targets: status %d, want 403", name, status)
		}
	}
	if status, targets := e.mergeTargets(next.ID, c.anaToken); status != http.StatusOK || len(targets) != 5 {
		t.Fatalf("assignee reading the targets: status %d, %d targets", status, len(targets))
	}
}

// closeTargetTicketOf is closeTargetTicket for the conversation's own ticket.
func (c conversation) closeTargetTicketOf(ticket ticketRow, token string, sectorID, org, module int64, subject string) {
	c.e.T.Helper()
	c.e.closeTargetTicket(ticket.ID, ticket.ContactID, token, sectorID, org, module, subject, mergePhone)
}

// TestMergeTargetsLeavesOutIneligibleTickets covers the closed tickets that are
// never destinations: phone, cancelled, transferred, merged, of another contact
// or sector (#682, spec #681).
func TestMergeTargetsLeavesOutIneligibleTickets(t *testing.T) {
	t.Parallel()
	c := newConversation(t)
	e := c.e
	c.assign()
	org := e.Organization(c.supToken, "Prefeitura de Campinas", "")
	module := e.moduleOf(c.sector.ID, "Folha")
	e.closeTargetTicket(c.ticket.ID, c.ticket.ContactID, c.anaToken, c.sector.ID, org, module, "Encerrado", mergePhone)
	eligible := c.ticket

	// Cancelado, do mesmo contato.
	cancelled := e.newTicketOfContact(c.sector.ID, c.ticket.ContactID, "MSG-2", mergePhone)
	if resp := e.cancel(cancelled.ID, c.anaToken, "Engano"); resp.Status != http.StatusOK {
		t.Fatalf("cancel: status %d, body %v", resp.Status, resp.Body)
	}
	// Transferido para outro setor, do mesmo contato.
	transferred := e.newTicketOfContact(c.sector.ID, c.ticket.ContactID, "MSG-3", mergePhone)
	if resp := e.assign(transferred.ID, c.anaToken); resp.Status != http.StatusOK {
		t.Fatalf("assign transferred: status %d, body %v", resp.Status, resp.Body)
	}
	rh := *e.userSector("rh@exemplo.com")
	if resp := e.sectorTransfer(transferred.ID, c.anaToken, map[string]any{"sectorId": rh}); resp.Status != http.StatusOK {
		t.Fatalf("transfer: status %d, body %v", resp.Status, resp.Body)
	}
	// Registro por telefone, do mesmo contato.
	phoneTicket := e.registerPhone(c.sector.ID, c.anaToken, map[string]any{
		"contactId": c.ticket.ContactID, "organizationId": org, "moduleIds": []int64{module},
		"subject": "Contracheque", "resolution": "Orientado por telefone.",
		"startedAt": time.Now().Add(-time.Hour), "endedAt": time.Now().Add(-30 * time.Minute),
		"clientRequestId": requestA,
	})
	if phoneTicket.Status != http.StatusCreated {
		t.Fatalf("register phone: status %d, body %v", phoneTicket.Status, phoneTicket.Body)
	}
	phoneID := int64(phoneTicket.Body["id"].(float64))
	// Mesclado: o cancelado vira mesclado no encerrado elegível.
	if _, err := e.Pool.Exec(t.Context(),
		"update tickets set closure_type = 'merged', merged_into_ticket_id = $2, subject = null, resolution = null where id = $1",
		cancelled.ID, eligible.ID); err != nil {
		t.Fatal(err)
	}
	// De outro contato, encerrado normalmente.
	other := e.queuedTicket(c.sector.ID, "MSG-4", "5511900000001")
	if resp := e.assign(other.ID, c.anaToken); resp.Status != http.StatusOK {
		t.Fatalf("assign other: status %d, body %v", resp.Status, resp.Body)
	}
	e.closeTargetTicket(other.ID, other.ContactID, c.anaToken, c.sector.ID, org, module, "Outro contato", "5511900000001")

	next := e.newTicketOfContact(c.sector.ID, c.ticket.ContactID, "MSG-5", mergePhone)
	status, targets := e.mergeTargets(next.ID, c.biaToken)
	if status != http.StatusOK {
		t.Fatalf("merge targets: status %d", status)
	}
	ids := make(map[int64]bool, len(targets))
	for _, target := range targets {
		ids[int64(target["id"].(float64))] = true
	}
	if !ids[eligible.ID] {
		t.Fatalf("the eligible closed ticket is missing: %v", targets)
	}
	for name, id := range map[string]int64{
		"cancelled/merged": cancelled.ID, "transferred": transferred.ID,
		"phone": phoneID, "another contact": other.ID,
	} {
		if ids[id] {
			t.Fatalf("%s appeared among the destinations: %v", name, targets)
		}
	}
}

// TestMergeNewTicketIntoClosedFromTheQueue covers the merge from the queue,
// without assuming, and the effect on both tickets (#682, spec #681).
func TestMergeNewTicketIntoClosedFromTheQueue(t *testing.T) {
	t.Parallel()
	c := newConversation(t)
	e := c.e
	c.assign()
	org := e.Organization(c.supToken, "Prefeitura de Campinas", "")
	module := e.moduleOf(c.sector.ID, "Folha")
	e.closeTargetTicket(c.ticket.ID, c.ticket.ContactID, c.anaToken, c.sector.ID, org, module, "Contracheque", mergePhone)
	target := c.ticket
	before := e.closedByMerge(target.ID)
	ana := e.userID("ana@exemplo.com")
	bia := e.userID("bia@exemplo.com")
	sentBefore := len(e.WhatsApp.SentMessages())

	// Duas mensagens do contato enquanto o chamado novo espera na fila.
	next := e.newTicketOfContact(c.sector.ID, target.ContactID, "MSG-2", mergePhone)
	e.receive(c.sector.ID, text("MSG-3", mergePhone+"@s.whatsapp.net", mergePhone, "Só confirmando"))
	moved := e.messages(next.ID)
	if len(moved) != 2 {
		t.Fatalf("messages of the new ticket = %d, want 2", len(moved))
	}

	resp := e.mergeIntoClosed(next.ID, c.biaToken, "queue", target.ID)
	if resp.Status != http.StatusOK || int64(resp.Body["id"].(float64)) != target.ID ||
		resp.Body["protocol"] != target.Protocol || resp.Body["status"] != "closed" ||
		int64(resp.Body["mergedTicketId"].(float64)) != next.ID ||
		resp.Body["mergedTicketProtocol"] != next.Protocol {
		t.Fatalf("merge from the queue: status %d, body %v", resp.Status, resp.Body)
	}

	// O chamado novo fica mesclado, com quem mesclou como responsável (a fila
	// não tinha um), sem assunto, resolução nem módulos.
	merged := e.mergedState(next.ID)
	if merged.Status != "closed" || merged.ClosureType == nil || *merged.ClosureType != "merged" ||
		merged.MergedInto == nil || *merged.MergedInto != target.ID ||
		merged.Subject != nil || merged.Resolution != nil || merged.Modules != 0 ||
		merged.ClosedByID == nil || *merged.ClosedByID != bia ||
		merged.ClosedAt == nil || merged.EndedAt == nil {
		t.Fatalf("new ticket after the merge = %+v", merged)
	}
	if got := e.assignment(next.ID); got.AssigneeID == nil || *got.AssigneeID != bia {
		t.Fatalf("assignee of the merged ticket = %+v", got)
	}

	// O destino continua com tudo o que tinha; só o fim passa ao instante da
	// mesclagem.
	after := e.closedByMerge(target.ID)
	if after.Status != "closed" || after.ClosureType == nil || *after.ClosureType != "resolved" ||
		after.Subject == nil || *after.Subject != "Contracheque" ||
		after.Resolution == nil || *after.Resolution != "Enviada a segunda via." ||
		after.OrganizationID == nil || *after.OrganizationID != org ||
		after.ClosedByID == nil || *after.ClosedByID != ana ||
		after.AssigneeID == nil || *after.AssigneeID != ana ||
		after.ClosedAt == nil || before.ClosedAt == nil || !after.ClosedAt.Equal(*before.ClosedAt) ||
		after.StartedAt != before.StartedAt ||
		after.EndedAt == nil || before.EndedAt == nil || !after.EndedAt.After(*before.EndedAt) ||
		after.Modules != 1 {
		t.Fatalf("target after the merge = %+v, before = %+v", after, before)
	}

	// As mensagens passaram para o destino, na ordem do tempo, e o novo ficou
	// sem nenhuma.
	if n := e.messageCount(next.ID); n != 0 {
		t.Fatalf("messages left in the merged ticket = %d", n)
	}
	targetMessages := e.messages(target.ID)
	if len(targetMessages) != 3 || *targetMessages[len(targetMessages)-1].ExternalMessageID != "MSG-3" {
		t.Fatalf("conversation of the target = %+v", targetMessages)
	}
	for _, old := range moved {
		found := false
		for _, m := range targetMessages {
			if m.ID == old.ID && m.SentAt.Equal(old.SentAt) && str(m.Body) == str(old.Body) {
				found = true
			}
		}
		if !found {
			t.Fatalf("message %d did not move to the target", old.ID)
		}
	}

	// Auditoria dos dois lados.
	actions, changes := e.AuditChanges("ticket", next.ID)
	last := changes[len(changes)-1]
	if actions[len(actions)-1] != "ticket_merged" || last["merged_into_ticket_id"]["to"] != float64(target.ID) ||
		len(last["message_ids"]["to"].([]any)) != 2 || last["closure_type"]["to"] != "merged" ||
		last["closed_by_id"]["to"] != float64(bia) || last["closed_at"]["to"] == nil || last["ended_at"]["to"] == nil {
		t.Fatalf("audit of the merged ticket = %v %v", actions[len(actions)-1], last)
	}
	actions, changes = e.AuditChanges("ticket", target.ID)
	last = changes[len(changes)-1]
	if actions[len(actions)-1] != "ticket_received_closed_merge" ||
		last["merged_ticket_id"]["to"] != float64(next.ID) || last["merged_protocol"]["to"] != next.Protocol ||
		last["ended_at"]["to"] == nil {
		t.Fatalf("audit of the target = %v %v", actions[len(actions)-1], last)
	}

	// A conversa do destino mostra o aviso da mesclagem, com o protocolo.
	logs := e.DoList(http.MethodGet, fmt.Sprintf("/api/tickets/%d/assignments", target.ID), c.anaToken)
	var notice map[string]any
	for _, log := range logs {
		if log["action"] == "ticket_received_closed_merge" {
			notice = log
		}
	}
	if notice == nil || notice["mergedProtocol"] != next.Protocol || notice["actor"].(map[string]any)["name"] != "bia@exemplo.com" {
		t.Fatalf("merge notice in the target = %v", logs)
	}

	// Nada vai ao cliente, nenhum lançamento nasce e o contato fica sem chamado
	// aberto.
	if got := len(e.WhatsApp.SentMessages()); got != sentBefore {
		t.Fatalf("messages sent to the customer = %d, want %d", got, sentBefore)
	}
	if e.legacyLaunchCount(target.ID) != 0 || e.legacyLaunchCount(next.ID) != 0 {
		t.Fatalf("a launch appeared in the merge")
	}
	for _, tk := range e.tickets(c.sector.ID) {
		if tk.ContactID == target.ContactID && tk.Status != "closed" {
			t.Fatalf("open ticket left for the contact: %+v", tk)
		}
	}
	// O chamado novo aparece em Atendimentos como Mesclado, com o link.
	detail := e.detailAs(next.ID, c.anaToken)
	mergedInto, ok := detail["mergedInto"].(map[string]any)
	if !ok || int64(mergedInto["id"].(float64)) != target.ID || mergedInto["protocol"] != target.Protocol {
		t.Fatalf("mergedInto of the new ticket = %v", detail["mergedInto"])
	}
	var listRow map[string]any
	for _, row := range e.DoPageItems(fmt.Sprintf("/api/closed-tickets?sectorId=%d", c.sector.ID), c.anaToken) {
		if int64(row["id"].(float64)) == next.ID {
			listRow = row
		}
	}
	if listRow == nil || listRow["closureType"] != "merged" {
		t.Fatalf("merged ticket in Atendimentos = %v", listRow)
	}
	listed, ok := listRow["mergedInto"].(map[string]any)
	if !ok || int64(listed["id"].(float64)) != target.ID || listed["protocol"] != target.Protocol {
		t.Fatalf("mergedInto in Atendimentos = %v", listRow["mergedInto"])
	}
}

// TestMergeNewTicketIntoClosedAfterAssuming covers the merge from the
// attendance, only by the responsible, with the messages, attachments,
// reactions, versions and deletions moving to the closed destination (#682,
// spec #681).
func TestMergeNewTicketIntoClosedAfterAssuming(t *testing.T) {
	t.Parallel()
	c := newConversation(t)
	e := c.e
	c.assign()
	org := e.Organization(c.supToken, "Prefeitura de Campinas", "")
	module := e.moduleOf(c.sector.ID, "Folha")
	e.closeTargetTicket(c.ticket.ID, c.ticket.ContactID, c.anaToken, c.sector.ID, org, module, "Contracheque", mergePhone)
	target := c.ticket

	next := e.newTicketOfContact(c.sector.ID, target.ContactID, "MSG-2", mergePhone)
	if resp := e.assign(next.ID, c.anaToken); resp.Status != http.StatusOK {
		t.Fatalf("assign: status %d, body %v", resp.Status, resp.Body)
	}
	// Uma resposta com anexo, uma edição e uma exclusão do cliente e uma reação.
	if resp := e.sendText(next.ID, c.anaToken, requestA, "Vou verificar"); resp.Status != http.StatusOK {
		t.Fatalf("send: status %d, body %v", resp.Status, resp.Body)
	}
	png := append([]byte("\x89PNG\r\n\x1a\n"), make([]byte, 32)...)
	if resp := e.sendFile(next.ID, c.anaToken, requestB, "print.png", "image/png", png, "Segue o print"); resp.Status != http.StatusOK {
		t.Fatalf("send file: status %d, body %v", resp.Status, resp.Body)
	}
	e.receive(c.sector.ID, text("MSG-3", mergePhone+"@s.whatsapp.net", mergePhone, "Outra mensagem"))
	e.edit(c.sector.ID, "EV-EDIT-1", "MSG-2", "Voltei, o problema continua (editado)", time.Now())
	e.revoke(c.sector.ID, "EV-REVOKE-1", "MSG-3", false, time.Now())
	e.react(c.sector.ID, "MSG-2", "👍", time.Now())
	agentMessage := e.outbound(next.ID)[0]
	if resp := e.editMessage(agentMessage.ID, c.anaToken, "1b2c3d4e-1d0a-4f5b-9c1e-0a1b2c3d4e5f", "Vou verificar (revisto)"); resp.Status != http.StatusOK {
		t.Fatalf("edit before merge: status %d, body %v", resp.Status, resp.Body)
	}
	before := e.messages(next.ID)
	if len(before) != 4 {
		t.Fatalf("messages of the new ticket = %d, want 4", len(before))
	}

	// Só o responsável mescla; supervisor e administrador não são exceção, e a
	// origem precisa bater com a situação.
	for name, token := range map[string]string{
		"another agent": c.biaToken, "supervisor": c.supToken, "admin": c.adminToken,
	} {
		resp := e.mergeIntoClosed(next.ID, token, "assigned", target.ID)
		if resp.Status != http.StatusForbidden {
			t.Fatalf("%s merging: status %d, body %v", name, resp.Status, resp.Body)
		}
	}
	if resp := e.mergeIntoClosed(next.ID, c.anaToken, "queue", target.ID); resp.Status != http.StatusConflict ||
		resp.Body["error"] != "Este chamado não está mais na fila. Atualize a lista e tente novamente." {
		t.Fatalf("assigned ticket merged from the queue: status %d, body %v", resp.Status, resp.Body)
	}
	if got := e.mergedState(next.ID); got.MergedInto != nil {
		t.Fatalf("new ticket changed in the refusal = %+v", got)
	}

	resp := e.mergeIntoClosed(next.ID, c.anaToken, "assigned", target.ID)
	if resp.Status != http.StatusOK || int64(resp.Body["id"].(float64)) != target.ID {
		t.Fatalf("merge from the attendance: status %d, body %v", resp.Status, resp.Body)
	}

	// As mensagens passaram com anexos, versões, exclusão, reação e horários.
	if n := e.messageCount(next.ID); n != 0 {
		t.Fatalf("messages left in the merged ticket = %d", n)
	}
	moved := e.messages(target.ID)
	if len(moved) != 5 {
		t.Fatalf("messages of the target = %d, want its own and the four moved", len(moved))
	}
	byExternal := make(map[string]messageRow, len(moved))
	for _, m := range moved {
		byExternal[*m.ExternalMessageID] = m
	}
	for _, old := range before {
		m, ok := byExternal[*old.ExternalMessageID]
		if !ok || m.ID != old.ID || !m.SentAt.Equal(old.SentAt) || str(m.Body) != str(old.Body) {
			t.Fatalf("message %s changed in the merge: before %+v, after %+v", str(old.ExternalMessageID), old, m)
		}
	}
	var versions, reactions int
	if err := e.Pool.QueryRow(t.Context(), "select count(*) from message_changes where message_id = $1", byExternal["MSG-2"].ID).Scan(&versions); err != nil {
		t.Fatal(err)
	}
	if err := e.Pool.QueryRow(t.Context(), "select count(*) from message_reactions where message_id = $1", byExternal["MSG-2"].ID).Scan(&reactions); err != nil {
		t.Fatal(err)
	}
	if versions == 0 || reactions == 0 {
		t.Fatalf("versions = %d, reactions = %d, want both moved", versions, reactions)
	}
	var actionTicket int64
	if err := e.Pool.QueryRow(t.Context(), "select ticket_id from message_actions where message_id = $1", agentMessage.ID).Scan(&actionTicket); err != nil {
		t.Fatal(err)
	}
	if actionTicket != target.ID {
		t.Fatalf("message action of ticket %d, want %d", actionTicket, target.ID)
	}

	// Um chamado na fila recusa a mesclagem vinda do atendimento.
	queued := e.newTicketOfContact(c.sector.ID, target.ContactID, "MSG-4", mergePhone)
	if resp := e.mergeIntoClosed(queued.ID, c.anaToken, "assigned", target.ID); resp.Status != http.StatusConflict ||
		resp.Body["error"] != "Este chamado está na fila. Assuma o chamado antes de mesclar." {
		t.Fatalf("queued ticket merged from the attendance: status %d, body %v", resp.Status, resp.Body)
	}
}

// TestMergeIntoClosedRefusesIneligibleTarget covers the refusals that leave
// everything as it was (#682, spec #681).
func TestMergeIntoClosedRefusesIneligibleTarget(t *testing.T) {
	t.Parallel()
	// newMergeEnv closes the conversation's ticket as the eligible target and
	// returns its organization and module, without creating the new ticket yet.
	newMergeEnv := func(t *testing.T) (conversation, int64, int64, int64) {
		t.Helper()
		c := newConversation(t)
		e := c.e
		c.assign()
		org := e.Organization(c.supToken, "Prefeitura de Campinas", "")
		module := e.moduleOf(c.sector.ID, "Folha")
		e.closeTargetTicket(c.ticket.ID, c.ticket.ContactID, c.anaToken, c.sector.ID, org, module, "Contracheque", mergePhone)
		return c, c.ticket.ID, org, module
	}
	const notEligible = "Este atendimento não pode mais receber a mesclagem. Atualize a lista e escolha outro."

	t.Run("cancelled target", func(t *testing.T) {
		t.Parallel()
		c, target, _, _ := newMergeEnv(t)
		e := c.e
		refused := e.newTicketOfContact(c.sector.ID, c.ticket.ContactID, "MSG-3", mergePhone)
		if resp := e.cancel(refused.ID, c.anaToken, "Engano"); resp.Status != http.StatusOK {
			t.Fatalf("cancel: status %d, body %v", resp.Status, resp.Body)
		}
		next := e.newTicketOfContact(c.sector.ID, c.ticket.ContactID, "MSG-4", mergePhone)
		resp := e.mergeIntoClosed(next.ID, c.anaToken, "queue", refused.ID)
		if resp.Status != http.StatusConflict || resp.Body["error"] != notEligible {
			t.Fatalf("merge into a cancelled ticket: status %d, body %v", resp.Status, resp.Body)
		}
		assertMergeRefusalLeftEverything(t, e, next.ID, target)
	})

	t.Run("phone target", func(t *testing.T) {
		t.Parallel()
		c, target, org, module := newMergeEnv(t)
		e := c.e
		phone := e.registerPhone(c.sector.ID, c.anaToken, map[string]any{
			"contactId": c.ticket.ContactID, "organizationId": org, "moduleIds": []int64{module},
			"subject": "Contracheque", "resolution": "Orientado por telefone.",
			"startedAt": time.Now().Add(-time.Hour), "endedAt": time.Now().Add(-30 * time.Minute),
			"clientRequestId": requestB,
		})
		if phone.Status != http.StatusCreated {
			t.Fatalf("register phone: status %d, body %v", phone.Status, phone.Body)
		}
		phoneID := int64(phone.Body["id"].(float64))
		next := e.newTicketOfContact(c.sector.ID, c.ticket.ContactID, "MSG-3", mergePhone)
		resp := e.mergeIntoClosed(next.ID, c.anaToken, "queue", phoneID)
		if resp.Status != http.StatusConflict || resp.Body["error"] != notEligible {
			t.Fatalf("merge into a phone ticket: status %d, body %v", resp.Status, resp.Body)
		}
		assertMergeRefusalLeftEverything(t, e, next.ID, target)
	})

	t.Run("another contact", func(t *testing.T) {
		t.Parallel()
		c, target, org, module := newMergeEnv(t)
		e := c.e
		other := e.queuedTicket(c.sector.ID, "MSG-3", "5511900000001")
		if resp := e.assign(other.ID, c.anaToken); resp.Status != http.StatusOK {
			t.Fatalf("assign: status %d, body %v", resp.Status, resp.Body)
		}
		e.closeTargetTicket(other.ID, other.ContactID, c.anaToken, c.sector.ID, org, module, "Outro", "5511900000001")
		next := e.newTicketOfContact(c.sector.ID, c.ticket.ContactID, "MSG-4", mergePhone)
		resp := e.mergeIntoClosed(next.ID, c.anaToken, "queue", other.ID)
		if resp.Status != http.StatusConflict || resp.Body["error"] != notEligible {
			t.Fatalf("merge into another contact: status %d, body %v", resp.Status, resp.Body)
		}
		assertMergeRefusalLeftEverything(t, e, next.ID, target)
	})

	t.Run("transferred target", func(t *testing.T) {
		t.Parallel()
		c, target, _, _ := newMergeEnv(t)
		e := c.e
		refused := e.newTicketOfContact(c.sector.ID, c.ticket.ContactID, "MSG-3", mergePhone)
		if resp := e.assign(refused.ID, c.anaToken); resp.Status != http.StatusOK {
			t.Fatalf("assign: status %d, body %v", resp.Status, resp.Body)
		}
		rh := *e.userSector("rh@exemplo.com")
		if resp := e.sectorTransfer(refused.ID, c.anaToken, map[string]any{"sectorId": rh}); resp.Status != http.StatusOK {
			t.Fatalf("transfer: status %d, body %v", resp.Status, resp.Body)
		}
		next := e.newTicketOfContact(c.sector.ID, c.ticket.ContactID, "MSG-4", mergePhone)
		resp := e.mergeIntoClosed(next.ID, c.anaToken, "queue", refused.ID)
		if resp.Status != http.StatusConflict || resp.Body["error"] != notEligible {
			t.Fatalf("merge into a transferred ticket: status %d, body %v", resp.Status, resp.Body)
		}
		assertMergeRefusalLeftEverything(t, e, next.ID, target)
	})

	t.Run("another sector", func(t *testing.T) {
		t.Parallel()
		c, target, _, _ := newMergeEnv(t)
		e := c.e
		rh := *e.userSector("rh@exemplo.com")
		other := e.queuedTicket(rh, "MSG-3", mergePhone)
		if resp := e.assign(other.ID, c.rhToken); resp.Status != http.StatusOK {
			t.Fatalf("assign other sector: status %d, body %v", resp.Status, resp.Body)
		}
		rhOrg := e.Organization(c.supToken, "Câmara de Campinas", "")
		rhModule := e.moduleOf(rh, "Ponto")
		e.closeTargetTicket(other.ID, other.ContactID, c.rhToken, rh, rhOrg, rhModule, "Outro setor", mergePhone)
		next := e.newTicketOfContact(c.sector.ID, c.ticket.ContactID, "MSG-4", mergePhone)
		resp := e.mergeIntoClosed(next.ID, c.anaToken, "queue", other.ID)
		if resp.Status != http.StatusConflict || resp.Body["error"] != notEligible {
			t.Fatalf("merge into another sector: status %d, body %v", resp.Status, resp.Body)
		}
		assertMergeRefusalLeftEverything(t, e, next.ID, target)
	})

	t.Run("merged target", func(t *testing.T) {
		t.Parallel()
		c, target, _, _ := newMergeEnv(t)
		e := c.e
		refused := e.newTicketOfContact(c.sector.ID, c.ticket.ContactID, "MSG-3", mergePhone)
		if resp := e.cancel(refused.ID, c.anaToken, "Engano"); resp.Status != http.StatusOK {
			t.Fatalf("cancel: status %d, body %v", resp.Status, resp.Body)
		}
		if _, err := e.Pool.Exec(t.Context(),
			"update tickets set closure_type = 'merged', merged_into_ticket_id = $2, subject = null, resolution = null where id = $1",
			refused.ID, target); err != nil {
			t.Fatal(err)
		}
		next := e.newTicketOfContact(c.sector.ID, c.ticket.ContactID, "MSG-4", mergePhone)
		resp := e.mergeIntoClosed(next.ID, c.anaToken, "queue", refused.ID)
		if resp.Status != http.StatusConflict || resp.Body["error"] != notEligible {
			t.Fatalf("merge into a merged ticket: status %d, body %v", resp.Status, resp.Body)
		}
		assertMergeRefusalLeftEverything(t, e, next.ID, target)
	})
}

// assertMergeRefusalLeftEverything checks a refused merge left the new ticket
// open, the target as it was and the new ticket's messages in place.
func assertMergeRefusalLeftEverything(t *testing.T, e *testEnv, next, target int64) {
	t.Helper()
	if got := e.mergedState(next); got.MergedInto != nil || got.Status != "queued" {
		t.Fatalf("new ticket after the refusal = %+v", got)
	}
	if n := e.messageCount(next); n != 1 {
		t.Fatalf("messages of the new ticket after the refusal = %d", n)
	}
	if got := e.mergedState(target); got.Status != "closed" || got.ClosureType == nil || *got.ClosureType != "resolved" {
		t.Fatalf("target after the refusal = %+v", got)
	}
}

// TestMergeIntoClosedRefusesReservedLegacyLaunch proves the merge is refused
// while the robot has the target's launch reserved, and that a launch waiting
// or already launched is left untouched (#682, spec #681).
func TestMergeIntoClosedRefusesReservedLegacyLaunch(t *testing.T) {
	t.Parallel()
	const busy = "Este atendimento está sendo enviado ao sistema legado agora. Tente mesclar de novo em alguns minutos."

	// targetWithLaunch closes the conversation's ticket with the automatic key
	// on, so the launch is queued, and configures the mappings the robot reads.
	targetWithLaunch := func(t *testing.T) (conversation, int64, int64) {
		t.Helper()
		c := newConversation(t)
		e := c.e
		e.setAutomaticLaunch(t, c.adminToken, true)
		c.assign()
		org := e.Organization(c.supToken, "Prefeitura de Campinas", "")
		module := e.moduleOf(c.sector.ID, "Folha")
		e.setLegacyOrganization(org, "CLI-B")
		e.setLegacySector(c.sector.ID, "SOCIAL")
		e.setLegacyUser(c.ana.ID, "ANA")
		system := "SIS-B"
		e.setModuleLegacy(module, c.sector.ID, &system, nil)
		e.closeTargetTicket(c.ticket.ID, c.ticket.ContactID, c.anaToken, c.sector.ID, org, module, "Contracheque", mergePhone)
		next := e.newTicketOfContact(c.sector.ID, c.ticket.ContactID, "MSG-2", mergePhone)
		return c, c.ticket.ID, next.ID
	}

	t.Run("reserved launch refuses and changes nothing", func(t *testing.T) {
		t.Parallel()
		c, target, next := targetWithLaunch(t)
		e := c.e
		if status, body := e.robotNext(t); status != http.StatusOK {
			t.Fatalf("reserve the launch: status %d, body %v", status, body)
		}
		launch, ok := e.legacyLaunch(target)
		if !ok || launch.ClaimedAt == nil {
			t.Fatalf("launch of the target = %+v, want reserved", launch)
		}
		before := e.closedByMerge(target)
		resp := e.mergeIntoClosed(next, c.biaToken, "queue", target)
		if resp.Status != http.StatusConflict || resp.Body["error"] != busy {
			t.Fatalf("merge with the launch reserved: status %d, body %v", resp.Status, resp.Body)
		}
		after := e.closedByMerge(target)
		if after.EndedAt == nil || before.EndedAt == nil || !after.EndedAt.Equal(*before.EndedAt) {
			t.Fatalf("end of the target changed in the refusal: %+v -> %+v", before.EndedAt, after.EndedAt)
		}
		if got := e.mergedState(next); got.MergedInto != nil {
			t.Fatalf("new ticket after the refusal = %+v", got)
		}
		if n := e.messageCount(next); n != 1 {
			t.Fatalf("messages of the new ticket after the refusal = %d", n)
		}
		if launch, ok := e.legacyLaunch(target); !ok || launch.ClaimedAt == nil {
			t.Fatalf("launch after the refusal = %+v, want still reserved", launch)
		}
	})

	t.Run("a launch waiting in the queue is left untouched", func(t *testing.T) {
		t.Parallel()
		c, target, next := targetWithLaunch(t)
		e := c.e
		resp := e.mergeIntoClosed(next, c.biaToken, "queue", target)
		if resp.Status != http.StatusOK {
			t.Fatalf("merge: status %d, body %v", resp.Status, resp.Body)
		}
		if n := e.legacyLaunchCount(target); n != 1 {
			t.Fatalf("launches of the target = %d, want the queued one kept", n)
		}
		if launch, ok := e.legacyLaunch(target); !ok || launch.Status != db.LegacyLaunchStatusPending ||
			launch.Attempts != 0 || launch.ClaimedAt != nil {
			t.Fatalf("launch of the target = %+v, want the same pending one", launch)
		}
		if n := e.legacyLaunchCount(next); n != 0 {
			t.Fatalf("launches of the merged ticket = %d, want none", n)
		}
	})

	t.Run("a launched one is not resent", func(t *testing.T) {
		t.Parallel()
		c := newConversation(t)
		e := c.e
		c.assign()
		org := e.Organization(c.supToken, "Prefeitura de Campinas", "")
		module := e.moduleOf(c.sector.ID, "Folha")
		e.closeTargetTicket(c.ticket.ID, c.ticket.ContactID, c.anaToken, c.sector.ID, org, module, "Contracheque", mergePhone)
		target := c.ticket
		launchedAt := time.Date(2026, 12, 1, 9, 0, 0, 0, time.UTC)
		if _, err := e.Pool.Exec(t.Context(),
			"insert into legacy_launches (ticket_id, status, legacy_number, launched_at, attempts) values ($1, 'launched', '9001', $2, 3)",
			target.ID, launchedAt); err != nil {
			t.Fatal(err)
		}
		next := e.newTicketOfContact(c.sector.ID, target.ContactID, "MSG-2", mergePhone)
		if resp := e.mergeIntoClosed(next.ID, c.biaToken, "queue", target.ID); resp.Status != http.StatusOK {
			t.Fatalf("merge: status %d, body %v", resp.Status, resp.Body)
		}
		launch, ok := e.legacyLaunch(target.ID)
		if !ok || launch.Status != db.LegacyLaunchStatusLaunched || launch.LegacyNumber == nil || *launch.LegacyNumber != "9001" ||
			launch.Attempts != 3 || launch.LaunchedAt == nil || !launch.LaunchedAt.Equal(launchedAt) {
			t.Fatalf("launch of the launched target = %+v", launch)
		}
	})

	t.Run("a reserved launch refuses the merge with an edit too", func(t *testing.T) {
		t.Parallel()
		c, target, next := targetWithLaunch(t)
		e := c.e
		if status, body := e.robotNext(t); status != http.StatusOK {
			t.Fatalf("reserve the launch: status %d, body %v", status, body)
		}
		before := e.closedByMerge(target)
		resp := e.mergeIntoClosedWithResolution(next, c.biaToken, "queue", target, "Resolução nova na mesclagem.")
		if resp.Status != http.StatusConflict || resp.Body["error"] != busy {
			t.Fatalf("merge with the resolution edited and the launch reserved: status %d, body %v", resp.Status, resp.Body)
		}
		after := e.closedByMerge(target)
		if after.Resolution == nil || before.Resolution == nil || *after.Resolution != *before.Resolution {
			t.Fatalf("resolution after the refusal = %v, before = %v", after.Resolution, before.Resolution)
		}
		actions, _ := e.AuditChanges("ticket", target)
		for _, action := range actions {
			if action == "ticket_corrected" {
				t.Fatalf("audit of the target = %v, want no correction", actions)
			}
		}
		if got := e.mergedState(next); got.MergedInto != nil {
			t.Fatalf("new ticket after the refusal = %+v", got)
		}
	})
}

// TestMergeIntoClosedAndMessageArriveAtOnce proves a message that arrives
// during the merge falls in a single ticket, without loss or duplication
// (#682, spec #681).
func TestMergeIntoClosedAndMessageArriveAtOnce(t *testing.T) {
	t.Parallel()
	for i := range 6 {
		t.Run(fmt.Sprint(i), func(t *testing.T) {
			t.Parallel()
			c := newConversation(t)
			e := c.e
			c.assign()
			org := e.Organization(c.supToken, "Prefeitura de Campinas", "")
			module := e.moduleOf(c.sector.ID, "Folha")
			e.closeTargetTicket(c.ticket.ID, c.ticket.ContactID, c.anaToken, c.sector.ID, org, module, "Contracheque", mergePhone)
			target := c.ticket
			next := e.newTicketOfContact(c.sector.ID, target.ContactID, "MSG-2", mergePhone)

			var wg sync.WaitGroup
			var merged response
			start := make(chan struct{})
			wg.Go(func() {
				<-start
				merged = e.mergeIntoClosed(next.ID, c.biaToken, "queue", target.ID)
			})
			wg.Go(func() {
				<-start
				e.receive(c.sector.ID, text("MSG-3", mergePhone+"@s.whatsapp.net", mergePhone, "Chegou durante a mesclagem"))
			})
			close(start)
			wg.Wait()

			if merged.Status != http.StatusOK {
				t.Fatalf("merge: status %d, body %v", merged.Status, merged.Body)
			}
			// A mensagem existe uma vez só, e caiu no destino ou num chamado
			// aberto do contato, nunca no mesclado nem duplicada.
			var ticketID int64
			var total int
			if err := e.Pool.QueryRow(t.Context(), `
				select count(*), coalesce(min(ticket_id), 0) from messages where external_message_id = 'MSG-3'`).
				Scan(&total, &ticketID); err != nil {
				t.Fatal(err)
			}
			if total != 1 {
				t.Fatalf("occurrences of the message = %d, want exactly 1", total)
			}
			if ticketID != target.ID {
				var status string
				if err := e.Pool.QueryRow(t.Context(), "select status::text from tickets where id = $1", ticketID).Scan(&status); err != nil {
					t.Fatal(err)
				}
				if status != "queued" && status != "in_progress" {
					t.Fatalf("message fell in ticket %d with status %s", ticketID, status)
				}
			}
			if n := e.messageCount(next.ID); n != 0 {
				t.Fatalf("messages left in the merged ticket = %d", n)
			}
		})
	}
}

// TestMergeNewTicketIntoClosedOpensNoLaunch proves a merge into a closed
// attendance creates no launch and never sends a message to the customer when
// the automatic key is on (#682, spec #681).
func TestMergeNewTicketIntoClosedDoesNotLaunch(t *testing.T) {
	t.Parallel()
	c := newConversation(t)
	e := c.e
	e.setAutomaticLaunch(t, c.adminToken, true)
	c.assign()
	org := e.Organization(c.supToken, "Prefeitura de Campinas", "")
	module := e.moduleOf(c.sector.ID, "Folha")
	e.setLegacyOrganization(org, "CLI-B")
	e.setLegacySector(c.sector.ID, "SOCIAL")
	e.setLegacyUser(c.ana.ID, "ANA")
	system := "SIS-B"
	e.setModuleLegacy(module, c.sector.ID, &system, nil)
	e.closeTargetTicket(c.ticket.ID, c.ticket.ContactID, c.anaToken, c.sector.ID, org, module, "Contracheque", mergePhone)
	target := c.ticket
	launchBefore, ok := e.legacyLaunch(target.ID)
	if !ok || launchBefore.Status != db.LegacyLaunchStatusPending {
		t.Fatalf("launch of the target before the merge = %+v", launchBefore)
	}
	next := e.newTicketOfContact(c.sector.ID, target.ContactID, "MSG-2", mergePhone)
	sentBefore := len(e.WhatsApp.SentMessages())

	if resp := e.mergeIntoClosed(next.ID, c.biaToken, "queue", target.ID); resp.Status != http.StatusOK {
		t.Fatalf("merge: status %d, body %v", resp.Status, resp.Body)
	}
	if got := len(e.WhatsApp.SentMessages()); got != sentBefore {
		t.Fatalf("messages sent to the customer = %d, want %d", got, sentBefore)
	}
	if n := e.legacyLaunchCount(target.ID); n != 1 {
		t.Fatalf("launches of the target = %d, want only the existing one", n)
	}
	if n := e.legacyLaunchCount(next.ID); n != 0 {
		t.Fatalf("launches of the merged ticket = %d, want none", n)
	}
	launchAfter, ok := e.legacyLaunch(target.ID)
	if !ok || launchAfter.Status != db.LegacyLaunchStatusPending || launchAfter.Attempts != launchBefore.Attempts {
		t.Fatalf("launch of the target after the merge = %+v", launchAfter)
	}
}

// TestMergeAcceptsAnOlderTargetEvenAfterANewerClosing covers the destination
// shown by the window: an older closed attendance is accepted while it is still
// eligible, even if another one was closed later (#682, spec #681).
func TestMergeAcceptsAnOlderTargetEvenAfterANewerClosing(t *testing.T) {
	t.Parallel()
	c := newConversation(t)
	e := c.e
	c.assign()
	org := e.Organization(c.supToken, "Prefeitura de Campinas", "")
	module := e.moduleOf(c.sector.ID, "Folha")
	e.closeTargetTicket(c.ticket.ID, c.ticket.ContactID, c.anaToken, c.sector.ID, org, module, "Mais antigo", mergePhone)
	older := c.ticket
	newer := e.newTicketOfContact(c.sector.ID, older.ContactID, "MSG-2", mergePhone)
	if resp := e.assign(newer.ID, c.anaToken); resp.Status != http.StatusOK {
		t.Fatalf("assign newer: status %d, body %v", resp.Status, resp.Body)
	}
	e.closeTargetTicket(newer.ID, newer.ContactID, c.anaToken, c.sector.ID, org, module, "Mais novo", mergePhone)
	next := e.newTicketOfContact(c.sector.ID, older.ContactID, "MSG-3", mergePhone)

	resp := e.mergeIntoClosed(next.ID, c.biaToken, "queue", older.ID)
	if resp.Status != http.StatusOK || int64(resp.Body["id"].(float64)) != older.ID {
		t.Fatalf("merge into the older target: status %d, body %v", resp.Status, resp.Body)
	}
	if got := e.mergedState(next.ID); got.MergedInto == nil || *got.MergedInto != older.ID {
		t.Fatalf("new ticket after the merge = %+v", got)
	}
	// O encerrado mais novo não recebeu nada e continua igual.
	if got := e.closedByMerge(newer.ID); got.Subject == nil || *got.Subject != "Mais novo" ||
		got.ClosureType == nil || *got.ClosureType != "resolved" {
		t.Fatalf("newer target after the merge = %+v", got)
	}
}

// TestDashboardAfterMergingIntoAClosedTicket covers the Dashboard numbers
// (#682, spec #681): the merged ticket stays out of the closings but counts as
// received, and the target counts once by closed_at, with the new ended_at in
// the handling time.
func TestDashboardAfterMergingIntoAClosedTicket(t *testing.T) {
	t.Parallel()
	d := newDashboard(t)
	query := filtered("sectorId", d.contab.ID)
	contact, phone := d.contact(d.orgA)

	target := d.e.queuedTicket(d.contab.ID, "IN-T", phone)
	if resp := d.e.assign(target.ID, d.anaToken); resp.Status != http.StatusOK {
		t.Fatalf("assign target: status %d, body %v", resp.Status, resp.Body)
	}
	d.close(target.ID, d.anaToken, d.form(d.orgA, d.modA))
	// O destino esperou duas horas e o atendimento durou uma hora.
	targetArrived := dashboardNoon.Add(-3 * time.Hour)
	targetAssigned := dashboardNoon.Add(-2 * time.Hour)
	targetEnded := dashboardNoon.Add(-time.Hour)
	d.setTimes(target.ID, ticketTimes{arrived: &targetArrived, assigned: &targetAssigned, ended: &targetEnded, closed: &targetEnded})

	// A mensagem seguinte abre o chamado novo, que entra no período.
	d.e.receive(d.contab.ID, text("IN-N", phone+"@s.whatsapp.net", phone, "Só confirmando"))
	next := d.e.queuedTicketOf(d.contab.ID, contact)
	nextArrived := dashboardNoon.Add(-30 * time.Minute)
	d.setTimes(next.ID, ticketTimes{arrived: &nextArrived})

	before := d.numbers(d.supToken, query)
	if resp := d.e.mergeIntoClosed(next.ID, d.biaToken, "queue", target.ID); resp.Status != http.StatusOK {
		t.Fatalf("merge: status %d, body %v", resp.Status, resp.Body)
	}

	// O tempo médio usa o ended_at novo: o retorno entra no atendimento.
	returned := dashboardNoon
	if _, err := d.e.Pool.Exec(t.Context(), "update tickets set ended_at = $2 where id = $1", target.ID, returned); err != nil {
		t.Fatal(err)
	}

	after := d.numbers(d.supToken, query)
	if after["resolved"] != 1 || after["cancelled"] != 0 || after["transferred"] != 0 {
		t.Fatalf("numbers after the merge = %v, want only the target resolved", after)
	}
	if after["received"] != 2 {
		t.Fatalf("received = %v, want the target and the merged ticket", after["received"])
	}
	if after["averageHandlingSeconds"] != int(2*time.Hour/time.Second) {
		t.Fatalf("average handling = %v, want 2h from the new ended_at (%v before)", after["averageHandlingSeconds"], before["averageHandlingSeconds"])
	}
	if after["queued"] != 0 || after["inProgress"] != 0 {
		t.Fatalf("open numbers after the merge = %v", after)
	}
}
