package helpdesk_test

import (
	"fmt"
	"net/http"
	"testing"
	"time"
)

const pendingMergeReason = "Aguardando retorno do órgão"

func (c conversation) pendingTarget() (ticketRow, pendingState) {
	c.e.T.Helper()
	c.assign()
	if resp := c.e.markPending(c.ticket.ID, c.anaToken, pendingMergeReason); resp.Status != http.StatusOK {
		c.e.T.Fatalf("mark pending: status %d, body %v", resp.Status, resp.Body)
	}
	return c.ticket, c.e.pendingState(c.ticket.ID)
}

func TestMergeTargetsIncludeThePendingOfTheContactByTheMostRecentDate(t *testing.T) {
	t.Parallel()
	c := newConversation(t)
	e := c.e
	first, _ := c.pendingTarget()
	org := e.Organization(c.supToken, "Prefeitura de Campinas", "")
	module := e.moduleOf(c.sector.ID, "Folha")
	c.registerContact(org, mergePhone)

	closedTicket := e.newTicketOfContact(c.sector.ID, first.ContactID, "MSG-2", mergePhone)
	if resp := e.assign(closedTicket.ID, c.anaToken); resp.Status != http.StatusOK {
		t.Fatalf("assign closed: status %d, body %v", resp.Status, resp.Body)
	}
	if resp := e.closeForm(closedTicket.ID, c.anaToken, map[string]any{
		"subject": "Contracheque", "resolution": "Enviada a segunda via.",
		"moduleIds": []int64{module}, "organizationId": org,
	}); resp.Status != http.StatusOK {
		t.Fatalf("close: status %d, body %v", resp.Status, resp.Body)
	}

	secondFull := e.newTicketOfContact(c.sector.ID, first.ContactID, "MSG-3", mergePhone)
	if resp := e.assign(secondFull.ID, c.anaToken); resp.Status != http.StatusOK {
		t.Fatalf("assign second pending: status %d, body %v", resp.Status, resp.Body)
	}
	if resp := e.markPending(secondFull.ID, c.anaToken, "Aguardando outro setor"); resp.Status != http.StatusOK {
		t.Fatalf("mark second pending: status %d, body %v", resp.Status, resp.Body)
	}
	next := e.newTicketOfContact(c.sector.ID, first.ContactID, "MSG-4", mergePhone)

	other := e.pendingOf(c.sector.ID, "MSG-9", "5511900000001", c.anaToken, "De outro contato")
	rh := *e.userSector("rh@exemplo.com")
	otherSector := e.pendingOf(rh, "MSG-10", "5511900000002", c.rhToken, "De outro setor")

	status, targets := e.mergeTargets(next.ID, c.biaToken)
	if status != http.StatusOK {
		t.Fatalf("merge targets: status %d", status)
	}
	if len(targets) != 3 {
		t.Fatalf("merge targets = %v, want the two pendings and the closed ticket", targets)
	}
	wantOrder := []int64{secondFull.ID, closedTicket.ID, first.ID}
	for i, want := range wantOrder {
		if int64(targets[i]["id"].(float64)) != want {
			t.Fatalf("target %d = %v, want %d", i, targets[i]["id"], want)
		}
	}
	if targets[0]["kind"] != "pending" || targets[0]["sortAt"] == nil || targets[0]["pendingAt"] == nil ||
		targets[0]["closedAt"] != nil || targets[0]["reason"] != "Aguardando outro setor" ||
		targets[0]["pendingByName"] != "ana@exemplo.com" {
		t.Fatalf("newest pending target = %v", targets[0])
	}
	if targets[1]["kind"] != "closed" || targets[1]["sortAt"] == nil || targets[1]["closedAt"] == nil ||
		targets[1]["pendingAt"] != nil || targets[1]["subject"] != "Contracheque" ||
		targets[1]["assigneeName"] != "ana@exemplo.com" {
		t.Fatalf("closed target = %v", targets[1])
	}
	if targets[2]["kind"] != "pending" || targets[2]["reason"] != pendingMergeReason ||
		targets[2]["pendingByName"] != "ana@exemplo.com" {
		t.Fatalf("older pending target = %v", targets[2])
	}
	for _, target := range targets {
		id := int64(target["id"].(float64))
		if id == other.ID || id == otherSector.ID {
			t.Fatalf("pending of another contact or sector in the targets: %v", target)
		}
	}
}

