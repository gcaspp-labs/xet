package helpdesk_test

import (
	"errors"
	"fmt"
	"net/http"
	"strings"
	"testing"
	"time"

	"github.com/jackc/pgx/v5"

	"github.com/gcaspp-labs/xet/backend/internal/db"
	"github.com/gcaspp-labs/xet/backend/internal/features/helpdesk"
	"github.com/gcaspp-labs/xet/backend/internal/features/helpdesk/messaging"
)

// legacyLaunchSetup is a ticket closed with the closing form, the organization
// of the contact and the modules of the sector.
type legacyLaunchSetup struct {
	closing
}

func newLegacyLaunchSetup(t *testing.T) legacyLaunchSetup {
	t.Helper()
	c := legacyLaunchSetup{closing: newClosing(t)}
	c.register()
	if resp := c.e.closeForm(c.ticket.ID, c.anaToken, c.form(c.org)); resp.Status != http.StatusOK {
		c.e.T.Fatalf("close: status %d, body %v", resp.Status, resp.Body)
	}
	return c
}

func (e *testEnv) legacyLaunch(ticketID int64) (db.LegacyLaunch, bool) {
	e.T.Helper()
	launch, err := e.Q.GetLegacyLaunch(e.T.Context(), ticketID)
	if errors.Is(err, pgx.ErrNoRows) {
		return db.LegacyLaunch{}, false
	}
	if err != nil {
		e.T.Fatal(err)
	}
	return launch, true
}

func (e *testEnv) legacyLaunchCount(ticketID int64) int {
	e.T.Helper()
	var total int
	if err := e.Pool.QueryRow(e.T.Context(), "select count(*) from legacy_launches where ticket_id = $1", ticketID).Scan(&total); err != nil {
		e.T.Fatal(err)
	}
	return total
}

func (e *testEnv) setLegacyOrganization(orgID int64, code string) {
	e.T.Helper()
	if _, err := e.Pool.Exec(e.T.Context(), "update organizations set legacy_code = $1 where id = $2", code, orgID); err != nil {
		e.T.Fatal(err)
	}
}

func (e *testEnv) clearLegacyOrganization(orgID int64) {
	e.T.Helper()
	if _, err := e.Pool.Exec(e.T.Context(), "update organizations set legacy_code = null where id = $1", orgID); err != nil {
		e.T.Fatal(err)
	}
}

func (e *testEnv) setLegacySector(sectorID int64, sector string) {
	e.T.Helper()
	if _, err := e.Pool.Exec(e.T.Context(), "update sectors set legacy_sector = $1 where id = $2", sector, sectorID); err != nil {
		e.T.Fatal(err)
	}
}

func (e *testEnv) clearLegacySector(sectorID int64) {
	e.T.Helper()
	if _, err := e.Pool.Exec(e.T.Context(), "update sectors set legacy_sector = null where id = $1", sectorID); err != nil {
		e.T.Fatal(err)
	}
}

func (e *testEnv) setLegacyUser(userID int64, user string) {
	e.T.Helper()
	if _, err := e.Pool.Exec(e.T.Context(), "update users set legacy_user = $1 where id = $2", user, userID); err != nil {
		e.T.Fatal(err)
	}
}

func (e *testEnv) clearLegacyUser(userID int64) {
	e.T.Helper()
	if _, err := e.Pool.Exec(e.T.Context(), "update users set legacy_user = null where id = $1", userID); err != nil {
		e.T.Fatal(err)
	}
}

func (e *testEnv) setModuleLegacy(moduleID, sectorID int64, system, sector *string) {
	e.T.Helper()
	if _, err := e.Q.SetModuleLegacySystem(e.T.Context(), db.SetModuleLegacySystemParams{
		LegacySystem: system, ID: moduleID, SectorID: sectorID,
	}); err != nil {
		e.T.Fatal(err)
	}
	if _, err := e.Q.SetModuleLegacySector(e.T.Context(), db.SetModuleLegacySectorParams{
		LegacySector: sector, ID: moduleID, SectorID: sectorID,
	}); err != nil {
		e.T.Fatal(err)
	}
}

// configureLegacyMappings sets every mapping the launch needs: the organization
// code, the sector, Ana (who closes) and the systems of the ticket modules.
func (c legacyLaunchSetup) configureLegacyMappings() {
	c.e.T.Helper()
	c.e.setLegacyOrganization(c.org, "CLI-1")
	c.e.setLegacySector(c.sector.ID, "SOCIAL")
	c.e.setLegacyUser(c.ana.ID, "ANA")
	for _, moduleID := range c.modules {
		system := fmt.Sprintf("SIS-%d", moduleID)
		c.e.setModuleLegacy(moduleID, c.sector.ID, &system, nil)
	}
}

func (e *testEnv) claimLegacyLaunch() db.ClaimLegacyLaunchRow {
	e.T.Helper()
	claim, err := e.Q.ClaimLegacyLaunch(e.T.Context(), time.Hour)
	if err != nil {
		e.T.Fatalf("claim legacy launch: %v", err)
	}
	return claim
}

