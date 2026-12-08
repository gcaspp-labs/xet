package helpdesk_test

import (
	"fmt"
	"net/http"
	"strings"
	"testing"
	"time"

	"github.com/gcaspp-labs/xet/backend/internal/db"
	"github.com/gcaspp-labs/xet/backend/internal/features/helpdesk"
)

// mergeIntoClosedWithResolution merges the new ticket into the closed one
// editing the resolution of the destination, as the window does (#685, spec
// #681).
func (e *testEnv) mergeIntoClosedWithResolution(ticketID int64, token, via string, targetID int64, resolution string) response {
	e.T.Helper()
	return e.Do(http.MethodPost, fmt.Sprintf("/api/tickets/%d/merge-into-closed", ticketID), token,
		map[string]any{"targetTicketId": targetID, "via": via, "resolution": resolution})
}

// editedMergeEnv closes the conversation's ticket as the eligible destination,
// with the resolution of the closing, and opens the new ticket from the same
// contact, without merging yet.
func editedMergeEnv(t *testing.T) (conversation, int64, int64) {
	t.Helper()
	c := newConversation(t)
	e := c.e
	c.assign()
	org := e.Organization(c.supToken, "Prefeitura de Campinas", "")
	module := e.moduleOf(c.sector.ID, "Folha")
	e.closeTargetTicket(c.ticket.ID, c.ticket.ContactID, c.anaToken, c.sector.ID, org, module, "Contracheque", mergePhone)
	next := e.newTicketOfContact(c.sector.ID, c.ticket.ContactID, "MSG-2", mergePhone)
	return c, c.ticket.ID, next.ID
}