func TestMergeTargetsSortAClosedThatWasPendingByItsClosing(t *testing.T) {
	t.Parallel()
	c := newConversation(t)
	e := c.e
	c.assign()
	c.markPending(pendingMergeReason)
	closed := c.ticket
	e.backdatePending(closed.ID, 2*time.Hour)

	pending := e.newTicketOfContact(c.sector.ID, closed.ContactID, "MSG-2", mergePhone)
	if resp := e.assign(pending.ID, c.biaToken); resp.Status != http.StatusOK {
		t.Fatalf("assign pending: status %d, body %v", resp.Status, resp.Body)
	}
	if resp := e.markPending(pending.ID, c.biaToken, "Aguardando retorno"); resp.Status != http.StatusOK {
		t.Fatalf("mark pending: status %d, body %v", resp.Status, resp.Body)
	}

	if resp := e.resume(closed.ID, c.anaToken); resp.Status != http.StatusOK {
		t.Fatalf("resume closed: status %d, body %v", resp.Status, resp.Body)
	}
	org := e.Organization(c.supToken, "Prefeitura de Campinas", "")
	c.registerContact(org, mergePhone)
	module := e.moduleOf(c.sector.ID, "Folha")
	if resp := e.closeForm(closed.ID, c.anaToken, map[string]any{
		"subject": "Contracheque", "resolution": "Enviada a segunda via.",
		"moduleIds": []int64{module}, "organizationId": org,
	}); resp.Status != http.StatusOK {
		t.Fatalf("close: status %d, body %v", resp.Status, resp.Body)
	}

	next := e.newTicketOfContact(c.sector.ID, closed.ContactID, "MSG-3", mergePhone)
	status, targets := e.mergeTargets(next.ID, c.biaToken)
	if status != http.StatusOK {
		t.Fatalf("merge targets: status %d", status)
	}
	if len(targets) != 2 {
		t.Fatalf("merge targets = %v, want the closed that was pending and the pending", targets)
	}
	if int64(targets[0]["id"].(float64)) != closed.ID || targets[0]["kind"] != "closed" ||
		targets[0]["sortAt"] == nil || targets[0]["closedAt"] == nil ||
		targets[0]["pendingAt"] != nil || targets[0]["reason"] != nil || targets[0]["pendingByName"] != nil {
		t.Fatalf("newest target = %v, want the closed ticket by its closing date", targets[0])
	}
	if int64(targets[1]["id"].(float64)) != pending.ID || targets[1]["kind"] != "pending" ||
		targets[1]["pendingAt"] == nil || targets[1]["reason"] != "Aguardando retorno" ||
		targets[1]["pendingByName"] != "bia@exemplo.com" {
		t.Fatalf("older target = %v, want the pending", targets[1])
	}
	closedSort, _ := time.Parse(time.RFC3339Nano, targets[0]["sortAt"].(string))
	pendingSort, _ := time.Parse(time.RFC3339Nano, targets[1]["sortAt"].(string))
	if !closedSort.After(pendingSort) {
		t.Fatalf("closed sortAt %v is not after the pending sortAt %v", closedSort, pendingSort)
	}
}