func (e *testEnv) assertMappingMissing(t *testing.T, launch db.LegacyLaunch, reason string) {
	t.Helper()
	if launch.Status != db.LegacyLaunchStatusFailed {
		t.Fatalf("status = %s, want failed", launch.Status)
	}
	if !launch.ErrorKind.Valid || launch.ErrorKind.LegacyLaunchError != db.LegacyLaunchErrorMappingMissing {
		t.Fatalf("error kind = %v, want mapping_missing", launch.ErrorKind)
	}
	if launch.ErrorReason == nil || *launch.ErrorReason != reason {
		t.Fatalf("reason = %v, want %q", launch.ErrorReason, reason)
	}
	if launch.NextAttemptAt != nil {
		t.Fatalf("next attempt = %v, want none", launch.NextAttemptAt)
	}
	if launch.ClaimedAt != nil || launch.ClaimID.Valid {
		t.Fatalf("claim was not released: %v/%v", launch.ClaimedAt, launch.ClaimID)
	}
	var failures int
	if err := e.Pool.QueryRow(t.Context(), "select consecutive_failures from legacy_launch_settings where id = 1").Scan(&failures); err != nil {
		t.Fatal(err)
	}
	if failures != 0 {
		t.Fatalf("consecutive failures = %d, want 0", failures)
	}
}

// TestLegacyLaunchEnqueueLaunchableTickets proves the launchable tickets enter
// the queue — the closed with the form, the phone registration and the ticket
// that received a merge — and that enqueueing twice does not duplicate.
func TestLegacyLaunchEnqueueLaunchableTickets(t *testing.T) {
	t.Parallel()

	t.Run("closed as resolved", func(t *testing.T) {
		t.Parallel()
		c := newLegacyLaunchSetup(t)
		if err := helpdesk.EnqueueLegacyLaunch(t.Context(), c.e.Q, c.ticket.ID); err != nil {
			t.Fatal(err)
		}
		// Enfileirar de novo não duplica nem muda a situação.
		if err := helpdesk.EnqueueLegacyLaunch(t.Context(), c.e.Q, c.ticket.ID); err != nil {
			t.Fatal(err)
		}
		if n := c.e.legacyLaunchCount(c.ticket.ID); n != 1 {
			t.Fatalf("launches = %d, want 1", n)
		}
		launch, ok := c.e.legacyLaunch(c.ticket.ID)
		if !ok || launch.Status != db.LegacyLaunchStatusPending {
			t.Fatalf("launch = %+v, want pending", launch)
		}
	})

	t.Run("phone registration", func(t *testing.T) {
		t.Parallel()
		p := newPhone(t)
		resp := p.e.registerPhone(p.sector.ID, p.anaToken, p.phoneForm(p.carla, requestA))
		if resp.Status != http.StatusCreated {
			t.Fatalf("phone registration: status %d, body %v", resp.Status, resp.Body)
		}
		ticketID := id(resp.Body)
		if err := helpdesk.EnqueueLegacyLaunch(t.Context(), p.e.Q, ticketID); err != nil {
			t.Fatal(err)
		}
		if n := p.e.legacyLaunchCount(ticketID); n != 1 {
			t.Fatalf("launches = %d, want 1", n)
		}
	})

	t.Run("ticket that received the merge", func(t *testing.T) {
		t.Parallel()
		c := newConversation(t)
		e := c.e
		a, b, _, _ := c.pendingAndClosed()
		if resp := e.mergeIntoPending(b.ID, c.anaToken, a.ID); resp.Status != http.StatusOK {
			t.Fatalf("merge: status %d, body %v", resp.Status, resp.Body)
		}
		if err := helpdesk.EnqueueLegacyLaunch(t.Context(), e.Q, a.ID); err != nil {
			t.Fatal(err)
		}
		launch, ok := e.legacyLaunch(a.ID)
		if !ok || launch.Status != db.LegacyLaunchStatusPending {
			t.Fatalf("launch of the receiver = %+v, want pending", launch)
		}
	})
}

// TestLegacyLaunchEnqueueSkipsCancelledTransferredAndMerged proves the tickets
// that are not a finished service stay out of the queue.
func TestLegacyLaunchEnqueueSkipsCancelledTransferredAndMerged(t *testing.T) {
	t.Parallel()

	t.Run("cancelled", func(t *testing.T) {
		t.Parallel()
		c := newConversation(t)
		if resp := c.e.cancel(c.ticket.ID, c.biaToken, "Golpe."); resp.Status != http.StatusOK {
			t.Fatalf("cancel: status %d, body %v", resp.Status, resp.Body)
		}
		if err := helpdesk.EnqueueLegacyLaunch(t.Context(), c.e.Q, c.ticket.ID); err != nil {
			t.Fatal(err)
		}
		if n := c.e.legacyLaunchCount(c.ticket.ID); n != 0 {
			t.Fatalf("launches = %d, want none", n)
		}
	})

	t.Run("transferred", func(t *testing.T) {
		t.Parallel()
		c := newSectorTransfer(t)
		e := c.e
		e.connectSector(c.rh)
		resp := e.sectorTransfer(c.ticket.ID, c.anaToken, map[string]any{"sectorId": c.rh})
		if resp.Status != http.StatusOK {
			t.Fatalf("transfer: status %d, body %v", resp.Status, resp.Body)
		}
		if err := helpdesk.EnqueueLegacyLaunch(t.Context(), e.Q, c.ticket.ID); err != nil {
			t.Fatal(err)
		}
		if n := e.legacyLaunchCount(c.ticket.ID); n != 0 {
			t.Fatalf("launches = %d, want none", n)
		}
	})

	t.Run("merged source", func(t *testing.T) {
		t.Parallel()
		c := newConversation(t)
		e := c.e
		a, b, _, _ := c.pendingAndClosed()
		if resp := e.mergeIntoPending(b.ID, c.anaToken, a.ID); resp.Status != http.StatusOK {
			t.Fatalf("merge: status %d, body %v", resp.Status, resp.Body)
		}
		if err := helpdesk.EnqueueLegacyLaunch(t.Context(), e.Q, b.ID); err != nil {
			t.Fatal(err)
		}
		if n := e.legacyLaunchCount(b.ID); n != 0 {
			t.Fatalf("launches of the merged source = %d, want none", n)
		}
	})
}

