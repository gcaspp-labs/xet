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

// Contact is a contact with its main organization, sectors and modules.
type Contact struct {
	db.Contact
	OrganizationName *string
	OrganizationCNPJ *string
	MunicipalityID   *int64
	MunicipalityName *string
	Sectors          []db.ListSectorsOfContactsRow
	Modules          []db.ListModulesOfContactsRow
}

// ContactInput holds the fields of the contact registration form.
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

func sortedIDs(ids []int64) []int64 {
	ids = slices.Clone(ids)
	slices.Sort(ids)
	return slices.Compact(ids)
}

// ContactFilter narrows the contact search; a zero sector, module, municipality
// or organization means all.
type ContactFilter struct {
	Query          string
	SectorID       int64
	ModuleID       int64
	MunicipalityID int64
	OrganizationID int64
}

// Columns the contact list sorts by: the contact name (the default) and the
// organization name.
const (
	SortContactName  = "name"
	SortOrganization = "organization"
)

// ContactSortColumns are the columns the contact list accepts in ?sort=.
var ContactSortColumns = []string{SortContactName, SortOrganization}

// SearchContacts finds a page of the contacts by the name of the contact,
// organization or municipality, phone or organization CNPJ, within the filter;
// an empty query lists them all. It returns the total the filter finds and the
// page actually returned: the last one when the request goes past it.
func (s *Service) SearchContacts(ctx context.Context, filter ContactFilter, page paging.Request) ([]Contact, int64, paging.Request, error) {
	p := newSearchPatterns(filter.Query)
	total, err := s.q.CountContacts(ctx, db.CountContactsParams{
		NamePattern:    p.name,
		PhonePattern:   p.phone,
		CnpjPattern:    p.cnpj,
		SectorID:       filter.SectorID,
		ModuleID:       filter.ModuleID,
		MunicipalityID: filter.MunicipalityID,
		OrganizationID: filter.OrganizationID,
	})
	if err != nil {
		return nil, 0, page, fmt.Errorf("count contacts: %w", err)
	}
	page = page.Clamp(total)
	rows, err := s.q.SearchContacts(ctx, db.SearchContactsParams{
		NamePattern:    p.name,
		PhonePattern:   p.phone,
		CnpjPattern:    p.cnpj,
		SectorID:       filter.SectorID,
		ModuleID:       filter.ModuleID,
		MunicipalityID: filter.MunicipalityID,
		OrganizationID: filter.OrganizationID,
		SortColumn:     page.Sort,
		Descending:     page.Descending,
		PageOffset:     page.Offset(),
		PageSize:       paging.PageSize,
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

// GetContact returns the contact with its organization, sectors and modules.
func (s *Service) GetContact(ctx context.Context, id int64) (Contact, error) {
	return getContact(ctx, s.q, id)
}

// ContactConstraintError converts contact constraint violations into domain
// errors. It is exported because the helpdesk import uses it.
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

// CreateContact registers a contact linked to an existing organization, with
// its sectors and modules.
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

// UpdateContact changes the contact data, sectors and modules and marks it as
// registered, inside the caller's transaction, so the ticket domain can
// complete the open tickets of the contact in the same commit.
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

// SetContactName saves only the name of an unregistered contact, which stays
// unregistered, inside the caller's transaction (spec.md, Órgãos e contatos). A
// registered contact is refused: it is edited through the registration form.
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
