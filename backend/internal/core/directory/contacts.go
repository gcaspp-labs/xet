package directory

import (
	"context"
	"errors"
	"fmt"
	"slices"
	"strings"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"

	"github.com/gcaspp-labs/xet/backend/internal/core/auth"
	"github.com/gcaspp-labs/xet/backend/internal/db"
	"github.com/gcaspp-labs/xet/backend/internal/platform/paging"
)

type Contact struct {
	db.Contact
	OrganizationName *string
	OrganizationCNPJ *string
	MunicipalityID   *int64
	MunicipalityName *string
	Sectors          []db.ListSectorsOfContactsRow
	Modules          []db.ListModulesOfContactsRow
}

type ContactInput struct {
	Name           string
	Phone          string
	OrganizationID int64
	SectorIDs      []int64
	ModuleIDs      []int64
}

func (in ContactInput) normalize() (ContactInput, error) {
	in.Name = strings.TrimSpace(in.Name)
	in.Phone = phoneFormatting.Replace(in.Phone)
	if in.Name == "" {
		return in, ErrInvalidName
	}
	if !phonePattern.MatchString(in.Phone) {
		return in, ErrInvalidPhone
	}
	if in.OrganizationID == 0 {
		return in, ErrOrganizationRequired
	}
	in.SectorIDs = sortedIDs(in.SectorIDs)
	in.ModuleIDs = sortedIDs(in.ModuleIDs)
	return in, nil
}

func nonNilIDs(ids []int64) []int64 {
	if ids == nil {
		return []int64{}
	}
	return ids
}

func sortedIDs(ids []int64) []int64 {
	ids = slices.Clone(ids)
	slices.Sort(ids)
	return slices.Compact(ids)
}

type ContactFilter struct {
	Query           string
	SectorIDs       []int64
	ModuleIDs       []int64
	MunicipalityIDs []int64
	OrganizationIDs []int64
	ReachableOnly   bool
}

const (
	SortContactName  = "name"
	SortOrganization = "organization"
)

var ContactSortColumns = []string{SortContactName, SortOrganization}

const ContactDefaultPageSize = 10

func (s *Service) SearchContacts(ctx context.Context, filter ContactFilter, page paging.Request) ([]Contact, int64, paging.Request, error) {
	p := newSearchPatterns(filter.Query)
	sectorIDs := nonNilIDs(filter.SectorIDs)
	moduleIDs := nonNilIDs(filter.ModuleIDs)
	municipalityIDs := nonNilIDs(filter.MunicipalityIDs)
	organizationIDs := nonNilIDs(filter.OrganizationIDs)
	total, err := s.q.CountContacts(ctx, db.CountContactsParams{
		NamePattern:     p.name,
		PhonePattern:    p.phone,
		CnpjPattern:     p.cnpj,
		SectorIds:       sectorIDs,
		ModuleIds:       moduleIDs,
		MunicipalityIds: municipalityIDs,
		OrganizationIds: organizationIDs,
		ReachableOnly:   filter.ReachableOnly,
	})
	if err != nil {
		return nil, 0, page, fmt.Errorf("count contacts: %w", err)
	}
	page = page.Clamp(total)
	rows, err := s.q.SearchContacts(ctx, db.SearchContactsParams{
		NamePattern:     p.name,
		PhonePattern:    p.phone,
		CnpjPattern:     p.cnpj,
		SectorIds:       sectorIDs,
		ModuleIds:       moduleIDs,
		MunicipalityIds: municipalityIDs,
		OrganizationIds: organizationIDs,
		ReachableOnly:   filter.ReachableOnly,
		SortColumn:      page.Sort,
		Descending:      page.Descending,
		PageOffset:      page.Offset(),
		PageSize:        int32(page.Size()), //nolint:gosec // the page size comes from the allowed sizes
	})
	if err != nil {
		return nil, 0, page, fmt.Errorf("search contacts: %w", err)
	}
	out := make([]Contact, len(rows))
	for i, r := range rows {
		out[i] = Contact{
			Contact: r.Contact, OrganizationName: r.OrganizationName, OrganizationCNPJ: r.OrganizationCnpj,
			MunicipalityID: r.MunicipalityID, MunicipalityName: r.MunicipalityName,
		}
	}
	if err := loadLinks(ctx, s.q, out); err != nil {
		return nil, 0, page, err
	}
	return out, total, page, nil
}