// TestLegacyLaunchEnqueueUsesTheCallerTransaction proves the enqueue joins the
// closing transaction instead of committing on its own.
func TestLegacyLaunchEnqueueUsesTheCallerTransaction(t *testing.T) {
	t.Parallel()
	c := newLegacyLaunchSetup(t)
	tx, err := c.e.Pool.Begin(t.Context())
	if err != nil {
		t.Fatal(err)
	}
	q := c.e.Q.WithTx(tx)
	if err := helpdesk.EnqueueLegacyLaunch(t.Context(), q, c.ticket.ID); err != nil {
		t.Fatal(err)
	}
	if err := tx.Rollback(t.Context()); err != nil {
		t.Fatal(err)
	}
	if n := c.e.legacyLaunchCount(c.ticket.ID); n != 0 {
		t.Fatalf("launches after rollback = %d, want none", n)
	}
}

// TestLegacyLaunchPrepareUsesTheFirstMessageFromTheContact proves the
// Solicitação carries the subject, the first received message and the protocol
// line, and that a sector message sent before it does not take its place.
func TestLegacyLaunchPrepareUsesTheFirstMessageFromTheContact(t *testing.T) {
	t.Parallel()
	c := newConversation(t)
	e := c.e
	e.setLegacySector(c.sector.ID, "SOCIAL")
	e.setLegacyUser(c.ana.ID, "ANA")
	org := e.Organization(c.supToken, "Prefeitura de Santos", "")
	e.setLegacyOrganization(org, "CLI-9")
	module := e.moduleOf(c.sector.ID, "Folha")
	system := "SIS-FOLHA"
	e.setModuleLegacy(module, c.sector.ID, &system, nil)

	// O setor fala primeiro; a resposta do cliente vem depois.
	carla := e.Contact(c.anaToken, "Carla Souza", "5513988881111", org, c.sector.ID)
	resp := e.startConversation(c.sector.ID, carla, c.anaToken, requestA, "Bom dia, Carla. Sua guia está pronta.")
	if resp.Status != http.StatusCreated {
		t.Fatalf("start: status %d, body %v", resp.Status, resp.Body)
	}
	ticketID := int64(resp.Body["ticketId"].(float64))
	e.receive(c.sector.ID, text("MSG-2", "5513988881111@s.whatsapp.net", "5513988881111", "Qual o horário de atendimento?"))
	if resp := e.closeForm(ticketID, c.anaToken, map[string]any{
		"subject": "Segunda via", "resolution": "Guia reenviada por e-mail.",
		"moduleIds": []int64{module}, "organizationId": org,
	}); resp.Status != http.StatusOK {
		t.Fatalf("close: status %d, body %v", resp.Status, resp.Body)
	}
	if err := helpdesk.EnqueueLegacyLaunch(t.Context(), e.Q, ticketID); err != nil {
		t.Fatal(err)
	}
	claim := e.claimLegacyLaunch()
	data, err := helpdesk.PrepareLegacyLaunch(t.Context(), e.Q, claim.TicketID, claim.ClaimID)
	if err != nil {
		t.Fatalf("prepare: %v", err)
	}
	var protocol string
	if err := e.Pool.QueryRow(t.Context(), "select protocol from tickets where id = $1", ticketID).Scan(&protocol); err != nil {
		t.Fatal(err)
	}
	want := "Segunda via\n\nQual o horário de atendimento?\nProtocolo XET: " + protocol
	if data.Request != want {
		t.Fatalf("request = %q, want %q", data.Request, want)
	}
	const agentMessage = "Bom dia, Carla. Sua guia está pronta."
	if strings.Contains(data.Request, agentMessage) {
		t.Fatalf("request brought the sector message: %q", data.Request)
	}
}

