// Package directory manages the people served (contacts) and the
// organizations they belong to.
package directory

import (
	"errors"
	"fmt"
	"net/http"

	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/gcaspp-labs/xet/backend/internal/db"
)

var (
	ErrInvalidName           = errors.New("invalid name")
	ErrInvalidPhone          = errors.New("invalid phone")
	ErrInvalidCNPJ           = errors.New("invalid cnpj")
	ErrCNPJTaken             = errors.New("cnpj already in use")
	ErrOrganizationNameTaken = errors.New("organization name already in use in the municipality")
	ErrMunicipalityRequired  = errors.New("municipality required")
	ErrMunicipalityNotFound  = errors.New("municipality not found")
	ErrPhoneTaken            = errors.New("phone already in use")
	ErrOrganizationNotFound  = errors.New("organization not found")
	ErrOrganizationRequired  = errors.New("organization required")
	ErrContactNotFound       = errors.New("contact not found")
	ErrContactRegistered     = errors.New("contact already registered")
	ErrSectorRequired        = errors.New("sector required")
	ErrInvalidSector         = errors.New("invalid sector")
	ErrSectorNotAllowed      = errors.New("sector not allowed")
	ErrInvalidModules        = errors.New("invalid modules")
	ErrOneModulePerSector    = errors.New("one module per sector")
	ErrCNPJNotFound          = errors.New("cnpj not found by the lookup")
	ErrCNPJLookupUnavailable = errors.New("cnpj lookup unavailable")
)

type Service struct {
	pool       *pgxpool.Pool
	q          *db.Queries
	cnpjAPIURL string
	cnpjClient *http.Client
}

// NewService creates the service; cnpjAPIURL is the base URL of the CNPJ lookup API.
func NewService(pool *pgxpool.Pool, cnpjAPIURL string) *Service {
	return &Service{
		pool: pool, q: db.New(pool),
		cnpjAPIURL: cnpjAPIURL, cnpjClient: &http.Client{Timeout: cnpjLookupTimeout},
	}
}

// ConstraintError converts constraint violations into domain errors.
func ConstraintError(op string, err error) error {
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
		case "contacts_phone_key":
			return ErrPhoneTaken
		case "contacts_phone_check":
			return ErrInvalidPhone
		case "contacts_organization_id_fkey":
			return ErrOrganizationNotFound
		case "contacts_registered_organization":
			return ErrOrganizationRequired
		case "organizations_name_check", "contacts_name_check":
			return ErrInvalidName
		case "contact_modules_contact_id_sector_id_key":
			return ErrOneModulePerSector
		case "contact_modules_module_sector_fkey", "contact_modules_contact_sector_fkey":
			return ErrInvalidModules
		}
	}
	return fmt.Errorf("%s: %w", op, err)
}
