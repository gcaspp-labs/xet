package sectors

import (
	"context"
	"errors"
	"fmt"
	"strings"

	"github.com/go-playground/validator/v10"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/gcaspp-labs/xet/backend/internal/core/audit"
	"github.com/gcaspp-labs/xet/backend/internal/db"
	"github.com/gcaspp-labs/xet/backend/internal/platform/nullable"
)

const DefaultProvider = "whatsmeow"

var (
	ErrNotFound            = errors.New("sector not found")
	ErrInvalidName         = errors.New("invalid name")
	ErrNameTaken           = errors.New("sector name already in use")
	ErrInvalidEmail        = errors.New("invalid email")
	ErrEmailTaken          = errors.New("sector email already in use")
	ErrModuleNotFound      = errors.New("module not found")
	ErrModuleNameTaken     = errors.New("module name already in use in the sector")
	ErrInvalidLegacy       = errors.New("legacy sector is blank")
	ErrInvalidSystem       = errors.New("legacy system is blank")
	ErrInvalidModuleSector = errors.New("module legacy sector is blank")
)

var validate = validator.New()

type Service struct {
	pool *pgxpool.Pool
	q    *db.Queries
}

func NewService(pool *pgxpool.Pool) *Service {
	return &Service{pool: pool, q: db.New(pool)}
}

type SectorInput struct {
	Name         string
	Email        string
	LegacySector string
}

func (in SectorInput) normalize() (SectorInput, error) {
	in.Name = strings.TrimSpace(in.Name)
	if in.Name == "" {
		return in, ErrInvalidName
	}
	in.Email = strings.TrimSpace(in.Email)
	if in.Email != "" && validate.Var(in.Email, "email") != nil {
		return in, ErrInvalidEmail
	}
	legacySector, err := nullable.Trimmed(in.LegacySector, ErrInvalidLegacy)
	if err != nil {
		return in, err
	}
	in.LegacySector = ""
	if legacySector != nil {
		in.LegacySector = *legacySector
	}
	return in, nil
}

func (in SectorInput) email() *string {
	return nullable.String(in.Email)
}

func (in SectorInput) legacySector() *string {
	return nullable.String(in.LegacySector)
}

func (s *Service) List(ctx context.Context) ([]db.Sector, error) {
	sectors, err := s.q.ListSectors(ctx)
	if err != nil {
		return nil, fmt.Errorf("list sectors: %w", err)
	}
	return sectors, nil
}

func (s *Service) Get(ctx context.Context, id int64) (db.Sector, error) {
	sector, err := s.q.GetSector(ctx, id)
	if errors.Is(err, pgx.ErrNoRows) {
		return db.Sector{}, ErrNotFound
	}
	if err != nil {
		return db.Sector{}, fmt.Errorf("get sector: %w", err)
	}
	return sector, nil
}

func (s *Service) Create(ctx context.Context, actorID int64, in SectorInput) (db.Sector, error) {
	in, err := in.normalize()
	if err != nil {
		return db.Sector{}, err
	}

	var sector db.Sector
	err = pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) error {
		q := s.q.WithTx(tx)
		sector, err = q.CreateSector(ctx, db.CreateSectorParams{
			Name: in.Name, Email: in.email(), Provider: DefaultProvider, LegacySector: in.legacySector(),
		})
		if err != nil {
			return sectorError("create sector", err)
		}
		changes := audit.Changes{}
		changes.Set("name", nil, sector.Name)
		changes.Set("email", nil, sector.Email)
		changes.Set("provider", nil, sector.Provider)
		changes.Set("legacy_sector", nil, sector.LegacySector)
		return record(ctx, q, "sector", sector.ID, "sector_created", &actorID, changes)
	})
	if err != nil {
		return db.Sector{}, err
	}
	return sector, nil
}