// TestMergeIntoClosedEditsTheTargetResolutionWithAudit covers the edit of the
// destination's resolution in the merge (#685, spec #681): the text is trimmed,
// saved with the merge, audited as a correction with the reason of the merge and
// shown in the history, and nothing else of the closing changes. Whoever may
// merge edits even without having closed the destination; whoever may not merge
// gets 403.
func TestMergeIntoClosedEditsTheTargetResolutionWithAudit(t *testing.T) {
	t.Parallel()
	c, targetID, nextID := editedMergeEnv(t)
	e := c.e
	before := e.closedByMerge(targetID)
	ana := e.userID("ana@exemplo.com")
	bia := e.userID("bia@exemplo.com")

	// Quem não pode mesclar não edita: o setor de fora recebe 403.
	if resp := e.mergeIntoClosedWithResolution(nextID, c.rhToken, "queue", targetID, "Outra resolução."); resp.Status != http.StatusForbidden {
		t.Fatalf("another sector editing through the merge: status %d, body %v", resp.Status, resp.Body)
	}
	if got := e.closedByMerge(targetID); got.Resolution == nil || *got.Resolution != "Enviada a segunda via." {
		t.Fatalf("resolution after the refusal = %v", got.Resolution)
	}

	const edited = "Enviada a segunda via e confirmada com o contato."
	// A fila mescla sem ter encerrado o destino, e o texto vem com espaços
	// sobrando.
	resp := e.mergeIntoClosedWithResolution(nextID, c.biaToken, "queue", targetID, "  "+edited+"  ")
	if resp.Status != http.StatusOK {
		t.Fatalf("merge with the resolution edited: status %d, body %v", resp.Status, resp.Body)
	}
	after := e.closedByMerge(targetID)
	if after.Resolution == nil || *after.Resolution != edited {
		t.Fatalf("resolution of the target = %v, want %q", after.Resolution, edited)
	}
	// Só a resolução muda: assunto, órgão, módulos, responsável, quem encerrou e
	// o horário de encerramento ficam como estavam.
	if after.Subject == nil || *after.Subject != "Contracheque" ||
		after.OrganizationID == nil || *after.OrganizationID != *before.OrganizationID ||
		after.AssigneeID == nil || before.AssigneeID == nil || *after.AssigneeID != *before.AssigneeID ||
		after.ClosedByID == nil || *after.ClosedByID != ana ||
		after.ClosedAt == nil || before.ClosedAt == nil || !after.ClosedAt.Equal(*before.ClosedAt) ||
		after.Modules != before.Modules {
		t.Fatalf("target after the edited merge = %+v, before = %+v", after, before)
	}

	// A auditoria é a da correção, com quem alterou, o motivo da mesclagem e só a
	// resolução alterada.
	var actor int64
	var reason string
	if err := e.Pool.QueryRow(t.Context(),
		"select actor_id, reason from audit_logs where ticket_id = $1 and action = 'ticket_corrected'",
		targetID).Scan(&actor, &reason); err != nil {
		t.Fatal(err)
	}
	wantReason := "Mesclagem do chamado «" + nextProtocol(e, nextID) + "»"
	if actor != bia || reason != wantReason {
		t.Fatalf("audit actor %d, reason %q, want %q", actor, reason, wantReason)
	}
	actions, changes := e.AuditChanges("ticket", targetID)
	corrected := len(actions) - 2
	if actions[corrected] != "ticket_corrected" || len(changes[corrected]) != 1 ||
		changes[corrected]["resolution"]["from"] != "Enviada a segunda via." ||
		changes[corrected]["resolution"]["to"] != edited {
		t.Fatalf("audit of the edited resolution = %v %v", actions[corrected], changes[corrected])
	}
	if actions[len(actions)-1] != "ticket_received_closed_merge" {
		t.Fatalf("last audit of the target = %v", actions[len(actions)-1])
	}

	// O histórico de correções do destino mostra a alteração.
	history := e.DoList(http.MethodGet, fmt.Sprintf("/api/tickets/%d/corrections", targetID), c.biaToken)
	if len(history) != 1 || history[0]["reason"] != wantReason ||
		history[0]["actor"].(map[string]any)["name"] != "bia@exemplo.com" || history[0]["createdAt"] == nil {
		t.Fatalf("history of the target = %v", history)
	}
	fields := map[string]map[string]any{}
	for _, ch := range history[0]["changes"].([]any) {
		m := ch.(map[string]any)
		fields[m["field"].(string)] = m
	}
	if len(fields) != 1 || fields["resolution"]["from"] != "Enviada a segunda via." ||
		fields["resolution"]["to"] != edited {
		t.Fatalf("history changes = %v", fields)
	}

	// O chamado novo continua mesclado no destino, e nenhum lançamento nasceu.
	if got := e.mergedState(nextID); got.MergedInto == nil || *got.MergedInto != targetID {
		t.Fatalf("new ticket after the edited merge = %+v", got)
	}
	if e.legacyLaunchCount(targetID) != 0 || e.legacyLaunchCount(nextID) != 0 {
		t.Fatalf("a launch appeared in the edited merge")
	}
}

// nextProtocol reads the protocol of the merged ticket.
func nextProtocol(e *testEnv, ticketID int64) string {
	e.T.Helper()
	row, err := e.Q.GetTicket(e.T.Context(), ticketID)
	if err != nil {
		e.T.Fatal(err)
	}
	return row.Protocol
}

// TestMergeIntoClosedWithoutEditingKeepsTheResolution covers the merge without
// editing (#685, spec #681): a resolution left out or equal to the current one
// changes nothing and records no correction.
func TestMergeIntoClosedWithoutEditingKeepsTheResolution(t *testing.T) {
	t.Parallel()
	for name, resolution := range map[string]*string{
		"absent": nil,
		"equal":  ptr("Enviada a segunda via."),
	} {
		t.Run(name, func(t *testing.T) {
			t.Parallel()
			c, targetID, nextID := editedMergeEnv(t)
			e := c.e

			var resp response
			if resolution == nil {
				resp = e.mergeIntoClosed(nextID, c.biaToken, "queue", targetID)
			} else {
				resp = e.mergeIntoClosedWithResolution(nextID, c.biaToken, "queue", targetID, *resolution)
			}
			if resp.Status != http.StatusOK {
				t.Fatalf("merge: status %d, body %v", resp.Status, resp.Body)
			}

			if got := e.closedByMerge(targetID); got.Resolution == nil || *got.Resolution != "Enviada a segunda via." {
				t.Fatalf("resolution after the merge = %v", got.Resolution)
			}
			actions, _ := e.AuditChanges("ticket", targetID)
			for _, action := range actions {
				if action == "ticket_corrected" {
					t.Fatalf("audit of the target = %v, want no correction", actions)
				}
			}
			if history := e.DoList(http.MethodGet, fmt.Sprintf("/api/tickets/%d/corrections", targetID), c.biaToken); len(history) != 0 {
				t.Fatalf("history of the target = %v, want none", history)
			}
		})
	}
}

