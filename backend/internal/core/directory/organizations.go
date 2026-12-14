package directory

import (
	"context"
	"errors"
	"fmt"
	"strings"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"

	"github.com/gcaspp-labs/xet/backend/internal/core/audit"
	"github.com/gcaspp-labs/xet/backend/internal/db"
	"github.com/gcaspp-labs/xet/backend/internal/platform/nullable"
	"github.com/gcaspp-labs/xet/backend/internal/platform/paging"
)

type Organization = db.GetOrganizationRow

type OrganizationInput struct {
	Name           string
	CNPJ           string
	MunicipalityID int64
	LegacyCode     string
}

func (in OrganizationInput) normalize() (string, *string, *string, error) {
	name := strings.TrimSpace(in.Name)
	if name == "" {
		return "", nil, nil, ErrInvalidName
	}
	if in.MunicipalityID == 0 {
		return "", nil, nil, ErrMunicipalityRequired
	}
	legacyCode, err := nullable.Trimmed(in.LegacyCode, ErrInvalidLegacy)
	if err != nil {
		return "", nil, nil, err
	}
	if strings.TrimSpace(in.CNPJ) == "" {
		return name, nil, legacyCode, nil
	}
	cnpj, err := NormalizeCNPJ(in.CNPJ)
	if err != nil {
		return "", nil, nil, err
	}
	return name, &cnpj, legacyCode, nil
}

func (s *Service) ListMunicipalities(ctx context.Context) ([]db.ListMunicipalitiesRow, error) {
	rows, err := s.q.ListMunicipalities(ctx)
	if err != nil {
		return nil, fmt.Errorf("list municipalities: %w", err)
	}
	return rows, nil
}

func (s *Service) ListMunicipalitiesWithOrganizations(ctx context.Context) ([]db.ListMunicipalitiesWithOrganizationsRow, error) {
	rows, err := s.q.ListMunicipalitiesWithOrganizations(ctx)
	if err != nil {
		return nil, fmt.Errorf("list municipalities with organizations: %w", err)
	}
	return rows, nil
}

const (
	SortOrganizationName = "name"
	SortMunicipality     = "municipality"
	SortCNPJ             = "cnpj"
)

var OrganizationSortColumns = []string{SortOrganizationName, SortMunicipality, SortCNPJ}

type OrganizationFilter struct {
	Query           string
	Name            string
	CNPJ            string
	MunicipalityIDs []int64
}

func trimmedOrNil(raw string) *string {
	if text := strings.TrimSpace(raw); text != "" {
		return &text
	}
	return nil
}

func cnpjFilterPattern(raw string) *string {
	text := strings.TrimSpace(raw)
	if text == "" {
		return nil
	}
	if stripped := cnpjFormatting.Replace(text); stripped != "" {
		text = stripped
	}
	return &text
}

func (s *Service) SearchOrganizations(ctx context.Context, filter OrganizationFilter, page paging.Request) ([]Organization, int64, paging.Request, error) {
	p := newOrganizationSearchPatterns(filter.Query)
	nameFilter, cnpjFilter := trimmedOrNil(filter.Name), cnpjFilterPattern(filter.CNPJ)
	total, err := s.q.CountOrganizations(ctx, db.CountOrganizationsParams{
		NamePatterns:    p.names,
		CnpjPatterns:    p.cnpjs,
		NameFilter:      nameFilter,
		CnpjFilter:      cnpjFilter,
		MunicipalityIds: filter.MunicipalityIDs,
	})
	if err != nil {
		return nil, 0, page, fmt.Errorf("count organizations: %w", err)
	}
	page = page.Clamp(total)
	rows, err := s.q.SearchOrganizations(ctx, db.SearchOrganizationsParams{
		NamePatterns:    p.names,
		CnpjPatterns:    p.cnpjs,
		NameFilter:      nameFilter,
		CnpjFilter:      cnpjFilter,
		MunicipalityIds: filter.MunicipalityIDs,
		SortColumn:      page.Sort,
		Descending:      page.Descending,
		PageOffset:      page.Offset(),
		PageSize:        int32(page.Size()),
	})
	if err != nil {
		return nil, 0, page, fmt.Errorf("search organizations: %w", err)
	}
	orgs := make([]Organization, len(rows))
	for i, r := range rows {
		orgs[i] = Organization(r)
	}
	return orgs, total, page, nil
}