func (s *Service) Update(ctx context.Context, actorID, id int64, in SectorInput) (db.Sector, error) {
	in, err := in.normalize()
	if err != nil {
		return db.Sector{}, err
	}

	var sector db.Sector
	err = pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) error {
		q := s.q.WithTx(tx)
		before, err := q.GetSectorForUpdate(ctx, id)
		if errors.Is(err, pgx.ErrNoRows) {
			return ErrNotFound
		}
		if err != nil {
			return fmt.Errorf("get sector: %w", err)
		}
		changes := audit.Changes{}
		changes.Set("name", before.Name, in.Name)
		changes.Set("email", before.Email, in.email())
		changes.Set("legacy_sector", before.LegacySector, in.legacySector())
		if changes.Empty() {
			sector = before
			return nil
		}
		sector, err = q.UpdateSector(ctx, db.UpdateSectorParams{
			ID: id, Name: in.Name, Email: in.email(), LegacySector: in.legacySector(),
		})
		if err != nil {
			return sectorError("update sector", err)
		}
		return record(ctx, q, "sector", id, "sector_updated", &actorID, changes)
	})
	if err != nil {
		return db.Sector{}, err
	}
	return sector, nil
}

func (s *Service) SetLegacySector(ctx context.Context, actorID, id int64, value string) (db.Sector, error) {
	legacy, err := nullable.Trimmed(value, ErrInvalidLegacy)
	if err != nil {
		return db.Sector{}, err
	}

	var sector db.Sector
	err = pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) error {
		q := s.q.WithTx(tx)
		before, err := q.GetSectorForUpdate(ctx, id)
		if errors.Is(err, pgx.ErrNoRows) {
			return ErrNotFound
		}
		if err != nil {
			return fmt.Errorf("get sector: %w", err)
		}
		changes := audit.Changes{}
		changes.Set("legacy_sector", before.LegacySector, legacy)
		if changes.Empty() {
			sector = before
			return nil
		}
		sector, err = q.SetSectorLegacySector(ctx, db.SetSectorLegacySectorParams{ID: id, LegacySector: legacy})
		if err != nil {
			return sectorError("set sector legacy sector", err)
		}
		return record(ctx, q, "sector", id, "sector_updated", &actorID, changes)
	})
	if err != nil {
		return db.Sector{}, err
	}
	return sector, nil
}

type ModuleInput struct {
	Name   string
	Active bool
}

func (s *Service) ListModules(ctx context.Context, sectorID int64) ([]db.Module, error) {
	modules, err := s.q.ListModules(ctx, sectorID)
	if err != nil {
		return nil, fmt.Errorf("list modules: %w", err)
	}
	return modules, nil
}

func (s *Service) ListActiveModules(ctx context.Context, sectorID int64) ([]db.Module, error) {
	modules, err := s.q.ListActiveModules(ctx, sectorID)
	if err != nil {
		return nil, fmt.Errorf("list active modules: %w", err)
	}
	return modules, nil
}

func (s *Service) CreateModule(ctx context.Context, actorID, sectorID int64, name string) (db.Module, error) {
	name = strings.TrimSpace(name)
	if name == "" {
		return db.Module{}, ErrInvalidName
	}

	var module db.Module
	err := pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) error {
		q := s.q.WithTx(tx)
		var err error
		module, err = q.CreateModule(ctx, db.CreateModuleParams{SectorID: sectorID, Name: name})
		if err != nil {
			return moduleError("create module", err)
		}
		changes := audit.Changes{}
		changes.Set("sector_id", nil, module.SectorID)
		changes.Set("name", nil, module.Name)
		return record(ctx, q, "module", module.ID, "module_created", &actorID, changes)
	})
	if err != nil {
		return db.Module{}, err
	}
	return module, nil
}

func (s *Service) UpdateModule(ctx context.Context, actorID, sectorID, id int64, in ModuleInput) (db.Module, error) {
	in.Name = strings.TrimSpace(in.Name)
	if in.Name == "" {
		return db.Module{}, ErrInvalidName
	}

	var module db.Module
	err := pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) error {
		q := s.q.WithTx(tx)
		before, err := q.GetModuleForUpdate(ctx, db.GetModuleForUpdateParams{ID: id, SectorID: sectorID})
		if errors.Is(err, pgx.ErrNoRows) {
			return ErrModuleNotFound
		}
		if err != nil {
			return fmt.Errorf("get module: %w", err)
		}
		changes := audit.Changes{}
		changes.Set("name", before.Name, in.Name)
		changes.Set("active", before.Active, in.Active)
		if changes.Empty() {
			module = before
			return nil
		}
		module, err = q.UpdateModule(ctx, db.UpdateModuleParams{ID: id, Name: in.Name, Active: in.Active})
		if err != nil {
			return moduleError("update module", err)
		}
		return record(ctx, q, "module", id, "module_updated", &actorID, changes)
	})
	if err != nil {
		return db.Module{}, err
	}
	return module, nil
}

