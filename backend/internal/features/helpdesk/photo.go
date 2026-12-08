package helpdesk

import (
	"context"
	"errors"
	"fmt"
	"io"
	"log/slog"
	"mime"
	"net/http"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"

	"github.com/gcaspp-labs/xet/backend/internal/db"
	"github.com/gcaspp-labs/xet/backend/internal/features/helpdesk/messaging"
)

const (
	profilePictureTimeout         = time.Minute
	profilePictureDownloadTimeout = 20 * time.Second
	maxProfilePictureSize         = 5 << 20
	maxProfilePictureRedirects    = 3
)

var profilePictureClient = &http.Client{
	Timeout: profilePictureDownloadTimeout,
	CheckRedirect: func(req *http.Request, via []*http.Request) error {
		if len(via) >= maxProfilePictureRedirects {
			return fmt.Errorf("stopped after %d redirects", maxProfilePictureRedirects)
		}
		if req.URL.Scheme != "https" {
			return fmt.Errorf("redirect to %q is not https", req.URL.Scheme)
		}
		return nil
	},
}

func (s *Service) refreshContactPhoto(sectorID, contactID int64) {
	if s.provider == nil {
		return
	}
	s.background.Go(func() {
		ctx, cancel := context.WithTimeout(context.Background(), profilePictureTimeout)
		defer cancel()
		if err := s.lookupContactPhoto(ctx, sectorID, contactID); err != nil {
			slog.Warn("contact profile picture", "sector_id", sectorID, "contact_id", contactID, "error", err)
		}
	})
}

func (s *Service) lookupContactPhoto(ctx context.Context, sectorID, contactID int64) error {
	check, err := s.q.ClaimContactPhotoCheck(ctx, contactID)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil
	}
	if err != nil {
		return fmt.Errorf("claim picture check: %w", err)
	}

	existingID := ""
	if check.PhotoExternalID != nil {
		existingID = *check.PhotoExternalID
	}
	providerID := ""
	if check.ExternalContactID != nil {
		providerID = *check.ExternalContactID
	}
	if providerID == "" && check.Phone != nil {
		providerID, err = s.provider.ResolveContact(ctx, sectorID, *check.Phone)
		switch {
		case errors.Is(err, messaging.ErrContactNotFound):
			return s.clearContactPhoto(ctx, contactID, check)
		case err != nil:
			return fmt.Errorf("resolve contact: %w", err)
		}
	}
	if providerID == "" {
		return nil
	}

	picture, err := s.provider.ProfilePicture(ctx, sectorID, providerID, existingID)
	if err != nil {
		return fmt.Errorf("profile picture: %w", err)
	}
	switch picture.Kind {
	case messaging.ProfilePictureNone:
		return s.clearContactPhoto(ctx, contactID, check)
	case messaging.ProfilePictureUnchanged:
		return nil
	case messaging.ProfilePictureFound:
		return s.saveContactPhoto(ctx, contactID, check, picture)
	default:
		return fmt.Errorf("profile picture: unknown result %q", picture.Kind)
	}
}

func (s *Service) saveContactPhoto(ctx context.Context, contactID int64, check db.ClaimContactPhotoCheckRow, picture messaging.ProfilePicture) error {
	thumbnail, err := downloadProfilePicture(ctx, picture.ThumbnailURL)
	if err != nil {
		return fmt.Errorf("download thumbnail: %w", err)
	}
	full, err := downloadProfilePicture(ctx, picture.FullURL)
	if err != nil {
		return fmt.Errorf("download picture: %w", err)
	}

	now := time.Now()
	thumbnailFile, err := s.storeMedia(ctx, thumbnail, now)
	if err != nil {
		return fmt.Errorf("store thumbnail: %w", err)
	}
	fullFile, err := s.storeMedia(ctx, full, now)
	if err != nil {
		return fmt.Errorf("store picture: %w", err)
	}

	var previous []string
	err = pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) error {
		q := s.q.WithTx(tx)
		thumb, err := q.CreateMediaFile(ctx, *thumbnailFile)
		if err != nil {
			return fmt.Errorf("create thumbnail file: %w", err)
		}
		photo, err := q.CreateMediaFile(ctx, *fullFile)
		if err != nil {
			return fmt.Errorf("create picture file: %w", err)
		}
		if err := q.SetContactPhoto(ctx, db.SetContactPhotoParams{
			ID:                    contactID,
			PhotoMediaID:          &photo.ID,
			PhotoThumbnailMediaID: &thumb.ID,
			PhotoExternalID:       &picture.ID,
		}); err != nil {
			return fmt.Errorf("set contact picture: %w", err)
		}
		previous, err = deleteContactPhotoFiles(ctx, q, check.PhotoMediaID, check.PhotoThumbnailMediaID)
		if err != nil {
			return err
		}
		return nil
	})
	if err != nil {
		return err
	}
	s.removePhotoFiles(ctx, previous)
	return nil
}

