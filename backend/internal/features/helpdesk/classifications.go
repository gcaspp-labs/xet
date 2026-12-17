package helpdesk

import (
	"context"
	"errors"
	"fmt"
	"strings"

	"github.com/jackc/pgx/v5"

	"github.com/gcaspp-labs/xet/backend/internal/core/audit"
	"github.com/gcaspp-labs/xet/backend/internal/db"
	"github.com/gcaspp-labs/xet/backend/internal/platform/nullable"
	"github.com/gcaspp-labs/xet/backend/internal/platform/paging"
)

type Classification struct {
	db.Classification
	SectorName string
}

const (
	SortClassificationName   = "name"
	SortClassificationLegacy = "legacy"
	SortClassificationActive = "active"
	SortClassificationSector = "sector"
)

var ClassificationSortColumns = []string{
	SortClassificationName, SortClassificationLegacy, SortClassificationActive, SortClassificationSector,
}

const ClassificationDefaultPageSize = 10

type ClassificationFilter struct {
	Query     string
	Name      string
	Legacy    string
	SectorIDs []int64
	Active    []bool
}

// validateSectorClassification requires an active classification of the sector.
// keepInactiveID allows keeping an inactive classification that is already on
// the ticket (used by Correção).
func validateSectorClassification(ctx context.Context, q *db.Queries, sectorID int64, id, keepInactiveID *int64) error {
	if id == nil {
		return nil
	}
	c, err := q.GetClassificationForShare(ctx, *id)
	if errors.Is(err, pgx.ErrNoRows) {
		return ErrInvalidClosingClassification
	}
	if err != nil {
		return fmt.Errorf("get classification: %w", err)
	}
	if c.SectorID != sectorID || (!c.Active && (keepInactiveID == nil || *keepInactiveID != c.ID)) {
		return ErrInvalidClosingClassification
	}
	return nil
}

func validateClosingClassification(ctx context.Context, q *db.Queries, sectorID int64, id *int64) error {
	return validateSectorClassification(ctx, q, sectorID, id, nil)
}

// closingClassificationError turns the composite FK fallback on the closing
// write into ErrInvalidClosingClassification.
func closingClassificationError(err error) error {
	if isConstraint(err, "tickets_classification_sector_fkey") {
		return ErrInvalidClosingClassification
	}
	return err
}

func (s *Service) ActiveClassifications(ctx context.Context, sectorID int64) ([]db.Classification, error) {
	rows, err := s.q.ListActiveClassifications(ctx, sectorID)
	if err != nil {
		return nil, fmt.Errorf("list active classifications: %w", err)
	}
	return rows, nil
}

func (s *Service) GetClassification(ctx context.Context, id int64) (Classification, error) {
	row, err := s.q.GetClassification(ctx, id)
	if errors.Is(err, pgx.ErrNoRows) {
		return Classification{}, ErrClassificationNotFound
	}
	if err != nil {
		return Classification{}, fmt.Errorf("get classification: %w", err)
	}
	return classificationWithSector(ctx, s.q, row)
}

func (s *Service) SearchClassifications(ctx context.Context, filter ClassificationFilter, page paging.Request) ([]Classification, int64, paging.Request, error) {
	params := db.CountClassificationsParams{
		SectorIds:     filter.SectorIDs,
		ActiveValues:  filter.Active,
		NamePattern:   searchPattern(filter.Name),
		LegacyPattern: searchPattern(filter.Legacy),
		SearchPattern: searchPattern(filter.Query),
	}
	total, err := s.q.CountClassifications(ctx, params)
	if err != nil {
		return nil, 0, page, fmt.Errorf("count classifications: %w", err)
	}
	page = page.Clamp(total)
	rows, err := s.q.SearchClassifications(ctx, db.SearchClassificationsParams{
		SectorIds:     params.SectorIds,
		ActiveValues:  params.ActiveValues,
		NamePattern:   params.NamePattern,
		LegacyPattern: params.LegacyPattern,
		SearchPattern: params.SearchPattern,
		SortColumn:    page.Sort,
		Descending:    page.Descending,
		PageOffset:    page.Offset(),
		PageSize:      int32(page.Size()), //nolint:gosec // the page size comes from the allowed sizes
	})
	if err != nil {
		return nil, 0, page, fmt.Errorf("search classifications: %w", err)
	}
	out := make([]Classification, len(rows))
	for i, row := range rows {
		out[i] = Classification{Classification: row.Classification, SectorName: row.SectorName}
	}
	return out, total, page, nil
}

func normalizeClassification(name, legacy string) (string, *string, error) {
	name = strings.TrimSpace(name)
	if name == "" {
		return "", nil, ErrInvalidClassification
	}
	legacyClassification, err := nullable.Trimmed(legacy, ErrInvalidLegacyClassification)
	if err != nil {
		return "", nil, err
	}
	return name, legacyClassification, nil
}

func (s *Service) CreateClassification(ctx context.Context, actorID, sectorID int64, name, legacy string) (Classification, error) {
	name, legacyClassification, err := normalizeClassification(name, legacy)
	if err != nil {
		return Classification{}, err
	}

	var classification Classification
	err = pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) error {
		q := s.q.WithTx(tx)
		sector, err := q.GetSector(ctx, sectorID)
		if errors.Is(err, pgx.ErrNoRows) {
			return ErrSectorNotFound
		}
		if err != nil {
			return fmt.Errorf("get sector: %w", err)
		}
		created, err := q.CreateClassification(ctx, db.CreateClassificationParams{
			SectorID: sectorID, Name: name, LegacyClassification: legacyClassification,
		})
		if err != nil {
			return classificationError("create classification", err)
		}
		changes := audit.Changes{}
		changes.Set("sector_id", nil, created.SectorID)
		changes.Set("name", nil, created.Name)
		changes.Set("legacy_classification", nil, created.LegacyClassification)
		changes.Set("active", nil, created.Active)
		if err := recordClassification(ctx, q, created.ID, "classification_created", actorID, changes); err != nil {
			return err
		}
		classification = Classification{Classification: created, SectorName: sector.Name}
		return nil
	})
	if err != nil {
		return Classification{}, err
	}
	return classification, nil
}