func (s *Service) GetContact(ctx context.Context, id int64) (Contact, error) {
	return getContact(ctx, s.q, id)
}

func ContactConstraintError(op string, err error) error {
	var pgErr *pgconn.PgError
	if errors.As(err, &pgErr) {
		switch pgErr.ConstraintName {
		case "contacts_phone_key":
			return ErrPhoneTaken
		case "contacts_phone_check":
			return ErrInvalidPhone
		case "contacts_organization_id_fkey":
			return ErrOrganizationNotFound
		case "contacts_registered_organization":
			return ErrOrganizationRequired
		case "contacts_name_check":
			return ErrInvalidName
		case "contact_modules_contact_id_sector_id_key":
			return ErrOneModulePerSector
		case "contact_modules_module_sector_fkey", "contact_modules_contact_sector_fkey":
			return ErrInvalidModules
		}
	}
	return fmt.Errorf("%s: %w", op, err)
}

func (s *Service) CreateContact(ctx context.Context, actor auth.User, in ContactInput) (Contact, error) {
	in, err := in.normalize()
	if err != nil {
		return Contact{}, err
	}

	var contact Contact
	err = pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) error {
		q := s.q.WithTx(tx)
		c, err := q.CreateContact(ctx, db.CreateContactParams{Name: in.Name, Phone: &in.Phone, OrganizationID: &in.OrganizationID})
		if err != nil {
			return ContactConstraintError("create contact", err)
		}
		if err := saveLinks(ctx, q, actor, c.ID, in); err != nil {
			return err
		}
		contact, err = getContact(ctx, q, c.ID)
		return err
	})
	if err != nil {
		return Contact{}, err
	}
	return contact, nil
}

func UpdateContact(ctx context.Context, q *db.Queries, actor auth.User, id int64, in ContactInput) (Contact, error) {
	in, err := in.normalize()
	if err != nil {
		return Contact{}, err
	}
	_, err = q.UpdateContact(ctx, db.UpdateContactParams{ID: id, Name: in.Name, Phone: &in.Phone, OrganizationID: &in.OrganizationID})
	if errors.Is(err, pgx.ErrNoRows) {
		return Contact{}, ErrContactNotFound
	}
	if err != nil {
		return Contact{}, ContactConstraintError("update contact", err)
	}
	if err := saveLinks(ctx, q, actor, id, in); err != nil {
		return Contact{}, err
	}
	return getContact(ctx, q, id)
}

func SetContactName(ctx context.Context, q *db.Queries, id int64, name string) (Contact, error) {
	name = strings.TrimSpace(name)
	if name == "" {
		return Contact{}, ErrInvalidName
	}
	_, err := q.SetUnregisteredContactName(ctx, db.SetUnregisteredContactNameParams{ID: id, Name: name})
	if errors.Is(err, pgx.ErrNoRows) {
		if _, err := getContact(ctx, q, id); err != nil {
			return Contact{}, err
		}
		return Contact{}, ErrContactRegistered
	}
	if err != nil {
		return Contact{}, fmt.Errorf("set contact name: %w", err)
	}
	return getContact(ctx, q, id)
}

func getContact(ctx context.Context, q *db.Queries, id int64) (Contact, error) {
	r, err := q.GetContactWithOrganization(ctx, id)
	if errors.Is(err, pgx.ErrNoRows) {
		return Contact{}, ErrContactNotFound
	}
	if err != nil {
		return Contact{}, fmt.Errorf("get contact: %w", err)
	}
	out := []Contact{{
		Contact: r.Contact, OrganizationName: r.OrganizationName, OrganizationCNPJ: r.OrganizationCnpj,
		MunicipalityID: r.MunicipalityID, MunicipalityName: r.MunicipalityName,
	}}
	if err := loadLinks(ctx, q, out); err != nil {
		return Contact{}, err
	}
	return out[0], nil
}