type moduleLegacyField struct {
	column   string
	blank    error
	previous func(db.Module) *string
	write    func(context.Context, *db.Queries, int64, int64, *string) (db.Module, error)
}

var (
	moduleLegacySystem = moduleLegacyField{
		column:   "legacy_system",
		blank:    ErrInvalidSystem,
		previous: func(m db.Module) *string { return m.LegacySystem },
		write: func(ctx context.Context, q *db.Queries, sectorID, id int64, value *string) (db.Module, error) {
			return q.SetModuleLegacySystem(ctx, db.SetModuleLegacySystemParams{
				LegacySystem: value, SectorID: sectorID, ID: id,
			})
		},
	}
	moduleLegacySector = moduleLegacyField{
		column:   "legacy_sector",
		blank:    ErrInvalidModuleSector,
		previous: func(m db.Module) *string { return m.LegacySector },
		write: func(ctx context.Context, q *db.Queries, sectorID, id int64, value *string) (db.Module, error) {
			return q.SetModuleLegacySector(ctx, db.SetModuleLegacySectorParams{
				LegacySector: value, SectorID: sectorID, ID: id,
			})
		},
	}
)

func (s *Service) SetModuleLegacySystem(ctx context.Context, actorID, sectorID, id int64, value string) (db.Module, error) {
	return s.setModuleLegacy(ctx, actorID, sectorID, id, moduleLegacySystem, value)
}

func (s *Service) SetModuleLegacySector(ctx context.Context, actorID, sectorID, id int64, value string) (db.Module, error) {
	return s.setModuleLegacy(ctx, actorID, sectorID, id, moduleLegacySector, value)
}

func (s *Service) setModuleLegacy(ctx context.Context, actorID, sectorID, id int64, field moduleLegacyField, value string) (db.Module, error) {
	legacy, err := nullable.Trimmed(value, field.blank)
	if err != nil {
		return db.Module{}, err
	}

	var module db.Module
	err = pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) error {
		q := s.q.WithTx(tx)
		before, err := q.GetModuleForUpdate(ctx, db.GetModuleForUpdateParams{ID: id, SectorID: sectorID})
		if errors.Is(err, pgx.ErrNoRows) {
			return ErrModuleNotFound
		}
		if err != nil {
			return fmt.Errorf("get module: %w", err)
		}
		changes := audit.Changes{}
		changes.Set(field.column, field.previous(before), legacy)
		if changes.Empty() {
			module = before
			return nil
		}
		module, err = field.write(ctx, q, sectorID, id, legacy)
		if err != nil {
			return moduleError("set module legacy field", err)
		}
		return record(ctx, q, "module", id, "module_updated", &actorID, changes)
	})
	if err != nil {
		return db.Module{}, err
	}
	return module, nil
}

func record(ctx context.Context, q *db.Queries, entityType string, entityID int64, action string, actorID *int64, changes audit.Changes) error {
	raw, err := changes.JSON()
	if err != nil {
		return err
	}
	if err := q.CreateAuditLog(ctx, db.CreateAuditLogParams{
		EntityType: entityType,
		EntityID:   entityID,
		Action:     action,
		ActorID:    actorID,
		Changes:    raw,
	}); err != nil {
		return fmt.Errorf("audit: %w", err)
	}
	return nil
}

func sectorError(op string, err error) error {
	var pgErr *pgconn.PgError
	if errors.As(err, &pgErr) {
		switch pgErr.ConstraintName {
		case "sectors_name_key":
			return ErrNameTaken
		case "sectors_email_key":
			return ErrEmailTaken
		}
	}
	return fmt.Errorf("%s: %w", op, err)
}

func moduleError(op string, err error) error {
	var pgErr *pgconn.PgError
	if errors.As(err, &pgErr) {
		switch pgErr.ConstraintName {
		case "modules_sector_id_name_key":
			return ErrModuleNameTaken
		case "modules_sector_id_fkey":
			return ErrNotFound
		}
	}
	return fmt.Errorf("%s: %w", op, err)
}