// TestLegacyLaunchPrepareReadsTheTicket proves the neutral launch carries the
// contact, the client code, the sector, the user who closed, the system, the
// end and the resolution of the ticket.
func TestLegacyLaunchPrepareReadsTheTicket(t *testing.T) {
	t.Parallel()
	c := newLegacyLaunchSetup(t)
	e := c.e
	c.configureLegacyMappings()
	// O módulo Folha tem o setor próprio; ele vence o setor do chamado.
	moduleSector := "GED"
	e.setModuleLegacy(c.modules[0], c.sector.ID, ptr("SIS-FOLHA"), &moduleSector)
	e.setModuleLegacy(c.modules[1], c.sector.ID, ptr("SIS-PATRIMONIO"), nil)

	if err := helpdesk.EnqueueLegacyLaunch(t.Context(), e.Q, c.ticket.ID); err != nil {
		t.Fatal(err)
	}
	claim := e.claimLegacyLaunch()
	data, err := helpdesk.PrepareLegacyLaunch(t.Context(), e.Q, claim.TicketID, claim.ClaimID)
	if err != nil {
		t.Fatalf("prepare: %v", err)
	}

	var (
		protocol, subject, resolution, contact string
		endedAt                                time.Time
	)
	if err := e.Pool.QueryRow(t.Context(), `
		select t.protocol, t.subject, t.resolution, t.ended_at, c.name
		from tickets t join contacts c on c.id = t.contact_id
		where t.id = $1`, c.ticket.ID).Scan(&protocol, &subject, &resolution, &endedAt, &contact); err != nil {
		t.Fatal(err)
	}
	if data.ContactName != contact || data.ClientCode != "CLI-1" || data.Sector != "GED" ||
		data.User != "ANA" || data.System != "SIS-FOLHA" || data.Solution != resolution {
		t.Fatalf("launch data = %+v", data)
	}
	if !data.FinishedAt.Equal(endedAt) {
		t.Fatalf("finished at = %v, want %v", data.FinishedAt, endedAt)
	}
	wantRequest := subject + "\n\nOlá\nProtocolo XET: " + protocol + "\nOutros módulos: Patrimônio"
	if data.Request != wantRequest {
		t.Fatalf("request = %q, want %q", data.Request, wantRequest)
	}
}

// TestLegacyLaunchSectorFallsBackToTheTicketSector proves the module sector has
// priority and the ticket sector is the fallback.
func TestLegacyLaunchSectorFallsBackToTheTicketSector(t *testing.T) {
	t.Parallel()
	c := newLegacyLaunchSetup(t)
	e := c.e
	c.configureLegacyMappings()
	if err := helpdesk.EnqueueLegacyLaunch(t.Context(), e.Q, c.ticket.ID); err != nil {
		t.Fatal(err)
	}
	claim := e.claimLegacyLaunch()
	data, err := helpdesk.PrepareLegacyLaunch(t.Context(), e.Q, claim.TicketID, claim.ClaimID)
	if err != nil {
		t.Fatalf("prepare: %v", err)
	}
	if data.Sector != "SOCIAL" {
		t.Fatalf("sector = %q, want SOCIAL", data.Sector)
	}
}

// TestLegacyLaunchChoosesTheFirstModuleByName proves the Sistema comes from the
// first module in alphabetical order, ignoring case, and that the ticket with
// two modules has one launch only.
func TestLegacyLaunchChoosesTheFirstModuleByName(t *testing.T) {
	t.Parallel()
	c := newConversation(t)
	e := c.e
	org := e.Organization(c.supToken, "Prefeitura de Campinas", "")
	e.setLegacyOrganization(org, "CLI-1")
	e.setLegacySector(c.sector.ID, "SOCIAL")
	e.setLegacyUser(c.ana.ID, "ANA")

	// O módulo criado primeiro perde na ordem alfabética, que não diferencia
	// maiúsculas.
	zeta := e.moduleOf(c.sector.ID, "zeta")
	alfa := e.moduleOf(c.sector.ID, "Alfa")
	e.setModuleLegacy(zeta, c.sector.ID, ptr("SIS-ZETA"), nil)
	e.setModuleLegacy(alfa, c.sector.ID, ptr("SIS-ALFA"), nil)

	c.assign()
	c.registerContact(org, "5511988887777")
	if resp := e.closeForm(c.ticket.ID, c.anaToken, map[string]any{
		"subject": "Contracheque", "resolution": "Enviada a segunda via.",
		"moduleIds": []int64{zeta, alfa}, "organizationId": org,
	}); resp.Status != http.StatusOK {
		t.Fatalf("close: status %d, body %v", resp.Status, resp.Body)
	}
	if err := helpdesk.EnqueueLegacyLaunch(t.Context(), e.Q, c.ticket.ID); err != nil {
		t.Fatal(err)
	}
	if n := e.legacyLaunchCount(c.ticket.ID); n != 1 {
		t.Fatalf("launches = %d, want 1", n)
	}
	claim := e.claimLegacyLaunch()
	data, err := helpdesk.PrepareLegacyLaunch(t.Context(), e.Q, claim.TicketID, claim.ClaimID)
	if err != nil {
		t.Fatalf("prepare: %v", err)
	}
	if data.System != "SIS-ALFA" {
		t.Fatalf("system = %q, want SIS-ALFA", data.System)
	}
	if !strings.HasSuffix(data.Request, "\nOutros módulos: zeta") {
		t.Fatalf("request = %q, want the other module line", data.Request)
	}
}

