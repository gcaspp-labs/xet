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

type LaunchData struct {
	Protocol       string    `json:"protocol"`
	FinishedAt     time.Time `json:"finishedAt"`
	ContactName    string    `json:"contactName"`
	ClientCode     string    `json:"clientCode"`
	Sector         string    `json:"sector"`
	User           string    `json:"user"`
	System         string    `json:"system"`
	Request        string    `json:"request"`
	Solution       string    `json:"solution"`
	Classification string    `json:"classification"`
}

type MappingMissingError struct {
	Reason string
}

func (e *MappingMissingError) Error() string {
	return e.Reason
}

func EnqueueLegacyLaunch(ctx context.Context, q *db.Queries, ticketID int64) error {
	if _, err := q.EnqueueLegacyLaunch(ctx, ticketID); err != nil {
		return fmt.Errorf("enqueue legacy launch: %w", err)
	}
	return nil
}

var ErrLegacyLaunchClaimLost = errors.New("legacy launch claim lost")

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

func PreviewLegacyLaunch(ctx context.Context, q *db.Queries, ticketID int64) (LaunchData, error) {
	return buildLegacyLaunch(ctx, q, ticketID)
}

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
	classification := ""
	if row.ClassificationName != nil {
		if row.LegacyClassification == nil {
			return refuse("Classificação sem Classificação no legado: " + *row.ClassificationName)
		}
		classification = *row.LegacyClassification
	}

	var finishedAt time.Time
	if row.EndedAt != nil {
		finishedAt = *row.EndedAt
	}
	return LaunchData{
		Protocol:       row.Protocol,
		FinishedAt:     finishedAt,
		ContactName:    row.ContactName,
		ClientCode:     *row.LegacyCode,
		Sector:         *sector,
		User:           *row.LegacyUser,
		System:         *chosen.LegacySystem,
		Request:        legacyRequest(optional(row.Subject), row.Protocol),
		Solution:       optional(row.Resolution),
		Classification: classification,
	}, nil
}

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

func legacyRequest(subject string, protocol string) string {
	return strings.Join([]string{subject, "", "Protocolo: " + protocol}, "\n")
}

func optional(value *string) string {
	if value == nil {
		return ""
	}
	return *value
}