func (s *Service) clearContactPhoto(ctx context.Context, contactID int64, check db.ClaimContactPhotoCheckRow) error {
	if check.PhotoMediaID == nil && check.PhotoThumbnailMediaID == nil && check.PhotoExternalID == nil {
		return nil
	}
	var previous []string
	err := pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) error {
		q := s.q.WithTx(tx)
		if err := q.ClearContactPhoto(ctx, contactID); err != nil {
			return fmt.Errorf("clear contact picture: %w", err)
		}
		var err error
		previous, err = deleteContactPhotoFiles(ctx, q, check.PhotoMediaID, check.PhotoThumbnailMediaID)
		return err
	})
	if err != nil {
		return err
	}
	s.removePhotoFiles(ctx, previous)
	return nil
}

func deleteContactPhotoFiles(ctx context.Context, q *db.Queries, ids ...*int64) ([]string, error) {
	var keys []string
	seen := map[int64]bool{}
	for _, id := range ids {
		if id == nil || seen[*id] {
			continue
		}
		seen[*id] = true
		key, err := q.DeleteMediaFile(ctx, *id)
		if errors.Is(err, pgx.ErrNoRows) {
			continue
		}
		if err != nil {
			return nil, fmt.Errorf("delete picture file %d: %w", *id, err)
		}
		keys = append(keys, key)
	}
	return keys, nil
}

func (s *Service) removePhotoFiles(ctx context.Context, keys []string) {
	for _, key := range keys {
		if err := s.storage.Delete(ctx, key); err != nil {
			slog.Warn("delete profile picture file", "key", key, "error", err)
		}
	}
}

func downloadProfilePicture(ctx context.Context, url string) (messaging.Media, error) {
	if url == "" {
		return messaging.Media{}, errors.New("empty url")
	}
	ctx, cancel := context.WithTimeout(ctx, profilePictureDownloadTimeout)
	defer cancel()
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, url, nil)
	if err != nil {
		return messaging.Media{}, err
	}
	resp, err := profilePictureClient.Do(req)
	if err != nil {
		return messaging.Media{}, err
	}
	defer func() { _ = resp.Body.Close() }()
	if resp.StatusCode != http.StatusOK {
		return messaging.Media{}, fmt.Errorf("status %d", resp.StatusCode)
	}
	data, err := io.ReadAll(io.LimitReader(resp.Body, maxProfilePictureSize+1))
	if err != nil {
		return messaging.Media{}, err
	}
	if len(data) > maxProfilePictureSize {
		return messaging.Media{}, fmt.Errorf("file larger than %d bytes", maxProfilePictureSize)
	}
	sniffed := http.DetectContentType(data)
	if !strings.HasPrefix(sniffed, "image/") {
		return messaging.Media{}, fmt.Errorf("content type %q is not an image", sniffed)
	}
	mimeType := sniffed
	if header, _, err := mime.ParseMediaType(resp.Header.Get("Content-Type")); err == nil && strings.HasPrefix(header, "image/") {
		mimeType = header
	}
	return messaging.Media{Data: data, MimeType: mimeType}, nil
}