func (s *Service) UpdateClassification(ctx context.Context, actorID, id int64, name, legacy string) (Classification, error) {
	name, legacyClassification, err := normalizeClassification(name, legacy)
	if err != nil {
		return Classification{}, err
	}

	var classification Classification
	err = pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) error {
		q := s.q.WithTx(tx)
		before, err := q.GetClassificationForUpdate(ctx, id)
		if errors.Is(err, pgx.ErrNoRows) {
			return ErrClassificationNotFound
		}
		if err != nil {
			return fmt.Errorf("get classification: %w", err)
		}
		if before.Name == name && sameLegacy(before.LegacyClassification, legacyClassification) {
			classification, err = classificationWithSector(ctx, q, before)
			return err
		}
		updated, err := q.UpdateClassification(ctx, db.UpdateClassificationParams{
			ID: id, Name: name, LegacyClassification: legacyClassification,
		})
		if err != nil {
			return classificationError("update classification", err)
		}
		changes := audit.Changes{}
		changes.Set("name", before.Name, updated.Name)
		changes.Set("legacy_classification", before.LegacyClassification, updated.LegacyClassification)
		if err := recordClassification(ctx, q, updated.ID, "classification_updated", actorID, changes); err != nil {
			return err
		}
		classification, err = classificationWithSector(ctx, q, updated)
		return err
	})
	if err != nil {
		return Classification{}, err
	}
	return classification, nil
}

func (s *Service) SetClassificationActive(ctx context.Context, actorID, id int64, active bool) (Classification, error) {
	var classification Classification
	err := pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) error {
		q := s.q.WithTx(tx)
		before, err := q.GetClassificationForUpdate(ctx, id)
		if errors.Is(err, pgx.ErrNoRows) {
			return ErrClassificationNotFound
		}
		if err != nil {
			return fmt.Errorf("get classification: %w", err)
		}
		if before.Active == active {
			classification, err = classificationWithSector(ctx, q, before)
			return err
		}
		updated, err := q.SetClassificationActive(ctx, db.SetClassificationActiveParams{Active: active, ID: id})
		if err != nil {
			return classificationError("set classification active", err)
		}
		changes := audit.Changes{}
		changes.Set("active", before.Active, updated.Active)
		if err := recordClassification(ctx, q, updated.ID, "classification_updated", actorID, changes); err != nil {
			return err
		}
		classification, err = classificationWithSector(ctx, q, updated)
		return err
	})
	if err != nil {
		return Classification{}, err
	}
	return classification, nil
}

func (s *Service) DeleteClassification(ctx context.Context, actorID, id int64) error {
	return pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) error {
		q := s.q.WithTx(tx)
		before, err := q.GetClassificationForUpdate(ctx, id)
		if errors.Is(err, pgx.ErrNoRows) {
			return ErrClassificationNotFound
		}
		if err != nil {
			return fmt.Errorf("get classification: %w", err)
		}
		used, err := q.CountTicketClassifications(ctx, &id)
		if err != nil {
			return fmt.Errorf("count classification tickets: %w", err)
		}
		if used > 0 {
			return ErrClassificationInUse
		}
		inHistory, err := q.CountClassificationCorrections(ctx, id)
		if err != nil {
			return fmt.Errorf("count classification corrections: %w", err)
		}
		if inHistory > 0 {
			return ErrClassificationInHistory
		}
		if err := q.DeleteClassification(ctx, id); err != nil {
			if isConstraint(err, "tickets_classification_sector_fkey") {
				return ErrClassificationInUse
			}
			return fmt.Errorf("delete classification: %w", err)
		}
		return recordClassification(ctx, q, id, "classification_deleted", actorID, audit.Changes{
			"sector_id":             {From: before.SectorID, To: nil},
			"name":                  {From: before.Name, To: nil},
			"legacy_classification": {From: before.LegacyClassification, To: nil},
			"active":                {From: before.Active, To: nil},
		})
	})
}

func classificationWithSector(ctx context.Context, q *db.Queries, classification db.Classification) (Classification, error) {
	sector, err := q.GetSector(ctx, classification.SectorID)
	if err != nil {
		return Classification{}, fmt.Errorf("get classification sector: %w", err)
	}
	return Classification{Classification: classification, SectorName: sector.Name}, nil
}

func sameLegacy(a, b *string) bool {
	if a == nil || b == nil {
		return a == nil && b == nil
	}
	return *a == *b
}

func recordClassification(ctx context.Context, q *db.Queries, classificationID int64, action string, actorID int64, changes audit.Changes) error {
	raw, err := changes.JSON()
	if err != nil {
		return err
	}
	if err := q.CreateAuditLog(ctx, db.CreateAuditLogParams{
		EntityType: "classification",
		EntityID:   classificationID,
		Action:     action,
		ActorID:    &actorID,
		Changes:    raw,
	}); err != nil {
		return fmt.Errorf("audit: %w", err)
	}
	return nil
}

func classificationError(op string, err error) error {
	switch {
	case isConstraint(err, "classifications_sector_name_key"):
		return ErrClassificationNameTaken
	case isConstraint(err, "classifications_sector_id_fkey"):
		return ErrSectorNotFound
	}
	return fmt.Errorf("%s: %w", op, err)
}