func organizationConstraintError(op string, err error) error {
	var pgErr *pgconn.PgError
	if errors.As(err, &pgErr) {
		switch pgErr.ConstraintName {
		case "organizations_cnpj_key":
			return ErrCNPJTaken
		case "organizations_cnpj_check":
			return ErrInvalidCNPJ
		case "organizations_municipality_name_key":
			return ErrOrganizationNameTaken
		case "organizations_municipality_id_fkey":
			return ErrMunicipalityNotFound
		case "organizations_name_check":
			return ErrInvalidName
		}
	}
	return fmt.Errorf("%s: %w", op, err)
}

func (s *Service) CreateOrganization(ctx context.Context, actorID int64, in OrganizationInput) (Organization, error) {
	name, cnpj, legacyCode, err := in.normalize()
	if err != nil {
		return Organization{}, err
	}

	var org Organization
	err = pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) error {
		q := s.q.WithTx(tx)
		created, err := q.CreateOrganization(ctx, db.CreateOrganizationParams{
			Name: name, Cnpj: cnpj, MunicipalityID: in.MunicipalityID, LegacyCode: legacyCode,
		})
		if err != nil {
			return organizationConstraintError("create organization", err)
		}
		changes := audit.Changes{}
		changes.Set("name", nil, created.Name)
		changes.Set("cnpj", nil, created.Cnpj)
		changes.Set("municipality_id", nil, created.MunicipalityID)
		changes.Set("legacy_code", nil, created.LegacyCode)
		if err := record(ctx, q, created.ID, "organization_created", actorID, changes); err != nil {
			return err
		}
		org, err = getOrganization(ctx, q, created.ID)
		return err
	})
	if err != nil {
		return Organization{}, err
	}
	return org, nil
}

func (s *Service) UpdateOrganization(ctx context.Context, actorID, id int64, in OrganizationInput) (Organization, error) {
	name, cnpj, legacyCode, err := in.normalize()
	if err != nil {
		return Organization{}, err
	}

	var org Organization
	err = pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) error {
		q := s.q.WithTx(tx)
		before, err := q.GetOrganizationForUpdate(ctx, id)
		if errors.Is(err, pgx.ErrNoRows) {
			return ErrOrganizationNotFound
		}
		if err != nil {
			return fmt.Errorf("get organization: %w", err)
		}
		changes := audit.Changes{}
		changes.Set("name", before.Name, name)
		changes.Set("cnpj", before.Cnpj, cnpj)
		changes.Set("municipality_id", before.MunicipalityID, in.MunicipalityID)
		changes.Set("legacy_code", before.LegacyCode, legacyCode)
		if !changes.Empty() {
			_, err = q.UpdateOrganization(ctx, db.UpdateOrganizationParams{
				ID: id, Name: name, Cnpj: cnpj, MunicipalityID: in.MunicipalityID, LegacyCode: legacyCode,
			})
			if err != nil {
				return organizationConstraintError("update organization", err)
			}
			if err := record(ctx, q, id, "organization_updated", actorID, changes); err != nil {
				return err
			}
		}
		org, err = getOrganization(ctx, q, id)
		return err
	})
	if err != nil {
		return Organization{}, err
	}
	return org, nil
}

func (s *Service) GetOrganization(ctx context.Context, id int64) (Organization, error) {
	org, err := s.q.GetOrganization(ctx, id)
	if errors.Is(err, pgx.ErrNoRows) {
		return Organization{}, ErrOrganizationNotFound
	}
	if err != nil {
		return Organization{}, fmt.Errorf("get organization: %w", err)
	}
	return org, nil
}

func getOrganization(ctx context.Context, q *db.Queries, id int64) (Organization, error) {
	org, err := q.GetOrganization(ctx, id)
	if err != nil {
		return Organization{}, fmt.Errorf("get organization: %w", err)
	}
	return org, nil
}

func record(ctx context.Context, q *db.Queries, orgID int64, action string, actorID int64, changes audit.Changes) error {
	raw, err := changes.JSON()
	if err != nil {
		return err
	}
	if err := q.CreateAuditLog(ctx, db.CreateAuditLogParams{
		EntityType: "organization",
		EntityID:   orgID,
		Action:     action,
		ActorID:    &actorID,
		Changes:    raw,
	}); err != nil {
		return fmt.Errorf("audit: %w", err)
	}
	return nil
}
