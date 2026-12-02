package directory

import (
	"context"
	"fmt"
	"slices"

	"github.com/gcaspp-labs/xet/backend/internal/core/audit"
	"github.com/gcaspp-labs/xet/backend/internal/core/auth"
	"github.com/gcaspp-labs/xet/backend/internal/db"
)

// saveLinks applies the sectors and modules of the form and records what
// changed. The actor changes only the sectors it can access, and the modules
// of those sectors; the other links are kept as they are, whatever the form
// says (spec.md, Setores e módulos do contato). Only what the form changed is
// written, so a sector the contact has just entered by a message is not lost.
func saveLinks(ctx context.Context, q *db.Queries, actor auth.User, contactID int64, in ContactInput) error {
	sectors, err := q.ListSectorsOfContacts(ctx, []int64{contactID})
	if err != nil {
		return fmt.Errorf("list contact sectors: %w", err)
	}
	modules, err := q.ListModulesOfContacts(ctx, []int64{contactID})
	if err != nil {
		return fmt.Errorf("list contact modules: %w", err)
	}
	var kept, removed []int64
	sectorsBefore := make([]int64, len(sectors))
	for i, sec := range sectors {
		sectorsBefore[i] = sec.ID
		if slices.Contains(in.SectorIDs, sec.ID) || !actor.CanAccessSector(sec.ID) {
			kept = append(kept, sec.ID)
		} else {
			removed = append(removed, sec.ID)
		}
	}
	var added []int64
	for _, id := range in.SectorIDs {
		if slices.Contains(kept, id) {
			continue
		}
		if !actor.CanAccessSector(id) {
			return ErrSectorNotAllowed
		}
		added = append(added, id)
	}
	if len(kept)+len(added) == 0 {
		return ErrSectorRequired
	}
	active, err := q.ListActiveSectorIDs(ctx, added)
	if err != nil {
		return fmt.Errorf("list active sectors: %w", err)
	}
	if len(active) != len(added) {
		return ErrInvalidSector
	}
	if err := q.RemoveContactSectors(ctx, db.RemoveContactSectorsParams{ContactID: contactID, SectorIds: removed}); err != nil {
		return fmt.Errorf("remove contact sectors: %w", err)
	}
	if err := q.AddContactSectors(ctx, db.AddContactSectorsParams{ContactID: contactID, SectorIds: added}); err != nil {
		return fmt.Errorf("add contact sectors: %w", err)
	}
	sectorsAfter := slices.Concat(kept, added)
	modulesAfter, err := saveModules(ctx, q, actor, contactID, modules, sectorsAfter, in.ModuleIDs)
	if err != nil {
		return err
	}

	modulesBefore := make([]int64, len(modules))
	for i, m := range modules {
		modulesBefore[i] = m.ID
	}
	changes := audit.Changes{}
	setList(changes, "sector_ids", sectorsBefore, sectorsAfter)
	setList(changes, "module_ids", modulesBefore, modulesAfter)
	if changes.Empty() {
		return nil
	}
	return recordContact(ctx, q, contactID, "contact_links_updated", &actor.ID, changes)
}