// TestMergeIntoClosedRefusesAnEmptyResolutionAndNothingChanges covers the
// invalid resolution of the edit (#685, spec #681): empty or only spaces
// answers 422, and neither the merge nor the resolution changes.
func TestMergeIntoClosedRefusesAnEmptyResolutionAndNothingChanges(t *testing.T) {
	t.Parallel()
	for name, resolution := range map[string]string{"empty": "", "spaces": "   "} {
		t.Run(name, func(t *testing.T) {
			t.Parallel()
			c, targetID, nextID := editedMergeEnv(t)
			e := c.e

			resp := e.mergeIntoClosedWithResolution(nextID, c.biaToken, "queue", targetID, resolution)
			if resp.Status != http.StatusUnprocessableEntity || resp.Body["error"] != "Preencha a resolução." {
				t.Fatalf("merge with an invalid resolution: status %d, body %v", resp.Status, resp.Body)
			}
			assertMergeRefusalLeftEverything(t, e, nextID, targetID)
			if got := e.closedByMerge(targetID); got.Resolution == nil || *got.Resolution != "Enviada a segunda via." {
				t.Fatalf("resolution after the refusal = %v", got.Resolution)
			}
			actions, _ := e.AuditChanges("ticket", targetID)
			for _, action := range actions {
				if action == "ticket_corrected" {
					t.Fatalf("audit of the target = %v, want no correction", actions)
				}
			}
		})
	}
}

// TestMergeIntoClosedResolutionLengthLimit covers the limit of the resolution
// edited in a merge (#685, spec #681): the same 10.000 characters of the field,
// counted in characters, so a request that bypasses the form is refused with
// 422 and nothing changes.
func TestMergeIntoClosedResolutionLengthLimit(t *testing.T) {
	t.Parallel()

	t.Run("on the limit is accepted", func(t *testing.T) {
		t.Parallel()
		c, targetID, nextID := editedMergeEnv(t)
		e := c.e
		atLimit := strings.Repeat("é", 10000)

		if resp := e.mergeIntoClosedWithResolution(nextID, c.biaToken, "queue", targetID, atLimit); resp.Status != http.StatusOK {
			t.Fatalf("merge with a resolution on the limit: status %d, body %v", resp.Status, resp.Body)
		}
		if got := e.closedByMerge(targetID); got.Resolution == nil || *got.Resolution != atLimit {
			t.Fatalf("resolution of the target is not the one on the limit")
		}
	})

	t.Run("over the limit is refused and nothing changes", func(t *testing.T) {
		t.Parallel()
		c, targetID, nextID := editedMergeEnv(t)
		e := c.e
		over := strings.Repeat("é", 10001)

		resp := e.mergeIntoClosedWithResolution(nextID, c.biaToken, "queue", targetID, over)
		if resp.Status != http.StatusUnprocessableEntity ||
			resp.Body["error"] != "A resolução pode ter no máximo 10.000 caracteres." {
			t.Fatalf("merge with a resolution over the limit: status %d, body %v", resp.Status, resp.Body)
		}
		assertMergeRefusalLeftEverything(t, e, nextID, targetID)
		if got := e.closedByMerge(targetID); got.Resolution == nil || *got.Resolution != "Enviada a segunda via." {
			t.Fatalf("resolution after the refusal = %v", got.Resolution)
		}
		actions, _ := e.AuditChanges("ticket", targetID)
		for _, action := range actions {
			if action == "ticket_corrected" {
				t.Fatalf("audit of the target = %v, want no correction", actions)
			}
		}
	})
}

