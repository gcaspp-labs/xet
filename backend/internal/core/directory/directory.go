// Package directory manages the people served (contacts) and the
// organizations they belong to.
package directory

import (
	"errors"
	"net/http"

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
	ErrInvalidLegacy         = errors.New("legacy value is blank")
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