// saveModules applies the modules of the form and returns those of the contact
// after it. They must belong to the sectors of the contact, at most one in each
// sector. A new module must be active; one already linked may stay after being
// deactivated. The module of a sector the contact left goes away with the link.
func saveModules(ctx context.Context, q *db.Queries, actor auth.User, contactID int64, current []db.ListModulesOfContactsRow, sectorIDs, moduleIDs []int64) ([]int64, error) {
	linked := func(id int64) bool {
		return slices.ContainsFunc(current, func(m db.ListModulesOfContactsRow) bool { return m.ID == id })
	}
	requested, err := q.GetModulesForShare(ctx, moduleIDs)
	if err != nil {
		return nil, fmt.Errorf("get modules: %w", err)
	}
	if len(requested) != len(moduleIDs) {
		return nil, ErrInvalidModules
	}
	var added, after []int64
	moduleOfSector := make(map[int64]int64) // to find a second module in a sector
	for _, m := range requested {
		if !slices.Contains(sectorIDs, m.SectorID) {
			return nil, ErrInvalidModules
		}
		moduleOfSector[m.SectorID] = m.ID
		after = append(after, m.ID)
		if linked(m.ID) {
			continue
		}
		if !actor.CanAccessSector(m.SectorID) {
			return nil, ErrSectorNotAllowed
		}
		if !m.Active {
			return nil, ErrInvalidModules
		}
		added = append(added, m.ID)
	}
	if len(moduleOfSector) != len(requested) {
		return nil, ErrOneModulePerSector
	}
	var removed []int64
	for _, m := range current {
		switch {
		case slices.Contains(moduleIDs, m.ID):
		case !slices.Contains(sectorIDs, m.SectorID) || actor.CanAccessSector(m.SectorID):
			removed = append(removed, m.ID)
		default:
			after = append(after, m.ID)
		}
	}
	if err := q.RemoveContactModules(ctx, db.RemoveContactModulesParams{ContactID: contactID, ModuleIds: removed}); err != nil {
		return nil, fmt.Errorf("remove contact modules: %w", err)
	}
	if err := q.AddContactModules(ctx, db.AddContactModulesParams{ContactID: contactID, ModuleIds: added}); err != nil {
		return nil, ContactConstraintError("add contact modules", err)
	}
	return after, nil
}

// LinkSector puts the contact in the sector by itself, inside the caller's
// transaction, when it writes to the number of the sector, receives a
// conversation from it or is transferred to it. The audit is recorded only when
// the link is new. A nil actor is the system.
func LinkSector(ctx context.Context, q *db.Queries, contactID, sectorID int64, actorID *int64) error {
	n, err := q.LinkContactSector(ctx, db.LinkContactSectorParams{ContactID: contactID, SectorID: sectorID})
	if err != nil {
		return fmt.Errorf("link contact sector: %w", err)
	}
	if n == 0 {
		return nil
	}
	return recordContact(ctx, q, contactID, "contact_sector_linked", actorID, audit.Changes{"sector_id": {From: nil, To: sectorID}})
}

// setList records a list of IDs when it changed, both sides sorted.
func setList(changes audit.Changes, field string, from, to []int64) {
	from, to = append([]int64{}, sortedIDs(from)...), append([]int64{}, sortedIDs(to)...)
	if !slices.Equal(from, to) {
		changes[field] = audit.Change{From: from, To: to}
	}
}

func recordContact(ctx context.Context, q *db.Queries, contactID int64, action string, actorID *int64, changes audit.Changes) error {
	raw, err := changes.JSON()
	if err != nil {
		return err
	}
	if err := q.CreateAuditLog(ctx, db.CreateAuditLogParams{
		EntityType: "contact",
		EntityID:   contactID,
		Action:     action,
		ActorID:    actorID,
		Changes:    raw,
	}); err != nil {
		return fmt.Errorf("audit: %w", err)
	}
	return nil
}

// loadLinks fills the sectors and modules of the contacts.
func loadLinks(ctx context.Context, q *db.Queries, contacts []Contact) error {
	ids := make([]int64, len(contacts))
	index := make(map[int64]*Contact, len(contacts))
	for i := range contacts {
		ids[i] = contacts[i].ID
		index[ids[i]] = &contacts[i]
	}
	sectors, err := q.ListSectorsOfContacts(ctx, ids)
	if err != nil {
		return fmt.Errorf("list contact sectors: %w", err)
	}
	for _, sec := range sectors {
		c := index[sec.ContactID]
		c.Sectors = append(c.Sectors, sec)
	}
	modules, err := q.ListModulesOfContacts(ctx, ids)
	if err != nil {
		return fmt.Errorf("list contact modules: %w", err)
	}
	for _, m := range modules {
		c := index[m.ContactID]
		c.Modules = append(c.Modules, m)
	}
	return nil
}
