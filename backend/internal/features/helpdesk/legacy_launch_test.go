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
)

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

func newLegacyLaunchSetupWithClassification(t *testing.T, name, legacy string) (legacyLaunchSetup, int64) {
	t.Helper()
	c := legacyLaunchSetup{closing: newClosing(t)}
	c.register()
	class := c.e.createClassification(0, c.supToken, name, legacy)
	classID := int64(class["id"].(float64))
	if resp := c.e.closeForm(c.ticket.ID, c.anaToken, with(c.form(c.org), "classificationId", classID)); resp.Status != http.StatusOK {
		c.e.T.Fatalf("close: status %d, body %v", resp.Status, resp.Body)
	}
	return c, classID
}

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

func TestLegacyLaunchEnqueueLaunchableTickets(t *testing.T) {
	t.Parallel()

	t.Run("closed as resolved", func(t *testing.T) {
		t.Parallel()
		c := newLegacyLaunchSetup(t)
		if err := helpdesk.EnqueueLegacyLaunch(t.Context(), c.e.Q, c.ticket.ID); err != nil {
			t.Fatal(err)
		}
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

func TestLegacyLaunchPrepareLeavesTheChatMessagesOut(t *testing.T) {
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
	want := "Segunda via\n\nProtocolo: " + protocol
	if data.Request != want {
		t.Fatalf("request = %q, want %q", data.Request, want)
	}
	for _, message := range []string{"Bom dia, Carla. Sua guia está pronta.", "Qual o horário de atendimento?"} {
		if strings.Contains(data.Request, message) {
			t.Fatalf("request brought a chat message %q: %q", message, data.Request)
		}
	}
}

func TestLegacyLaunchPrepareReadsTheTicket(t *testing.T) {
	t.Parallel()
	c := newLegacyLaunchSetup(t)
	e := c.e
	c.configureLegacyMappings()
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
	wantRequest := subject + "\n\nProtocolo: " + protocol
	if data.Request != wantRequest {
		t.Fatalf("request = %q, want %q", data.Request, wantRequest)
	}
}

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

func TestLegacyLaunchChoosesTheFirstModuleByName(t *testing.T) {
	t.Parallel()
	c := newConversation(t)
	e := c.e
	org := e.Organization(c.supToken, "Prefeitura de Campinas", "")
	e.setLegacyOrganization(org, "CLI-1")
	e.setLegacySector(c.sector.ID, "SOCIAL")
	e.setLegacyUser(c.ana.ID, "ANA")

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
	var protocol string
	if err := e.Pool.QueryRow(t.Context(), "select protocol from tickets where id = $1", c.ticket.ID).Scan(&protocol); err != nil {
		t.Fatal(err)
	}
	want := "Contracheque\n\nProtocolo: " + protocol
	if data.Request != want {
		t.Fatalf("request = %q, want %q", data.Request, want)
	}
}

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
	want := "Contracheque\n\nProtocolo: " + protocol
	if data.Request != want {
		t.Fatalf("request = %q, want %q", data.Request, want)
	}
}

func TestLegacyLaunchPreparePhoneWithOneModule(t *testing.T) {
	t.Parallel()
	p := newPhone(t)
	e := p.e
	e.setLegacyOrganization(p.org, "CLI-1")
	e.setLegacySector(p.sector.ID, "SOCIAL")
	e.setLegacyUser(p.ana.ID, "ANA")
	system := "SIS-FOLHA"
	e.setModuleLegacy(p.modules[0], p.sector.ID, &system, nil)
	form := p.phoneForm(p.carla, requestA)
	form["moduleIds"] = []int64{p.modules[0]}
	resp := e.registerPhone(p.sector.ID, p.anaToken, form)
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
	want := "Contracheque\n\nProtocolo: " + protocol
	if data.Request != want {
		t.Fatalf("request = %q, want %q", data.Request, want)
	}
}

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

func TestLegacyLaunchClassification(t *testing.T) {
	t.Parallel()

	t.Run("sends the current mapping of the ticket classification", func(t *testing.T) {
		t.Parallel()
		c, _ := newLegacyLaunchSetupWithClassification(t, "Abertura do Exercício", "Abertura")
		c.configureLegacyMappings()
		if err := helpdesk.EnqueueLegacyLaunch(t.Context(), c.e.Q, c.ticket.ID); err != nil {
			t.Fatal(err)
		}
		claim := c.e.claimLegacyLaunch()
		data, err := helpdesk.PrepareLegacyLaunch(t.Context(), c.e.Q, claim.TicketID, claim.ClaimID)
		if err != nil {
			t.Fatalf("prepare: %v", err)
		}
		if data.Classification != "Abertura" {
			t.Fatalf("classification = %q, want %q", data.Classification, "Abertura")
		}
	})

	t.Run("ticket without classification sends it empty", func(t *testing.T) {
		t.Parallel()
		c := newLegacyLaunchSetup(t)
		c.configureLegacyMappings()
		if err := helpdesk.EnqueueLegacyLaunch(t.Context(), c.e.Q, c.ticket.ID); err != nil {
			t.Fatal(err)
		}
		claim := c.e.claimLegacyLaunch()
		data, err := helpdesk.PrepareLegacyLaunch(t.Context(), c.e.Q, claim.TicketID, claim.ClaimID)
		if err != nil {
			t.Fatalf("prepare: %v", err)
		}
		if data.Classification != "" {
			t.Fatalf("classification = %q, want empty", data.Classification)
		}
	})

	t.Run("mapping edited after closing is used on the next prepare", func(t *testing.T) {
		t.Parallel()
		c, classID := newLegacyLaunchSetupWithClassification(t, "Abertura do Exercício", "Abertura antiga")
		c.configureLegacyMappings()
		resp := c.e.Do(http.MethodPut, classificationPath(classID), c.supToken,
			map[string]string{"name": "Abertura do Exercício", "legacyClassification": "Abertura nova"})
		if resp.Status != http.StatusOK {
			t.Fatalf("update classification: status %d, body %v", resp.Status, resp.Body)
		}
		if err := helpdesk.EnqueueLegacyLaunch(t.Context(), c.e.Q, c.ticket.ID); err != nil {
			t.Fatal(err)
		}
		claim := c.e.claimLegacyLaunch()
		data, err := helpdesk.PrepareLegacyLaunch(t.Context(), c.e.Q, claim.TicketID, claim.ClaimID)
		if err != nil {
			t.Fatalf("prepare: %v", err)
		}
		if data.Classification != "Abertura nova" {
			t.Fatalf("classification = %q, want %q", data.Classification, "Abertura nova")
		}
	})

	t.Run("classification without mapping fails with the exact reason and retry resends", func(t *testing.T) {
		t.Parallel()
		c, classID := newLegacyLaunchSetupWithClassification(t, "Sem de-para", "")
		c.configureLegacyMappings()
		if err := helpdesk.EnqueueLegacyLaunch(t.Context(), c.e.Q, c.ticket.ID); err != nil {
			t.Fatal(err)
		}
		claim := c.e.claimLegacyLaunch()
		data, err := helpdesk.PrepareLegacyLaunch(t.Context(), c.e.Q, claim.TicketID, claim.ClaimID)
		var missing *helpdesk.MappingMissingError
		if !errors.As(err, &missing) {
			t.Fatalf("err = %v, want *MappingMissingError", err)
		}
		wantReason := "Classificação sem Classificação no legado: Sem de-para"
		if missing.Reason != wantReason {
			t.Fatalf("reason = %q, want %q", missing.Reason, wantReason)
		}
		if data != (helpdesk.LaunchData{}) {
			t.Fatalf("data = %+v, want none", data)
		}
		launch, ok := c.e.legacyLaunch(c.ticket.ID)
		if !ok {
			t.Fatal("launch disappeared")
		}
		c.e.assertMappingMissing(t, launch, wantReason)

		resp := c.e.Do(http.MethodPut, classificationPath(classID), c.supToken,
			map[string]string{"name": "Sem de-para", "legacyClassification": "Corrigida"})
		if resp.Status != http.StatusOK {
			t.Fatalf("update classification: status %d, body %v", resp.Status, resp.Body)
		}
		if resp := c.e.retryLegacyLaunch(c.ticket.ID, c.supToken); resp.Status != http.StatusNoContent {
			t.Fatalf("retry: status %d, body %v", resp.Status, resp.Body)
		}
		claim = c.e.claimLegacyLaunch()
		data, err = helpdesk.PrepareLegacyLaunch(t.Context(), c.e.Q, claim.TicketID, claim.ClaimID)
		if err != nil {
			t.Fatalf("prepare after retry: %v", err)
		}
		if data.Classification != "Corrigida" {
			t.Fatalf("classification after retry = %q, want %q", data.Classification, "Corrigida")
		}
	})
}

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

func (e *testEnv) detailOf(ticketID int64, token string) map[string]any {
	e.T.Helper()
	resp := e.Do(http.MethodGet, fmt.Sprintf("/api/tickets/%d", ticketID), token, nil)
	if resp.Status != http.StatusOK {
		e.T.Fatalf("detail: status %d, body %v", resp.Status, resp.Body)
	}
	return resp.Body
}

func TestLegacyLaunchInTicketDetail(t *testing.T) {
	t.Parallel()
	c := newLegacyLaunchSetup(t)
	e := c.e

	for name, token := range map[string]string{"supervisor": c.supToken, "administrator": c.adminToken, "attendant": c.anaToken} {
		if got := e.detailOf(c.ticket.ID, token)["legacyLaunch"]; got != nil {
			t.Fatalf("%s without launch: legacyLaunch = %v, want null", name, got)
		}
	}

	if err := helpdesk.EnqueueLegacyLaunch(t.Context(), e.Q, c.ticket.ID); err != nil {
		t.Fatal(err)
	}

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

func TestLegacyLaunchHiddenFromDestinationSupervisor(t *testing.T) {
	t.Parallel()
	c := newSectorTransfer(t)
	e := c.e
	e.connectSector(c.rh)

	sup := e.User("sup-rh@exemplo.com", db.UserRoleSupervisor, &c.rh)
	supToken := e.Login(sup.Email, testPassword)

	if resp := e.sectorTransfer(c.ticket.ID, c.anaToken, map[string]any{"sectorId": c.rh}); resp.Status != http.StatusOK {
		t.Fatalf("transfer: status %d, body %v", resp.Status, resp.Body)
	}
	if _, err := e.Pool.Exec(t.Context(), `insert into legacy_launches (ticket_id) values ($1)`, c.ticket.ID); err != nil {
		t.Fatal(err)
	}

	if detail := e.detailOf(c.ticket.ID, supToken); detail["legacyLaunch"] != nil {
		t.Fatalf("destination supervisor: legacyLaunch = %v, want null", detail["legacyLaunch"])
	}
	if resp := e.retryLegacyLaunch(c.ticket.ID, supToken); resp.Status != http.StatusForbidden {
		t.Fatalf("destination supervisor retry: status %d, body %v", resp.Status, resp.Body)
	}
	if block, ok := e.detailOf(c.ticket.ID, c.supToken)["legacyLaunch"].(map[string]any); !ok || block["status"] != "pending" {
		t.Fatalf("sector supervisor: legacyLaunch = %v, want the block", block)
	}
}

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

func TestLegacyLaunchRetryPermissions(t *testing.T) {
	t.Parallel()
	c := newLegacyLaunchSetup(t)
	e := c.e
	c.configureLegacyMappings()
	if err := helpdesk.EnqueueLegacyLaunch(t.Context(), e.Q, c.ticket.ID); err != nil {
		t.Fatal(err)
	}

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

	for name, token := range map[string]string{
		"attendant who did not close":  c.biaToken,
		"supervisor of another sector": otherSupToken,
	} {
		if resp := e.retryLegacyLaunch(c.ticket.ID, token); resp.Status != http.StatusForbidden {
			t.Fatalf("%s retry: status %d, body %v", name, resp.Status, resp.Body)
		}
	}
	if launch, ok := e.legacyLaunch(c.ticket.ID); !ok || launch.Status != db.LegacyLaunchStatusFailed {
		t.Fatalf("launch after the refused retries = %+v, want still failed", launch)
	}

	if resp := e.retryLegacyLaunch(c.ticket.ID, c.anaToken); resp.Status != http.StatusNoContent {
		t.Fatalf("attendant who closed retry: status %d, body %v", resp.Status, resp.Body)
	}
	if launch, ok := e.legacyLaunch(c.ticket.ID); !ok || launch.Status != db.LegacyLaunchStatusPending {
		t.Fatalf("launch after the attendant retry = %+v, want pending", launch)
	}

	fail()
	e.pauseAutomaticLaunch(t, "O legado ficou fora do ar", 3)
	if resp := e.retryLegacyLaunch(c.ticket.ID, c.anaToken); resp.Status != http.StatusConflict ||
		resp.Body["error"] != "O lançamento está pausado por falhas seguidas. Retome em Configurações › Sistema legado." {
		t.Fatalf("attendant retry while paused: status %d, body %v", resp.Status, resp.Body)
	}
	e.resumeLegacyLaunchQueue()

	if resp := e.retryLegacyLaunch(c.ticket.ID, c.supToken); resp.Status != http.StatusNoContent {
		t.Fatalf("supervisor retry: status %d, body %v", resp.Status, resp.Body)
	}
	if launch, ok := e.legacyLaunch(c.ticket.ID); !ok || launch.Status != db.LegacyLaunchStatusPending {
		t.Fatalf("launch after the supervisor retry = %+v, want pending", launch)
	}

	fail()
	if resp := e.retryLegacyLaunch(c.ticket.ID, c.adminToken); resp.Status != http.StatusNoContent {
		t.Fatalf("administrator retry: status %d, body %v", resp.Status, resp.Body)
	}

	if resp := e.legacyLaunchBatchPreview(c.supToken, batchSince(1)); resp.Status != http.StatusOK {
		t.Fatalf("preview as the supervisor: status %d, body %v", resp.Status, resp.Body)
	}
	if resp := e.legacyLaunchStatus(c.supToken); resp.Status != http.StatusOK {
		t.Fatalf("status as the supervisor: status %d, body %v", resp.Status, resp.Body)
	}
	if resp := e.legacyLaunchBatch(c.supToken, batchSince(1)); resp.Status != http.StatusOK || countOf(t, resp.Body, "created") != 0 {
		t.Fatalf("batch as the supervisor: status %d, body %v", resp.Status, resp.Body)
	}
	if resp := e.legacyLaunchSettings(c.supToken); resp.Status != http.StatusForbidden {
		t.Fatalf("settings as the supervisor: status %d, want 403", resp.Status)
	}
}

func TestLegacyLaunchRetryAttendantNotTheCloser(t *testing.T) {
	t.Parallel()
	c := newSectorTransfer(t)
	e := c.e
	e.connectSector(c.rh)
	if resp := e.sectorTransfer(c.ticket.ID, c.anaToken, map[string]any{"sectorId": c.rh}); resp.Status != http.StatusOK {
		t.Fatalf("transfer: status %d, body %v", resp.Status, resp.Body)
	}
	reason := "Campo recusado."
	if _, err := e.Pool.Exec(t.Context(), `
		insert into legacy_launches (ticket_id, status, error_kind, error_reason)
		values ($1, 'failed', 'field_refused', $2)`, c.ticket.ID, reason); err != nil {
		t.Fatal(err)
	}

	if resp := e.retryLegacyLaunch(c.ticket.ID, c.rhToken); resp.Status != http.StatusForbidden {
		t.Fatalf("attendant of the destination sector retry: status %d, body %v", resp.Status, resp.Body)
	}
	if launch, ok := e.legacyLaunch(c.ticket.ID); !ok || launch.Status != db.LegacyLaunchStatusFailed {
		t.Fatalf("launch after the refused retry = %+v, want still failed", launch)
	}
}

func (e *testEnv) legacyLaunchFailedCount(token string) response {
	e.T.Helper()
	return e.Do(http.MethodGet, "/api/legacy-launch/failed-count", token, nil)
}

func TestLegacyLaunchFailedCountForCloser(t *testing.T) {
	t.Parallel()
	c := newLegacyLaunchSetup(t)
	e := c.e
	c.configureLegacyMappings()

	count := func(name, token string) int64 {
		t.Helper()
		resp := e.legacyLaunchFailedCount(token)
		if resp.Status != http.StatusOK {
			t.Fatalf("%s failed count: status %d, body %v", name, resp.Status, resp.Body)
		}
		return countOf(t, resp.Body, "failed")
	}

	if got := count("closer before the launch", c.anaToken); got != 0 {
		t.Fatalf("failed count before the launch = %d, want 0", got)
	}
	if err := helpdesk.EnqueueLegacyLaunch(t.Context(), e.Q, c.ticket.ID); err != nil {
		t.Fatal(err)
	}
	claim := e.claimLegacyLaunch()
	reason := "Campo recusado."
	if _, err := e.Q.RecordLegacyLaunchFailed(t.Context(), db.RecordLegacyLaunchFailedParams{
		ErrorKind:   db.NullLegacyLaunchError{LegacyLaunchError: db.LegacyLaunchErrorFieldRefused, Valid: true},
		ErrorReason: &reason, TicketID: c.ticket.ID, ClaimID: claim.ClaimID,
	}); err != nil {
		t.Fatal(err)
	}

	if got := count("closer", c.anaToken); got != 1 {
		t.Fatalf("failed count of the closer = %d, want 1", got)
	}
	if got := count("other attendant", c.biaToken); got != 0 {
		t.Fatalf("failed count of another attendant = %d, want 0", got)
	}
	if got := count("supervisor", c.supToken); got != 0 {
		t.Fatalf("failed count of the supervisor = %d, want 0", got)
	}

	if _, err := e.Pool.Exec(t.Context(), `
		update legacy_launches
		set status = 'failed', error_kind = 'unavailable', error_reason = $2,
		    attempts = 1, claimed_at = null, claim_id = null,
		    next_attempt_at = now() + interval '1 minute'
		where ticket_id = $1`, c.ticket.ID, reason); err != nil {
		t.Fatal(err)
	}
	if got := count("passing error", c.anaToken); got != 0 {
		t.Fatalf("failed count with a passing error = %d, want 0", got)
	}

	if _, err := e.Pool.Exec(t.Context(),
		`update legacy_launches set attempts = 5, next_attempt_at = null where ticket_id = $1`,
		c.ticket.ID); err != nil {
		t.Fatal(err)
	}
	if got := count("exhausted passing error", c.anaToken); got != 1 {
		t.Fatalf("failed count after the fifth attempt = %d, want 1", got)
	}

	if resp := e.markLegacyLaunchManual(c.ticket.ID, c.anaToken, nil); resp.Status != http.StatusNoContent {
		t.Fatalf("manual mark: status %d, body %v", resp.Status, resp.Body)
	}
	if got := count("after the manual mark", c.anaToken); got != 0 {
		t.Fatalf("failed count after the manual mark = %d, want 0", got)
	}
}