func TestMergeNewTicketIntoPendingFromTheQueue(t *testing.T) {
	t.Parallel()
	c := newConversation(t)
	e := c.e
	pending, before := c.pendingTarget()
	ana := e.userID("ana@exemplo.com")
	bia := e.userID("bia@exemplo.com")
	sentBefore := len(e.WhatsApp.SentMessages())

	next := e.newTicketOfContact(c.sector.ID, pending.ContactID, "MSG-2", mergePhone)
	e.receive(c.sector.ID, text("MSG-3", mergePhone+"@s.whatsapp.net", mergePhone, "Só confirmando"))
	if moved := e.messages(next.ID); len(moved) != 2 {
		t.Fatalf("messages of the new ticket = %d, want 2", len(moved))
	}

	resp := e.mergeIntoClosed(next.ID, c.biaToken, "queue", pending.ID)
	if resp.Status != http.StatusOK || int64(resp.Body["id"].(float64)) != pending.ID ||
		resp.Body["protocol"] != pending.Protocol || resp.Body["status"] != "pending" ||
		int64(resp.Body["mergedTicketId"].(float64)) != next.ID ||
		resp.Body["mergedTicketProtocol"] != next.Protocol {
		t.Fatalf("merge from the queue into a pending: status %d, body %v", resp.Status, resp.Body)
	}

	after := e.pendingState(pending.ID)
	if after.Status != "pending" || after.AssigneeID != nil ||
		after.Reason == nil || *after.Reason != pendingMergeReason ||
		after.ByID == nil || *after.ByID != ana ||
		after.At == nil || before.At == nil || !after.At.Equal(*before.At) {
		t.Fatalf("pending after the merge = %+v, before = %+v", after, before)
	}
	if n := e.messageCount(next.ID); n != 0 {
		t.Fatalf("messages left in the merged ticket = %d", n)
	}
	pendingMessages := e.messages(pending.ID)
	if len(pendingMessages) != 3 || *pendingMessages[len(pendingMessages)-1].ExternalMessageID != "MSG-3" {
		t.Fatalf("conversation of the pending = %+v", pendingMessages)
	}
	merged := e.mergedState(next.ID)
	if merged.Status != "closed" || merged.ClosureType == nil || *merged.ClosureType != "merged" ||
		merged.MergedInto == nil || *merged.MergedInto != pending.ID ||
		merged.Subject != nil || merged.Resolution != nil || merged.Modules != 0 ||
		merged.ClosedByID == nil || *merged.ClosedByID != bia ||
		merged.ClosedAt == nil || merged.EndedAt == nil {
		t.Fatalf("new ticket after the merge = %+v", merged)
	}
	if got := e.assignment(next.ID); got.AssigneeID == nil || *got.AssigneeID != bia {
		t.Fatalf("assignee of the merged ticket = %+v", got)
	}

	actions, changes := e.AuditChanges("ticket", next.ID)
	last := changes[len(changes)-1]
	if actions[len(actions)-1] != "ticket_merged" || last["merged_into_ticket_id"]["to"] != float64(pending.ID) ||
		len(last["message_ids"]["to"].([]any)) != 2 || last["closure_type"]["to"] != "merged" ||
		last["closed_by_id"]["to"] != float64(bia) {
		t.Fatalf("audit of the merged ticket = %v %v", actions[len(actions)-1], last)
	}
	actions, changes = e.AuditChanges("ticket", pending.ID)
	last = changes[len(changes)-1]
	if actions[len(actions)-1] != "ticket_received_pending_merge" ||
		last["merged_ticket_id"]["to"] != float64(next.ID) || last["merged_protocol"]["to"] != next.Protocol {
		t.Fatalf("audit of the pending = %v %v", actions[len(actions)-1], last)
	}

	logs := e.DoList(http.MethodGet, fmt.Sprintf("/api/tickets/%d/assignments", pending.ID), c.anaToken)
	var notice map[string]any
	for _, log := range logs {
		if log["action"] == "ticket_received_pending_merge" {
			notice = log
		}
	}
	if notice == nil || notice["mergedProtocol"] != next.Protocol || notice["actor"].(map[string]any)["name"] != "bia@exemplo.com" {
		t.Fatalf("merge notice in the pending = %v", logs)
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
	if !ok || int64(listed["id"].(float64)) != pending.ID || listed["protocol"] != pending.Protocol {
		t.Fatalf("mergedInto in Atendimentos = %v", listRow["mergedInto"])
	}
	detail := e.detailAs(next.ID, c.anaToken)
	mergedInto, ok := detail["mergedInto"].(map[string]any)
	if !ok || int64(mergedInto["id"].(float64)) != pending.ID || mergedInto["protocol"] != pending.Protocol {
		t.Fatalf("mergedInto of the new ticket = %v", detail["mergedInto"])
	}

	if got := len(e.WhatsApp.SentMessages()); got != sentBefore {
		t.Fatalf("messages sent to the customer = %d, want %d", got, sentBefore)
	}
	if e.legacyLaunchCount(pending.ID) != 0 || e.legacyLaunchCount(next.ID) != 0 {
		t.Fatalf("a launch appeared in the merge")
	}
}

func TestMergeNewTicketIntoPendingAfterAssuming(t *testing.T) {
	t.Parallel()
	c := newConversation(t)
	e := c.e
	pending, before := c.pendingTarget()
	ana := e.userID("ana@exemplo.com")

	next := e.newTicketOfContact(c.sector.ID, pending.ContactID, "MSG-2", mergePhone)
	if resp := e.assign(next.ID, c.anaToken); resp.Status != http.StatusOK {
		t.Fatalf("assign: status %d, body %v", resp.Status, resp.Body)
	}
	if resp := e.sendText(next.ID, c.anaToken, requestA, "Vou verificar"); resp.Status != http.StatusOK {
		t.Fatalf("send: status %d, body %v", resp.Status, resp.Body)
	}
	png := append([]byte("\x89PNG\r\n\x1a\n"), make([]byte, 32)...)
	if resp := e.sendFile(next.ID, c.anaToken, requestB, "print.png", "image/png", png, "Segue o print"); resp.Status != http.StatusOK {
		t.Fatalf("send file: status %d, body %v", resp.Status, resp.Body)
	}
	e.receive(c.sector.ID, text("MSG-3", mergePhone+"@s.whatsapp.net", mergePhone, "Outra mensagem"))
	e.edit(c.sector.ID, "EV-EDIT-1", "MSG-2", "Voltei, o problema continua (editado)", time.Now())
	e.react(c.sector.ID, "MSG-2", "👍", time.Now())
	agentMessage := e.outbound(next.ID)[0]
	if resp := e.editMessage(agentMessage.ID, c.anaToken, "1b2c3d4e-1d0a-4f5b-9c1e-0a1b2c3d4e5f", "Vou verificar (revisto)"); resp.Status != http.StatusOK {
		t.Fatalf("edit before merge: status %d, body %v", resp.Status, resp.Body)
	}
	beforeMessages := e.messages(next.ID)
	if len(beforeMessages) != 4 {
		t.Fatalf("messages of the new ticket = %d, want 4", len(beforeMessages))
	}

	for name, token := range map[string]string{
		"another agent": c.biaToken, "supervisor": c.supToken, "admin": c.adminToken,
	} {
		resp := e.mergeIntoClosed(next.ID, token, "assigned", pending.ID)
		if resp.Status != http.StatusForbidden {
			t.Fatalf("%s merging: status %d, body %v", name, resp.Status, resp.Body)
		}
	}
	if resp := e.mergeIntoClosed(next.ID, c.anaToken, "queue", pending.ID); resp.Status != http.StatusConflict ||
		resp.Body["error"] != "Este chamado não está mais na fila. Atualize a lista e tente novamente." {
		t.Fatalf("assigned ticket merged from the queue: status %d, body %v", resp.Status, resp.Body)
	}
	withResolution := e.Do(http.MethodPost, fmt.Sprintf("/api/tickets/%d/merge-into-closed", next.ID), c.anaToken,
		map[string]any{"targetTicketId": pending.ID, "via": "assigned", "resolution": "Outra resolução"})
	if withResolution.Status != http.StatusUnprocessableEntity ||
		withResolution.Body["error"] != "Este chamado pendente não tem resolução para editar." {
		t.Fatalf("merge into a pending with resolution: status %d, body %v", withResolution.Status, withResolution.Body)
	}
	if got := e.pendingState(pending.ID); got.Status != "pending" || got.Reason == nil || *got.Reason != pendingMergeReason {
		t.Fatalf("pending changed in a refusal = %+v", got)
	}
	if got := e.mergedState(next.ID); got.MergedInto != nil {
		t.Fatalf("new ticket changed in a refusal = %+v", got)
	}

	resp := e.mergeIntoClosed(next.ID, c.anaToken, "assigned", pending.ID)
	if resp.Status != http.StatusOK || int64(resp.Body["id"].(float64)) != pending.ID ||
		resp.Body["status"] != "pending" {
		t.Fatalf("merge from the attendance into a pending: status %d, body %v", resp.Status, resp.Body)
	}

	after := e.pendingState(pending.ID)
	if after.Status != "pending" || after.AssigneeID != nil ||
		after.Reason == nil || *after.Reason != pendingMergeReason ||
		after.ByID == nil || *after.ByID != ana ||
		after.At == nil || before.At == nil || !after.At.Equal(*before.At) {
		t.Fatalf("pending after the merge = %+v, before = %+v", after, before)
	}
	if n := e.messageCount(next.ID); n != 0 {
		t.Fatalf("messages left in the merged ticket = %d", n)
	}
	moved := e.messages(pending.ID)
	if len(moved) != 5 {
		t.Fatalf("messages of the pending = %d, want its own and the four moved", len(moved))
	}
	byExternal := make(map[string]messageRow, len(moved))
	for _, m := range moved {
		byExternal[*m.ExternalMessageID] = m
	}
	for _, old := range beforeMessages {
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
	if actionTicket != pending.ID {
		t.Fatalf("message action of ticket %d, want %d", actionTicket, pending.ID)
	}
	merged := e.mergedState(next.ID)
	if merged.Status != "closed" || merged.ClosureType == nil || *merged.ClosureType != "merged" ||
		merged.MergedInto == nil || *merged.MergedInto != pending.ID {
		t.Fatalf("new ticket after the merge = %+v", merged)
	}
}

func TestMergeIntoPendingTargetRefusedWhenPendingIsNoLongerPending(t *testing.T) {
	t.Parallel()

	t.Run("no longer pending with the window open", func(t *testing.T) {
		t.Parallel()
		c := newConversation(t)
		e := c.e
		pending, _ := c.pendingTarget()
		next := e.newTicketOfContact(c.sector.ID, pending.ContactID, "MSG-2", mergePhone)
		if status, targets := e.mergeTargets(next.ID, c.biaToken); status != http.StatusOK || len(targets) != 1 {
			t.Fatalf("merge targets = %d %v", status, targets)
		}
		if _, err := e.Pool.Exec(t.Context(),
			`update tickets set status = 'closed', closure_type = 'cancelled', closed_at = now(),
			    ended_at = now(), closed_by_id = $2, assignee_id = $2 where id = $1`,
			pending.ID, e.userID("bia@exemplo.com")); err != nil {
			t.Fatal(err)
		}
		resp := e.Do(http.MethodPost, fmt.Sprintf("/api/tickets/%d/merge-into-closed", next.ID), c.biaToken,
			map[string]any{"targetTicketId": pending.ID, "via": "queue", "targetKind": "pending"})
		if resp.Status != http.StatusConflict ||
			resp.Body["error"] != "Este atendimento não pode mais receber a mesclagem. Atualize a lista e escolha outro." {
			t.Fatalf("merge into a ticket that left pending: status %d, body %v", resp.Status, resp.Body)
		}
		if got := e.mergedState(next.ID); got.MergedInto != nil || got.Status != "queued" {
			t.Fatalf("new ticket changed in the refusal = %+v", got)
		}
		if n := len(e.messages(next.ID)); n != 1 {
			t.Fatalf("messages of the new ticket = %d, want 1", n)
		}
	})

	t.Run("closed by a merge with the window open", func(t *testing.T) {
		t.Parallel()
		c := newConversation(t)
		e := c.e
		pending, _ := c.pendingTarget()
		org := e.Organization(c.supToken, "Prefeitura de Campinas", "")
		module := e.moduleOf(c.sector.ID, "Folha")
		c.registerContact(org, mergePhone)
		closedTicket := e.newTicketOfContact(c.sector.ID, pending.ContactID, "MSG-2", mergePhone)
		if resp := e.assign(closedTicket.ID, c.anaToken); resp.Status != http.StatusOK {
			t.Fatalf("assign: status %d, body %v", resp.Status, resp.Body)
		}
		e.closeTargetTicket(closedTicket.ID, pending.ContactID, c.anaToken, c.sector.ID, org, module, "Contracheque", mergePhone)
		next := e.newTicketOfContact(c.sector.ID, pending.ContactID, "MSG-3", mergePhone)
		if status, targets := e.mergeTargets(next.ID, c.biaToken); status != http.StatusOK || len(targets) != 2 {
			t.Fatalf("merge targets = %d %v", status, targets)
		}
		if resp := e.mergeIntoPending(closedTicket.ID, c.anaToken, pending.ID); resp.Status != http.StatusOK {
			t.Fatalf("merge closed into the pending: status %d, body %v", resp.Status, resp.Body)
		}
		resp := e.Do(http.MethodPost, fmt.Sprintf("/api/tickets/%d/merge-into-closed", next.ID), c.biaToken,
			map[string]any{"targetTicketId": pending.ID, "via": "queue", "targetKind": "pending"})
		if resp.Status != http.StatusConflict ||
			resp.Body["error"] != "Este atendimento não pode mais receber a mesclagem. Atualize a lista e escolha outro." {
			t.Fatalf("merge into a closed pending: status %d, body %v", resp.Status, resp.Body)
		}
		if got := e.mergedState(next.ID); got.MergedInto != nil || got.Status != "queued" {
			t.Fatalf("new ticket changed in the refusal = %+v", got)
		}
		if n := len(e.messages(next.ID)); n != 1 {
			t.Fatalf("messages of the new ticket = %d, want 1", n)
		}
	})
}

func TestDashboardAfterMergingIntoAPendingTicket(t *testing.T) {
	t.Parallel()
	d := newDashboard(t)
	query := filtered("sectorId", d.contab.ID)
	contact, phone := d.contact(d.orgA)
	d.e.receive(d.contab.ID, text("IN-P", phone+"@s.whatsapp.net", phone, "Primeira mensagem"))
	pending := d.e.queuedTicketOf(d.contab.ID, contact)
	if resp := d.e.assign(pending.ID, d.anaToken); resp.Status != http.StatusOK {
		t.Fatalf("assign: status %d, body %v", resp.Status, resp.Body)
	}
	if resp := d.e.markPending(pending.ID, d.anaToken, pendingMergeReason); resp.Status != http.StatusOK {
		t.Fatalf("mark pending: status %d, body %v", resp.Status, resp.Body)
	}

	pendingArrived := dashboardNoon.Add(-2 * time.Hour)
	d.setTimes(pending.ID, ticketTimes{arrived: &pendingArrived})

	d.e.receive(d.contab.ID, text("IN-N", phone+"@s.whatsapp.net", phone, "Só confirmando"))
	next := d.e.queuedTicketOf(d.contab.ID, contact)
	arrived := dashboardNoon.Add(-30 * time.Minute)
	d.setTimes(next.ID, ticketTimes{arrived: &arrived})

	if resp := d.e.mergeIntoClosed(next.ID, d.biaToken, "queue", pending.ID); resp.Status != http.StatusOK {
		t.Fatalf("merge: status %d, body %v", resp.Status, resp.Body)
	}

	after := d.numbers(d.supToken, query)
	if after["resolved"] != 0 || after["cancelled"] != 0 || after["transferred"] != 0 ||
		after["averageHandlingSeconds"] != nil {
		t.Fatalf("numbers after the merge into a pending = %v, want no closed numbers", after)
	}
	if after["received"] != 2 {
		t.Fatalf("received = %v, want the pending and the merged ticket", after["received"])
	}
	if after["queued"] != 0 || after["inProgress"] != 0 {
		t.Fatalf("open numbers after the merge = %v", after)
	}
}
