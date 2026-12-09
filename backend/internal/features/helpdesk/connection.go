package helpdesk

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"time"

	"github.com/jackc/pgx/v5"

	"github.com/gcaspp-labs/xet/backend/internal/core/audit"
	"github.com/gcaspp-labs/xet/backend/internal/core/sectors"
	"github.com/gcaspp-labs/xet/backend/internal/db"
	"github.com/gcaspp-labs/xet/backend/internal/features/helpdesk/messaging"
)

var (
	ErrPhoneTaken        = errors.New("sector phone already in use")
	ErrDeviceNotNotified = errors.New("device not notified")
)

const phoneTakenReason = "Este número já está ligado a outro setor. Conecte outro número pelo QR code."

const disconnectTimeout = 30 * time.Second

func (s *Service) SetProvider(p messaging.Provider) {
	s.provider = p
}

func (s *Service) Wait() {
	s.background.Wait()
}

func (s *Service) Connect(ctx context.Context, p messaging.Provider, sectorID int64) error {
	sector, err := s.q.GetSector(ctx, sectorID)
	if errors.Is(err, pgx.ErrNoRows) {
		return sectors.ErrNotFound
	}
	if err != nil {
		return fmt.Errorf("get sector: %w", err)
	}
	if err := p.Connect(ctx, account(sector)); err != nil {
		return fmt.Errorf("connect sector %d: %w", sectorID, err)
	}
	return nil
}

func (s *Service) Reconnect(ctx context.Context, p messaging.Provider) error {
	list, err := s.q.ListSectorsToReconnect(ctx, sectors.DefaultProvider)
	if err != nil {
		return fmt.Errorf("list sectors to reconnect: %w", err)
	}
	var errs []error
	for _, sector := range list {
		if err := p.Connect(ctx, account(sector)); err != nil {
			errs = append(errs, fmt.Errorf("reconnect sector %d: %w", sector.ID, err))
		}
	}
	return errors.Join(errs...)
}

func account(sector db.Sector) messaging.Account {
	a := messaging.Account{SectorID: sector.ID}
	if sector.ExternalAccountID != nil {
		a.AccountID = *sector.ExternalAccountID
	}
	return a
}

type connectionState struct {
	status    db.ConnectionStatus
	accountID *string
	phone     *string
	err       *string
}

func (s *Service) updateConnection(ctx context.Context, tx pgx.Tx, before db.Sector, after connectionState) (audit.Changes, error) {
	changes := audit.Changes{}
	changes.Set("connection_status", string(before.ConnectionStatus), string(after.status))
	changes.Set("external_account_id", before.ExternalAccountID, after.accountID)
	changes.Set("phone", before.Phone, after.phone)
	changes.Set("connection_error", before.ConnectionError, after.err)
	if changes.Empty() {
		return changes, nil
	}
	err := pgx.BeginFunc(ctx, tx, func(savepoint pgx.Tx) error {
		_, err := s.q.WithTx(savepoint).UpdateSectorConnection(ctx, db.UpdateSectorConnectionParams{
			ID:                before.ID,
			ConnectionStatus:  after.status,
			ExternalAccountID: after.accountID,
			Phone:             after.phone,
			ConnectionError:   after.err,
		})
		return err
	})
	if err != nil {
		if isConstraint(err, "sectors_phone_key") {
			return nil, ErrPhoneTaken
		}
		return nil, fmt.Errorf("update sector connection: %w", err)
	}
	return changes, nil
}

