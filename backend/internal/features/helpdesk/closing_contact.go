package helpdesk

import (
	"context"
	"errors"
	"fmt"

	"github.com/jackc/pgx/v5"

	"github.com/gcaspp-labs/xet/backend/internal/db"
)

func lockContact(ctx context.Context, q *db.Queries, contactID int64) (db.Contact, error) {
	contact, err := q.GetContactForShare(ctx, contactID)
	if err != nil {
		return contact, fmt.Errorf("lock contact: %w", err)
	}
	return contact, nil
}

func lockClosingContact(ctx context.Context, q *db.Queries, contactID, organizationID int64) error {
	contact, err := lockContact(ctx, q, contactID)
	if err != nil {
		return err
	}
	if !contact.Registered {
		return ErrContactNotRegistered
	}
	if _, err := q.GetOrganization(ctx, organizationID); errors.Is(err, pgx.ErrNoRows) {
		return ErrInvalidOrganization
	} else if err != nil {
		return fmt.Errorf("get organization: %w", err)
	}
	return nil
}