// TestLegacyLaunchPreparePhoneHasNoMessageLine proves the phone registration
// keeps the two-module line and has no message between the subject and the
// protocol.
func TestLegacyLaunchPreparePhoneHasNoMessageLine(t *testing.T) {
	t.Parallel()
	p := newPhone(t)
	e := p.e
	e.setLegacyOrganization(p.org, "CLI-1")
	e.setLegacySector(p.sector.ID, "SOCIAL")
	e.setLegacyUser(p.ana.ID, "ANA")
	for _, moduleID := range p.modules {
		system := fmt.Sprintf("SIS-%d", moduleID)
		e.setModuleLegacy(moduleID, p.sector.ID, &system, nil)
	}
	resp := e.registerPhone(p.sector.ID, p.anaToken, p.phoneForm(p.carla, requestA))
	if resp.Status != http.StatusCreated {
		t.Fatalf("phone registration: status %d, body %v", resp.Status, resp.Body)
	}
	ticketID := id(resp.Body)
	if err := helpdesk.EnqueueLegacyLaunch(t.Context(), e.Q, ticketID); err != nil {
		t.Fatal(err)
	}
	claim := e.claimLegacyLaunch()
	data, err := helpdesk.PrepareLegacyLaunch(t.Context(), e.Q, claim.TicketID, claim.ClaimID)
	if err != nil {
		t.Fatalf("prepare: %v", err)
	}
	var protocol string
	if err := e.Pool.QueryRow(t.Context(), "select protocol from tickets where id = $1", ticketID).Scan(&protocol); err != nil {
		t.Fatal(err)
	}
	want := "Contracheque\n\nProtocolo XET: " + protocol + "\nOutros módulos: Patrimônio"
	if data.Request != want {
		t.Fatalf("request = %q, want %q", data.Request, want)
	}
}

// TestLegacyLaunchPrepareSkipsFirstMessageWithMediaOnly proves the first
// received message without text (an image without caption or with a blank
// caption) leaves no line in the Solicitação, as in the phone registration.
func TestLegacyLaunchPrepareSkipsFirstMessageWithMediaOnly(t *testing.T) {
	t.Parallel()

	tests := []struct {
		name       string
		externalID string
		body       string
	}{
		{name: "image without caption", externalID: "IMG-1"},
		{name: "image with a blank caption", externalID: "IMG-2", body: "   "},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()
			c := newClosing(t)
			e := c.e
			const phone = "5513977776666"
			e.receive(c.sector.ID, messaging.Message{
				ExternalMessageID: tt.externalID,
				ExternalContactID: phone + "@s.whatsapp.net",
				Phone:             phone,
				Type:              messaging.TypeImage,
				Body:              tt.body,
				Media:             &messaging.Media{Data: []byte("png"), MimeType: "image/png"},
				SentAt:            time.Now().Truncate(time.Microsecond),
			})

			var ticketID, contactID int64
			if err := e.Pool.QueryRow(t.Context(), `
				select t.id, t.contact_id from tickets t join contacts c on c.id = t.contact_id
				where c.phone = $1 and t.sector_id = $2`, phone, c.sector.ID).Scan(&ticketID, &contactID); err != nil {
				t.Fatal(err)
			}
			if resp := e.Do(http.MethodPut, fmt.Sprintf("/api/contacts/%d", contactID), c.anaToken, map[string]any{
				"name": "Maria", "phone": phone, "organizationId": c.org, "sectorIds": []int64{c.sector.ID},
			}); resp.Status != http.StatusOK {
				t.Fatalf("register contact: status %d, body %v", resp.Status, resp.Body)
			}
			e.assign(ticketID, c.anaToken)
			e.setLegacyOrganization(c.org, "CLI-1")
			e.setLegacySector(c.sector.ID, "SOCIAL")
			e.setLegacyUser(c.ana.ID, "ANA")
			system := "SIS-FOLHA"
			e.setModuleLegacy(c.modules[0], c.sector.ID, &system, nil)
			if resp := e.closeForm(ticketID, c.anaToken, map[string]any{
				"subject": "Boleto", "resolution": "Resolvido.",
				"moduleIds": []int64{c.modules[0]}, "organizationId": c.org,
			}); resp.Status != http.StatusOK {
				t.Fatalf("close: status %d, body %v", resp.Status, resp.Body)
			}
			if err := helpdesk.EnqueueLegacyLaunch(t.Context(), e.Q, ticketID); err != nil {
				t.Fatal(err)
			}
			claim := e.claimLegacyLaunch()
			data, err := helpdesk.PrepareLegacyLaunch(t.Context(), e.Q, claim.TicketID, claim.ClaimID)
			if err != nil {
				t.Fatalf("prepare: %v", err)
			}
			var protocol string
			if err := e.Pool.QueryRow(t.Context(), "select protocol from tickets where id = $1", ticketID).Scan(&protocol); err != nil {
				t.Fatal(err)
			}
			want := "Boleto\n\nProtocolo XET: " + protocol
			if data.Request != want {
				t.Fatalf("request = %q, want %q", data.Request, want)
			}
		})
	}
}

// TestLegacyLaunchPreviewWritesNothing proves the preview returns the missing
// mapping without touching the queue: nothing is claimed, failed or retried.
func TestLegacyLaunchPreviewWritesNothing(t *testing.T) {
	t.Parallel()
	c := newLegacyLaunchSetup(t)
	c.configureLegacyMappings()
	c.e.clearLegacyUser(c.ana.ID)
	if err := helpdesk.EnqueueLegacyLaunch(t.Context(), c.e.Q, c.ticket.ID); err != nil {
		t.Fatal(err)
	}
	_, err := helpdesk.PreviewLegacyLaunch(t.Context(), c.e.Q, c.ticket.ID)
	var missing *helpdesk.MappingMissingError
	if !errors.As(err, &missing) {
		t.Fatalf("err = %v, want *MappingMissingError", err)
	}
	if missing.Reason != "Usuário não encontrado no legado: atendente ana@exemplo.com" {
		t.Fatalf("reason = %q", missing.Reason)
	}
	launch, ok := c.e.legacyLaunch(c.ticket.ID)
	if !ok || launch.Status != db.LegacyLaunchStatusPending {
		t.Fatalf("launch = %+v, want pending", launch)
	}
	if launch.ErrorKind.Valid || launch.ErrorReason != nil || launch.ClaimedAt != nil || launch.ClaimID.Valid {
		t.Fatalf("preview touched the launch: %+v", launch)
	}
}

