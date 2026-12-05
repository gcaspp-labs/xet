package helpdesk

import (
	"context"
	"errors"
	"fmt"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgtype"

	"github.com/gcaspp-labs/xet/backend/internal/db"
)

// LaunchData is the neutral launch handed to the robot, with the de-para
// already resolved (the contract of #411). It carries no id of the screen: the
// robot translates it to the legacy form.
type LaunchData struct {
	Protocol    string    `json:"protocol"`
	FinishedAt  time.Time `json:"finishedAt"`
	ContactName string    `json:"contactName"`
	ClientCode  string    `json:"clientCode"`
	Sector      string    `json:"sector"`
	User        string    `json:"user"`
	System      string    `json:"system"`
	Request     string    `json:"request"`
	Solution    string    `json:"solution"`
}

// MappingMissingError refuses a launch before it reaches the robot: the
// cadastro does not map the ticket to the legacy yet. Reason is shown to the
// supervisor or administrator, in Portuguese, who fixes the cadastro and asks
// to try again.
type MappingMissingError struct {
	Reason string
}

func (e *MappingMissingError) Error() string {
	return e.Reason
}

// EnqueueLegacyLaunch puts the ticket in the legacy launch queue when it is
// launchable: closed as resolved, including the phone registration. Cancelled,
// transferred and merged tickets stay out. It runs inside the caller's
// transaction, so the closing, the phone registration and the merge record the
// launch together with the ticket (#418). Enqueueing the same ticket twice
// changes nothing.
func EnqueueLegacyLaunch(ctx context.Context, q *db.Queries, ticketID int64) error {
	if _, err := q.EnqueueLegacyLaunch(ctx, ticketID); err != nil {
		return fmt.Errorf("enqueue legacy launch: %w", err)
	}
	return nil
}

// ErrLegacyLaunchClaimLost says the claim of the launch no longer exists when
// the missing mapping was about to be recorded: it expired and was released as
// an unknown result before this write. The caller of PrepareLegacyLaunch (#417)
// treats it as a lost claim and moves on, without delivering anything to the
// robot.
var ErrLegacyLaunchClaimLost = errors.New("legacy launch claim lost")

// PrepareLegacyLaunch builds the neutral launch of a claimed ticket and checks
// the de-para before the robot receives anything. Use it only with the claim of
// the reserved launch (ClaimLegacyLaunch): the missing mapping is recorded on
// that claim. For a preview that writes nothing, use PreviewLegacyLaunch.
//
// The module chosen for the Sistema is the first of the ticket by name,
// ignoring case and breaking ties by the id, active or not; the Setor comes
// from that module when it is set, and from the ticket's sector otherwise. With
// one launch per ticket, the other modules go in the Solicitação.
//
// A missing mapping is recorded on the claimed row as failed with
// mapping_missing and no automatic retry, and returned as
// *MappingMissingError: the robot never sees it, and the Tentar de novo sends
// it again after the cadastro is fixed. It does not count as a followed
// failure, so it never pauses the queue.
func PrepareLegacyLaunch(ctx context.Context, q *db.Queries, ticketID int64, claimID pgtype.UUID) (LaunchData, error) {
	if !claimID.Valid {
		return LaunchData{}, errors.New("prepare legacy launch: claim required; use PreviewLegacyLaunch to preview")
	}
	data, err := buildLegacyLaunch(ctx, q, ticketID)
	if err == nil {
		return data, nil
	}
	var missing *MappingMissingError
	if !errors.As(err, &missing) {
		return LaunchData{}, err
	}
	if err := recordLegacyMappingMissing(ctx, q, ticketID, claimID, missing.Reason); err != nil {
		return LaunchData{}, err
	}
	return LaunchData{}, err
}

// PreviewLegacyLaunch builds the neutral launch of the ticket without a claim
// and writes nothing: a missing mapping comes back only as
// *MappingMissingError. It is the preview of the data before queueing, with no
// launch to mark as failed.
func PreviewLegacyLaunch(ctx context.Context, q *db.Queries, ticketID int64) (LaunchData, error) {
	return buildLegacyLaunch(ctx, q, ticketID)
}