func (s *Service) HandleConnection(ctx context.Context, ev messaging.ConnectionChanged) error {
	status := db.ConnectionStatus(ev.Status)
	refused := false
	err := pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) error {
		q := s.q.WithTx(tx)
		before, err := q.GetSectorForUpdate(ctx, ev.SectorID)
		if errors.Is(err, pgx.ErrNoRows) {
			return sectors.ErrNotFound
		}
		if err != nil {
			return fmt.Errorf("get sector: %w", err)
		}

		after := connectionState{status: status, accountID: before.ExternalAccountID, phone: before.Phone, err: before.ConnectionError}
		switch status {
		case db.ConnectionStatusConnected:
			if ev.AccountID != "" {
				after.accountID = &ev.AccountID
			}
			if ev.Phone != "" {
				after.phone = &ev.Phone
			}
			after.err = nil
		case db.ConnectionStatusConnecting:
			after.err = nil
		case db.ConnectionStatusLoggedOut:
			after.accountID, after.phone = nil, nil
		}

		changes, err := s.updateConnection(ctx, tx, before, after)
		if errors.Is(err, ErrPhoneTaken) {
			refused = true
			reason := phoneTakenReason
			after = connectionState{status: db.ConnectionStatusLoggedOut, err: &reason}
			changes, err = s.updateConnection(ctx, tx, before, after)
		}
		if err != nil {
			return err
		}
		if changes.Empty() {
			return nil
		}

		switch {
		case after.status == db.ConnectionStatusConnected:
			return recordSector(ctx, q, ev.SectorID, "sector_connected", nil, changes)
		case before.ConnectionStatus == db.ConnectionStatusConnected:
			return recordSector(ctx, q, ev.SectorID, "sector_disconnected", nil, changes)
		}
		return nil
	})
	if err != nil {
		return err
	}
	s.hub.Publish(ConnectionChanged(ev.SectorID))
	if refused {
		s.unlinkRefused(ev.SectorID)
	}
	return nil
}

func (s *Service) unlinkRefused(sectorID int64) {
	s.background.Go(func() {
		ctx, cancel := context.WithTimeout(context.Background(), disconnectTimeout)
		defer cancel()
		if err := s.provider.Disconnect(ctx, sectorID); err != nil {
			slog.Error("unlink refused number", "sector_id", sectorID, "error", err)
		}
	})
}

func (s *Service) Disconnect(ctx context.Context, p messaging.Provider, actorID, sectorID int64) error {
	linked, pairing := false, false
	err := pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) error {
		q := s.q.WithTx(tx)
		before, err := q.GetSectorForUpdate(ctx, sectorID)
		if errors.Is(err, pgx.ErrNoRows) {
			return sectors.ErrNotFound
		}
		if err != nil {
			return fmt.Errorf("get sector: %w", err)
		}
		linked = before.ExternalAccountID != nil || before.ConnectionStatus == db.ConnectionStatusConnected
		pairing = before.ConnectionStatus == db.ConnectionStatusConnecting
		if !linked && !pairing {
			return nil
		}
		changes, err := s.updateConnection(ctx, tx, before, connectionState{status: db.ConnectionStatusLoggedOut})
		if err != nil {
			return err
		}
		if !linked {
			return nil
		}
		return recordSector(ctx, q, sectorID, "sector_disconnected", &actorID, changes)
	})
	if err != nil {
		return err
	}
	if !linked && !pairing {
		return nil
	}
	s.hub.Publish(ConnectionChanged(sectorID))

	ctx, cancel := context.WithTimeout(context.WithoutCancel(ctx), disconnectTimeout)
	defer cancel()
	if err := p.Disconnect(ctx, sectorID); err != nil && linked {
		return fmt.Errorf("%w: %w", ErrDeviceNotNotified, err)
	}
	return nil
}

func recordSector(ctx context.Context, q *db.Queries, sectorID int64, action string, actorID *int64, changes audit.Changes) error {
	raw, err := changes.JSON()
	if err != nil {
		return err
	}
	if err := q.CreateAuditLog(ctx, db.CreateAuditLogParams{
		EntityType: "sector",
		EntityID:   sectorID,
		Action:     action,
		ActorID:    actorID,
		Changes:    raw,
	}); err != nil {
		return fmt.Errorf("audit: %w", err)
	}
	return nil
}