// TestLegacyLaunchMappingMissing proves each missing mapping refuses the launch
// before the robot sees it, with the exact reason, and leaves the launch failed
// with mapping_missing, without a next attempt and without counting as a
// followed failure.
func TestLegacyLaunchMappingMissing(t *testing.T) {
	t.Parallel()

	tests := []struct {
		name   string
		reason string
		broken func(c legacyLaunchSetup)
	}{
		{
			name:   "user without the legacy user",
			reason: "Usuário não encontrado no legado: atendente ana@exemplo.com",
			broken: func(c legacyLaunchSetup) { c.e.clearLegacyUser(c.ana.ID) },
		},
		{
			name:   "module without the legacy system",
			reason: "Módulo não configurado: Folha sem Sistema no legado",
			broken: func(c legacyLaunchSetup) {
				c.e.setModuleLegacy(c.modules[0], c.sector.ID, nil, nil)
			},
		},
		{
			name:   "sector and module without the legacy sector",
			reason: "Setor não configurado: Folha e Contabilidade sem Setor no legado",
			broken: func(c legacyLaunchSetup) {
				c.e.clearLegacySector(c.sector.ID)
				c.e.setModuleLegacy(c.modules[0], c.sector.ID, ptr("SIS-FOLHA"), nil)
			},
		},
		{
			name:   "organization without the legacy code",
			reason: "Órgão sem Código no legado: Prefeitura de Campinas",
			broken: func(c legacyLaunchSetup) { c.e.clearLegacyOrganization(c.org) },
		},
		{
			name:   "ticket without a module",
			reason: "Chamado sem módulo.",
			broken: func(c legacyLaunchSetup) {
				if _, err := c.e.Pool.Exec(t.Context(), "delete from ticket_modules where ticket_id = $1", c.ticket.ID); err != nil {
					c.e.T.Fatal(err)
				}
			},
		},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()
			c := newLegacyLaunchSetup(t)
			c.configureLegacyMappings()
			tt.broken(c)
			if err := helpdesk.EnqueueLegacyLaunch(t.Context(), c.e.Q, c.ticket.ID); err != nil {
				t.Fatal(err)
			}
			claim := c.e.claimLegacyLaunch()
			data, err := helpdesk.PrepareLegacyLaunch(t.Context(), c.e.Q, claim.TicketID, claim.ClaimID)
			var missing *helpdesk.MappingMissingError
			if !errors.As(err, &missing) {
				t.Fatalf("err = %v, want *MappingMissingError", err)
			}
			if missing.Reason != tt.reason {
				t.Fatalf("reason = %q, want %q", missing.Reason, tt.reason)
			}
			if data != (helpdesk.LaunchData{}) {
				t.Fatalf("data = %+v, want none", data)
			}
			launch, ok := c.e.legacyLaunch(c.ticket.ID)
			if !ok {
				t.Fatal("launch disappeared")
			}
			c.e.assertMappingMissing(t, launch, tt.reason)
		})
	}
}

// TestLegacyLaunchCorrectionAfterLaunchDoesNotQueueAgain proves a corrected
// launched ticket neither creates a new launch nor goes back to the queue.
func TestLegacyLaunchCorrectionAfterLaunchDoesNotQueueAgain(t *testing.T) {
	t.Parallel()
	c := newCorrection(t)
	e := c.e
	e.setLegacyOrganization(c.org, "CLI-1")
	e.setLegacySector(c.sector.ID, "SOCIAL")
	e.setLegacyUser(c.ana.ID, "ANA")
	for _, moduleID := range c.modules {
		system := fmt.Sprintf("SIS-%d", moduleID)
		e.setModuleLegacy(moduleID, c.sector.ID, &system, nil)
	}

	if err := helpdesk.EnqueueLegacyLaunch(t.Context(), e.Q, c.ticket.ID); err != nil {
		t.Fatal(err)
	}
	claim := e.claimLegacyLaunch()
	launchedAt := time.Now()
	if _, err := e.Q.RecordLegacyLaunchLaunched(t.Context(), db.RecordLegacyLaunchLaunchedParams{
		TicketID: c.ticket.ID, ClaimID: claim.ClaimID, LegacyNumber: ptr("123456"), LaunchedAt: &launchedAt,
	}); err != nil {
		t.Fatal(err)
	}

	if resp := e.correct(c.ticket.ID, c.anaToken, with(c.data("Ajuste no texto."), "resolution", "Resolução corrigida.")); resp.Status != http.StatusOK {
		t.Fatalf("correct: status %d, body %v", resp.Status, resp.Body)
	}
	if err := helpdesk.EnqueueLegacyLaunch(t.Context(), e.Q, c.ticket.ID); err != nil {
		t.Fatal(err)
	}
	if n := e.legacyLaunchCount(c.ticket.ID); n != 1 {
		t.Fatalf("launches = %d, want 1", n)
	}
	launch, ok := e.legacyLaunch(c.ticket.ID)
	if !ok || launch.Status != db.LegacyLaunchStatusLaunched || launch.LegacyNumber == nil || *launch.LegacyNumber != "123456" {
		t.Fatalf("launch = %+v, want launched 123456", launch)
	}
}