// buildLegacyLaunch reads the ticket and mounts the neutral launch, refusing a
// missing de-para with *MappingMissingError. It never writes.
func buildLegacyLaunch(ctx context.Context, q *db.Queries, ticketID int64) (LaunchData, error) {
	row, err := q.GetLegacyLaunchTicket(ctx, ticketID)
	if err != nil {
		return LaunchData{}, fmt.Errorf("get legacy launch ticket: %w", err)
	}
	modules, err := q.ListTicketModulesForLegacy(ctx, ticketID)
	if err != nil {
		return LaunchData{}, fmt.Errorf("list ticket modules for the legacy launch: %w", err)
	}

	refuse := func(reason string) (LaunchData, error) {
		return LaunchData{}, &MappingMissingError{Reason: reason}
	}

	if len(modules) == 0 {
		return refuse("Chamado sem módulo.")
	}
	chosen := modules[0]
	if row.LegacyUser == nil {
		return refuse("Usuário não encontrado no legado: atendente " + row.ClosedByName)
	}
	if chosen.LegacySystem == nil {
		return refuse("Módulo não configurado: " + chosen.Name + " sem Sistema no legado")
	}
	sector := chosen.LegacySector
	if sector == nil {
		sector = row.LegacySector
	}
	if sector == nil {
		return refuse("Setor não configurado: " + chosen.Name + " e " + row.SectorName + " sem Setor no legado")
	}
	if row.LegacyCode == nil {
		return refuse("Órgão sem Código no legado: " + row.OrganizationName)
	}

	first, err := firstInboundBody(ctx, q, ticketID)
	if err != nil {
		return LaunchData{}, err
	}
	var finishedAt time.Time
	if row.EndedAt != nil {
		finishedAt = *row.EndedAt
	}
	return LaunchData{
		Protocol:    row.Protocol,
		FinishedAt:  finishedAt,
		ContactName: row.ContactName,
		ClientCode:  *row.LegacyCode,
		Sector:      *sector,
		User:        *row.LegacyUser,
		System:      *chosen.LegacySystem,
		Request:     legacyRequest(optional(row.Subject), first, row.Protocol, modules),
		Solution:    optional(row.Resolution),
	}, nil
}

// recordLegacyMappingMissing marks the claimed launch as failed for a missing
// mapping, without a next attempt: it waits for the Tentar de novo. A claim
// that vanished before this write — expired and released as an unknown result
// — comes back as ErrLegacyLaunchClaimLost.
func recordLegacyMappingMissing(ctx context.Context, q *db.Queries, ticketID int64, claimID pgtype.UUID, reason string) error {
	_, err := q.RecordLegacyLaunchFailed(ctx, db.RecordLegacyLaunchFailedParams{
		ErrorKind:     db.NullLegacyLaunchError{LegacyLaunchError: db.LegacyLaunchErrorMappingMissing, Valid: true},
		ErrorReason:   &reason,
		NextAttemptAt: nil,
		TicketID:      ticketID,
		ClaimID:       claimID,
	})
	if errors.Is(err, pgx.ErrNoRows) {
		return ErrLegacyLaunchClaimLost
	}
	if err != nil {
		return fmt.Errorf("record missing mapping: %w", err)
	}
	return nil
}

// firstInboundBody returns the body of the first received message of the
// ticket, or nil when the ticket has no conversation (the phone registration).
func firstInboundBody(ctx context.Context, q *db.Queries, ticketID int64) (*string, error) {
	body, err := q.GetFirstInboundMessageBody(ctx, ticketID)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, nil
	}
	if err != nil {
		return nil, fmt.Errorf("get first inbound message: %w", err)
	}
	return body, nil
}

// legacyRequest mounts the Solicitação: the subject, a blank line, the first
// message received from the contact when there is one, the protocol line and,
// with more than one module, the line of the others in the same alphabetical
// order. The agent messages never enter it, and the phone registration has no
// message line.
func legacyRequest(subject string, first *string, protocol string, modules []db.ListTicketModulesForLegacyRow) string {
	lines := []string{subject, ""}
	if first != nil && strings.TrimSpace(*first) != "" {
		lines = append(lines, *first)
	}
	lines = append(lines, "Protocolo XET: "+protocol)
	if len(modules) > 1 {
		names := make([]string, 0, len(modules)-1)
		for _, module := range modules[1:] {
			names = append(names, module.Name)
		}
		lines = append(lines, "Outros módulos: "+strings.Join(names, ", "))
	}
	return strings.Join(lines, "\n")
}

func optional(value *string) string {
	if value == nil {
		return ""
	}
	return *value
}