// TestMergeIntoClosedEditAndTheLegacyLaunch covers the launch of the
// destination after an edited merge (#685, spec #681): a pending or failed one
// goes out with the new text next time, a launched one is neither updated nor
// resent, and a destination without a launch stays without one.
func TestMergeIntoClosedEditAndTheLegacyLaunch(t *testing.T) {
	t.Parallel()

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
	const edited = "Enviada a segunda via depois da mesclagem."

	mergeEdited := func(t *testing.T, c conversation, target, next int64) {
		t.Helper()
		if resp := c.e.mergeIntoClosedWithResolution(next, c.biaToken, "queue", target, edited); resp.Status != http.StatusOK {
			t.Fatalf("merge with the resolution edited: status %d, body %v", resp.Status, resp.Body)
		}
	}

	prepared := func(t *testing.T, e *testEnv, target int64) {
		t.Helper()
		data, err := helpdesk.PreviewLegacyLaunch(t.Context(), e.Q, target)
		if err != nil {
			t.Fatalf("preview the next launch: %v", err)
		}
		if data.Solution != edited {
			t.Fatalf("solution of the next launch = %q, want %q", data.Solution, edited)
		}
	}

	t.Run("a launch waiting goes out with the new text", func(t *testing.T) {
		t.Parallel()
		c, target, next := targetWithLaunch(t)
		e := c.e
		before, ok := e.legacyLaunch(target)
		if !ok || before.Status != db.LegacyLaunchStatusPending {
			t.Fatalf("launch before the merge = %+v", before)
		}
		mergeEdited(t, c, target, next)
		after, ok := e.legacyLaunch(target)
		if !ok || after.Status != db.LegacyLaunchStatusPending || after.Attempts != before.Attempts || after.ClaimedAt != nil {
			t.Fatalf("launch after the merge = %+v, want the same pending one", after)
		}
		prepared(t, e, target)
	})

	t.Run("a failed launch stays failed and goes out with the new text", func(t *testing.T) {
		t.Parallel()
		c, target, next := targetWithLaunch(t)
		e := c.e
		if _, err := e.Pool.Exec(t.Context(), `
			update legacy_launches set status = 'failed', error_kind = 'login_refused',
			       error_reason = 'Senha expirada.', attempts = 2
			where ticket_id = $1`, target); err != nil {
			t.Fatal(err)
		}
		mergeEdited(t, c, target, next)
		after, ok := e.legacyLaunch(target)
		if !ok || after.Status != db.LegacyLaunchStatusFailed || after.Attempts != 2 ||
			after.ErrorReason == nil || *after.ErrorReason != "Senha expirada." {
			t.Fatalf("launch after the merge = %+v, want the same failed one", after)
		}
		prepared(t, e, target)
	})

	t.Run("a launched one is not updated nor resent", func(t *testing.T) {
		t.Parallel()
		c, target, next := targetWithLaunch(t)
		e := c.e
		launchedAt := time.Date(2026, 12, 1, 9, 0, 0, 0, time.UTC)
		if _, err := e.Pool.Exec(t.Context(), `
			update legacy_launches set status = 'launched', legacy_number = '9001',
			       launched_at = $2, attempts = 3
			where ticket_id = $1`, target, launchedAt); err != nil {
			t.Fatal(err)
		}
		mergeEdited(t, c, target, next)
		after, ok := e.legacyLaunch(target)
		if !ok || after.Status != db.LegacyLaunchStatusLaunched || after.LegacyNumber == nil || *after.LegacyNumber != "9001" ||
			after.Attempts != 3 || after.LaunchedAt == nil || !after.LaunchedAt.Equal(launchedAt) {
			t.Fatalf("launch of the launched target = %+v", after)
		}
		if n := e.legacyLaunchCount(target); n != 1 {
			t.Fatalf("launches of the target = %d, want the launched one only", n)
		}
	})

	t.Run("a target without a launch stays without one", func(t *testing.T) {
		t.Parallel()
		c, target, next := targetWithLaunch(t)
		e := c.e
		if _, err := e.Pool.Exec(t.Context(), "delete from legacy_launches where ticket_id = $1", target); err != nil {
			t.Fatal(err)
		}
		mergeEdited(t, c, target, next)
		if n := e.legacyLaunchCount(target); n != 0 {
			t.Fatalf("launches of the target = %d, want none", n)
		}
		if n := e.legacyLaunchCount(next); n != 0 {
			t.Fatalf("launches of the merged ticket = %d, want none", n)
		}
	})
}