func ptr(value string) *string {
	return &value
}

// detailOf reads the detail of the ticket as the token and returns the whole
// body: the situation of the launch is inside legacyLaunch (#421).
func (e *testEnv) detailOf(ticketID int64, token string) map[string]any {
	e.T.Helper()
	resp := e.Do(http.MethodGet, fmt.Sprintf("/api/tickets/%d", ticketID), token, nil)
	if resp.Status != http.StatusOK {
		e.T.Fatalf("detail: status %d, body %v", resp.Status, resp.Body)
	}
	return resp.Body
}

// TestLegacyLaunchInTicketDetail proves the situation of the launch in the
// details of the ticket: the supervisor and the administrator receive the
// block, the attendant does not, and a ticket without launch comes null (#421).
func TestLegacyLaunchInTicketDetail(t *testing.T) {
	t.Parallel()
	c := newLegacyLaunchSetup(t)
	e := c.e

	// Sem lançamento, o bloco vem nulo para todos.
	for name, token := range map[string]string{"supervisor": c.supToken, "administrator": c.adminToken, "attendant": c.anaToken} {
		if got := e.detailOf(c.ticket.ID, token)["legacyLaunch"]; got != nil {
			t.Fatalf("%s without launch: legacyLaunch = %v, want null", name, got)
		}
	}

	if err := helpdesk.EnqueueLegacyLaunch(t.Context(), e.Q, c.ticket.ID); err != nil {
		t.Fatal(err)
	}

	// A lançar: o supervisor e o administrador recebem o bloco; o atendente, nulo.
	for name, token := range map[string]string{"supervisor": c.supToken, "administrator": c.adminToken} {
		block, ok := e.detailOf(c.ticket.ID, token)["legacyLaunch"].(map[string]any)
		if !ok {
			t.Fatalf("%s pending: legacyLaunch is not a block", name)
		}
		if block["status"] != "pending" || block["legacyNumber"] != nil || block["launchedAt"] != nil || block["errorReason"] != nil {
			t.Fatalf("%s pending: legacyLaunch = %v", name, block)
		}
	}
	if got := e.detailOf(c.ticket.ID, c.anaToken)["legacyLaunch"]; got != nil {
		t.Fatalf("attendant: legacyLaunch = %v, want null", got)
	}

	// Lançado: o número do legado e a data, sem motivo de erro.
	claim := e.claimLegacyLaunch()
	launchedAt := time.Now().UTC().Truncate(time.Second)
	if _, err := e.Q.RecordLegacyLaunchLaunched(t.Context(), db.RecordLegacyLaunchLaunchedParams{
		TicketID: c.ticket.ID, ClaimID: claim.ClaimID, LegacyNumber: ptr("123456"), LaunchedAt: &launchedAt,
	}); err != nil {
		t.Fatal(err)
	}
	block, ok := e.detailOf(c.ticket.ID, c.supToken)["legacyLaunch"].(map[string]any)
	if !ok || block["status"] != "launched" || block["legacyNumber"] != "123456" ||
		block["launchedAt"] == nil || block["errorReason"] != nil {
		t.Fatalf("launched: legacyLaunch = %v", block)
	}
	if got := e.detailOf(c.ticket.ID, c.anaToken)["legacyLaunch"]; got != nil {
		t.Fatalf("attendant after the launch: legacyLaunch = %v, want null", got)
	}
}

// TestLegacyLaunchHiddenFromDestinationSupervisor proves the situation of the
// launch in the details follows the same permission as the Tentar de novo: a
// supervisor who only sees the ticket through the chain of transfers does not
// receive the block, so the screen never offers a button the API refuses with
// 403 (#421).
func TestLegacyLaunchHiddenFromDestinationSupervisor(t *testing.T) {
	t.Parallel()
	c := newSectorTransfer(t)
	e := c.e
	e.connectSector(c.rh)

	// O setor de destino tem um supervisor, que passa a ver a origem pela
	// cadeia de transferências.
	sup := e.User("sup-rh@exemplo.com", db.UserRoleSupervisor, &c.rh)
	supToken := e.Login(sup.Email, testPassword)

	if resp := e.sectorTransfer(c.ticket.ID, c.anaToken, map[string]any{"sectorId": c.rh}); resp.Status != http.StatusOK {
		t.Fatalf("transfer: status %d, body %v", resp.Status, resp.Body)
	}
	// A linha é gravada à mão: um chamado transferido não entra na fila, mas o
	// detalhe não pode entregar o bloco a quem não pode tentar de novo.
	if _, err := e.Pool.Exec(t.Context(), `insert into legacy_launches (ticket_id) values ($1)`, c.ticket.ID); err != nil {
		t.Fatal(err)
	}

	// O destino vê o chamado, mas não a situação do lançamento, e continua sem
	// poder tentar de novo.
	if detail := e.detailOf(c.ticket.ID, supToken); detail["legacyLaunch"] != nil {
		t.Fatalf("destination supervisor: legacyLaunch = %v, want null", detail["legacyLaunch"])
	}
	if resp := e.retryLegacyLaunch(c.ticket.ID, supToken); resp.Status != http.StatusForbidden {
		t.Fatalf("destination supervisor retry: status %d, body %v", resp.Status, resp.Body)
	}
	// O supervisor do setor do chamado continua recebendo o bloco.
	if block, ok := e.detailOf(c.ticket.ID, c.supToken)["legacyLaunch"].(map[string]any); !ok || block["status"] != "pending" {
		t.Fatalf("sector supervisor: legacyLaunch = %v, want the block", block)
	}
}

// TestLegacyLaunchErrorReasonInTicketDetail proves the reason of a failed
// launch comes in Portuguese in the block of the details (#421).
func TestLegacyLaunchErrorReasonInTicketDetail(t *testing.T) {
	t.Parallel()
	c := newLegacyLaunchSetup(t)
	e := c.e
	if err := helpdesk.EnqueueLegacyLaunch(t.Context(), e.Q, c.ticket.ID); err != nil {
		t.Fatal(err)
	}
	claim := e.claimLegacyLaunch()
	var missing *helpdesk.MappingMissingError
	if _, err := helpdesk.PrepareLegacyLaunch(t.Context(), e.Q, claim.TicketID, claim.ClaimID); !errors.As(err, &missing) {
		t.Fatalf("prepare: err = %v, want *MappingMissingError", err)
	}

	block, ok := e.detailOf(c.ticket.ID, c.supToken)["legacyLaunch"].(map[string]any)
	if !ok || block["status"] != "failed" {
		t.Fatalf("legacyLaunch = %v, want failed", block)
	}
	if block["errorReason"] != missing.Reason || block["legacyNumber"] != nil {
		t.Fatalf("failed: legacyLaunch = %v, want the reason %q without number", block, missing.Reason)
	}
}

// TestLegacyLaunchRetryPermissions proves who may try a failed launch again
// (#421): the supervisor of the ticket's sector and the administrator; the
// attendant and the supervisor of another sector get 403. The rest of
// /legacy-launch stays with the administrator only.
func TestLegacyLaunchRetryPermissions(t *testing.T) {
	t.Parallel()
	c := newLegacyLaunchSetup(t)
	e := c.e
	c.configureLegacyMappings()
	if err := helpdesk.EnqueueLegacyLaunch(t.Context(), e.Q, c.ticket.ID); err != nil {
		t.Fatal(err)
	}

	// O robô reserva e devolve um erro fixo que não pausa a fila.
	fail := func() {
		claim := e.claimLegacyLaunch()
		reason := "Campo recusado."
		if _, err := e.Q.RecordLegacyLaunchFailed(t.Context(), db.RecordLegacyLaunchFailedParams{
			ErrorKind:   db.NullLegacyLaunchError{LegacyLaunchError: db.LegacyLaunchErrorFieldRefused, Valid: true},
			ErrorReason: &reason, TicketID: c.ticket.ID, ClaimID: claim.ClaimID,
		}); err != nil {
			t.Fatal(err)
		}
	}
	fail()

	other := e.Sector("Financeiro")
	e.User("sup-financeiro@exemplo.com", db.UserRoleSupervisor, &other.ID)
	otherSupToken := e.Login("sup-financeiro@exemplo.com", testPassword)

	// O atendente e o supervisor de outro setor não tentam de novo.
	for name, token := range map[string]string{"attendant": c.anaToken, "supervisor of another sector": otherSupToken} {
		if resp := e.retryLegacyLaunch(c.ticket.ID, token); resp.Status != http.StatusForbidden {
			t.Fatalf("%s retry: status %d, body %v", name, resp.Status, resp.Body)
		}
	}
	if launch, ok := e.legacyLaunch(c.ticket.ID); !ok || launch.Status != db.LegacyLaunchStatusFailed {
		t.Fatalf("launch after the refused retries = %+v, want still failed", launch)
	}

	// O supervisor do setor do chamado devolve para A lançar.
	if resp := e.retryLegacyLaunch(c.ticket.ID, c.supToken); resp.Status != http.StatusNoContent {
		t.Fatalf("supervisor retry: status %d, body %v", resp.Status, resp.Body)
	}
	if launch, ok := e.legacyLaunch(c.ticket.ID); !ok || launch.Status != db.LegacyLaunchStatusPending {
		t.Fatalf("launch after the supervisor retry = %+v, want pending", launch)
	}

	// O administrador também.
	fail()
	if resp := e.retryLegacyLaunch(c.ticket.ID, c.adminToken); resp.Status != http.StatusNoContent {
		t.Fatalf("administrator retry: status %d, body %v", resp.Status, resp.Body)
	}

	// O resto de /legacy-launch continua só do administrador.
	for name, resp := range map[string]response{
		"preview":  e.legacyLaunchBatchPreview(c.supToken, batchSince(1)),
		"batch":    e.legacyLaunchBatch(c.supToken, batchSince(1)),
		"status":   e.legacyLaunchStatus(c.supToken),
		"settings": e.legacyLaunchSettings(c.supToken),
	} {
		if resp.Status != http.StatusForbidden {
			t.Fatalf("%s as the supervisor: status %d, want 403", name, resp.Status)
		}
	}
}
