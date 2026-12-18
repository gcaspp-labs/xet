package fake

import (
	"bytes"
	"context"
	"crypto/sha256"
	"errors"
	"fmt"
	"image"
	"image/color"
	"image/draw"
	"image/png"
	"net/url"
	"regexp"
	"strings"
	"sync"
	"time"

	"github.com/gcaspp-labs/xet/backend/internal/features/helpdesk/messaging"
)

var (
	ErrNotPairing                = errors.New("sector is not pairing")
	ErrDeviceUnreachable         = errors.New("device unreachable")
	ErrProfilePictureUnreachable = errors.New("profile picture lookup failed")
)

var phoneAccount = regexp.MustCompile(`^[0-9]{10,15}$`)

const albumMessage messaging.MessageType = "album"

type session struct {
	status    messaging.ConnectionStatus
	accountID string
	qr        string
}

type revokedAccount struct {
	sectorID  int64
	accountID string
}

type profilePicture struct {
	id        string
	thumbnail []byte
	full      []byte
}

type Adapter struct {
	handler messaging.EventHandler

	mu             sync.Mutex
	sessions       map[int64]*session
	qrCount        int
	revoked        map[revokedAccount]bool
	unreachable    map[int64]bool
	saved          map[int64][]messaging.SavedContact
	refuseReaction map[int64]bool
	failChange     map[int64]error
	failSend       map[int64]error
	held           map[int64]chan struct{}
	capabilities   messaging.Capabilities
	sent           map[string]string
	outbox         []sentEntry
	pictures       map[string]*profilePicture
	pictureCount   int
	pictureBase    string
	failPicture    map[int64]error
	failResolve    map[int64]error
}

type sentEntry struct {
	id      string
	message any
}

var (
	_ messaging.Provider    = (*Adapter)(nil)
	_ messaging.QRPairing   = (*Adapter)(nil)
	_ messaging.ContactBook = (*Adapter)(nil)
)

func New(handler messaging.EventHandler) *Adapter {
	return &Adapter{
		handler:        handler,
		sessions:       map[int64]*session{},
		revoked:        map[revokedAccount]bool{},
		unreachable:    map[int64]bool{},
		saved:          map[int64][]messaging.SavedContact{},
		sent:           map[string]string{},
		refuseReaction: map[int64]bool{},
		failChange:     map[int64]error{},
		failSend:       map[int64]error{},
		held:           map[int64]chan struct{}{},
		capabilities:   DefaultCapabilities,
		pictures:       map[string]*profilePicture{},
		failPicture:    map[int64]error{},
		failResolve:    map[int64]error{},
	}
}

func (a *Adapter) session(sectorID int64) *session {
	s, ok := a.sessions[sectorID]
	if !ok {
		s = &session{status: messaging.StatusDisconnected}
		a.sessions[sectorID] = s
	}
	return s
}

func accountPhone(accountID string) string {
	user, _, _ := strings.Cut(accountID, "@")
	if !phoneAccount.MatchString(user) {
		return ""
	}
	return user
}

func (a *Adapter) set(ctx context.Context, sectorID int64, change func(s *session)) error {
	a.mu.Lock()
	s := a.session(sectorID)
	change(s)
	ev := messaging.ConnectionChanged{SectorID: sectorID, Status: s.status}
	if s.status == messaging.StatusConnected {
		ev.AccountID = s.accountID
		ev.Phone = accountPhone(s.accountID)
	}
	a.mu.Unlock()
	return a.handler(ctx, ev)
}

func (a *Adapter) Connect(ctx context.Context, account messaging.Account) error {
	a.mu.Lock()
	current := a.session(account.SectorID).status
	revoked := a.revoked[revokedAccount{account.SectorID, account.AccountID}]
	a.mu.Unlock()
	if current == messaging.StatusConnected {
		return nil
	}

	switch {
	case account.AccountID != "" && revoked:
		return a.set(ctx, account.SectorID, func(s *session) {
			s.status, s.accountID, s.qr = messaging.StatusLoggedOut, "", ""
		})
	case account.AccountID != "":
		if err := a.set(ctx, account.SectorID, func(s *session) {
			s.status, s.accountID, s.qr = messaging.StatusConnecting, account.AccountID, ""
		}); err != nil {
			return err
		}
		return a.set(ctx, account.SectorID, func(s *session) { s.status = messaging.StatusConnected })
	default:
		return a.set(ctx, account.SectorID, func(s *session) {
			a.qrCount++
			s.status, s.accountID = messaging.StatusConnecting, ""
			s.qr = fmt.Sprintf("fake-qr-%d-%d", account.SectorID, a.qrCount)
		})
	}
}

func (a *Adapter) Pair(ctx context.Context, sectorID int64, accountID string) error {
	a.mu.Lock()
	pairing := a.session(sectorID).qr != ""
	a.mu.Unlock()
	if !pairing {
		return ErrNotPairing
	}
	return a.set(ctx, sectorID, func(s *session) {
		s.status, s.accountID, s.qr = messaging.StatusConnected, accountID, ""
	})
}

func (a *Adapter) NextQR(ctx context.Context, sectorID int64) error {
	a.mu.Lock()
	pairing := a.session(sectorID).qr != ""
	a.mu.Unlock()
	if !pairing {
		return ErrNotPairing
	}
	return a.set(ctx, sectorID, func(s *session) {
		a.qrCount++
		s.qr = fmt.Sprintf("fake-qr-%d-%d", sectorID, a.qrCount)
	})
}

func (a *Adapter) Drop(ctx context.Context, sectorID int64) error {
	return a.set(ctx, sectorID, func(s *session) {
		s.status, s.qr = messaging.StatusDisconnected, ""
	})
}

func (a *Adapter) Hold(sectorID int64) {
	a.mu.Lock()
	defer a.mu.Unlock()
	if a.held[sectorID] == nil {
		a.held[sectorID] = make(chan struct{})
	}
}

func (a *Adapter) Release(sectorID int64) {
	a.mu.Lock()
	defer a.mu.Unlock()
	if ch := a.held[sectorID]; ch != nil {
		close(ch)
		delete(a.held, sectorID)
	}
}

func (a *Adapter) LogOut(ctx context.Context, sectorID int64) error {
	return a.set(ctx, sectorID, func(s *session) {
		if s.accountID != "" {
			a.revoked[revokedAccount{sectorID, s.accountID}] = true
		}
		s.status, s.accountID, s.qr = messaging.StatusLoggedOut, "", ""
	})
}

func (a *Adapter) Receive(ctx context.Context, sectorID int64, msg messaging.Message) error {
	if msg.Type == albumMessage {
		return nil
	}
	return a.handler(ctx, messaging.MessageReceived{SectorID: sectorID, Message: msg})
}

func (a *Adapter) SendOutside(ctx context.Context, sectorID int64, msg messaging.Message) error {
	return a.handler(ctx, messaging.MessageSentOutside{SectorID: sectorID, Message: msg})
}

var DefaultCapabilities = messaging.Capabilities{
	EditWindow: 15 * time.Minute, RevokeWindow: 48 * time.Hour, ReceivesChanges: true,
}

func (a *Adapter) SetCapabilities(c messaging.Capabilities) {
	a.mu.Lock()
	defer a.mu.Unlock()
	a.capabilities = c
}

func (a *Adapter) Capabilities() messaging.Capabilities {
	a.mu.Lock()
	defer a.mu.Unlock()
	return a.capabilities
}

func (a *Adapter) Edit(ctx context.Context, sectorID int64, ev messaging.MessageEdited) error {
	ev.SectorID = sectorID
	if ev.At.IsZero() {
		ev.At = time.Now()
	}
	if !a.Capabilities().ReceivesChanges {
		return nil
	}
	return a.handler(ctx, ev)
}

func (a *Adapter) Revoke(ctx context.Context, sectorID int64, ev messaging.MessageRevoked) error {
	ev.SectorID = sectorID
	if ev.At.IsZero() {
		ev.At = time.Now()
	}
	if !a.Capabilities().ReceivesChanges {
		return nil
	}
	return a.handler(ctx, ev)
}

func (a *Adapter) React(ctx context.Context, sectorID int64, ev messaging.ReactionReceived) error {
	ev.SectorID = sectorID
	if ev.At.IsZero() {
		ev.At = time.Now()
	}
	return a.handler(ctx, ev)
}

func (a *Adapter) Disconnect(ctx context.Context, sectorID int64) error {
	a.mu.Lock()
	unreachable := a.unreachable[sectorID]
	delete(a.unreachable, sectorID)
	a.mu.Unlock()
	if err := a.LogOut(ctx, sectorID); err != nil {
		return err
	}
	if unreachable {
		return ErrDeviceUnreachable
	}
	return nil
}

func (a *Adapter) FailNextDisconnect(sectorID int64) {
	a.mu.Lock()
	defer a.mu.Unlock()
	a.unreachable[sectorID] = true
}

func (a *Adapter) Status(sectorID int64) messaging.ConnectionStatus {
	a.mu.Lock()
	defer a.mu.Unlock()
	return a.session(sectorID).status
}

func (a *Adapter) QRCode(sectorID int64) (string, bool) {
	a.mu.Lock()
	defer a.mu.Unlock()
	qr := a.session(sectorID).qr
	return qr, qr != ""
}

func (a *Adapter) SetSavedContacts(sectorID int64, contacts ...messaging.SavedContact) {
	a.mu.Lock()
	defer a.mu.Unlock()
	a.saved[sectorID] = contacts
}

func (a *Adapter) SavedContacts(_ context.Context, sectorID int64) ([]messaging.SavedContact, error) {
	a.mu.Lock()
	defer a.mu.Unlock()
	if a.session(sectorID).status != messaging.StatusConnected {
		return nil, messaging.ErrNotConnected
	}
	return append([]messaging.SavedContact(nil), a.saved[sectorID]...), nil
}

func (a *Adapter) SendText(_ context.Context, msg messaging.TextMessage) (string, error) {
	return a.send(msg.SectorID, msg.IdempotencyKey, msg)
}

func (a *Adapter) SendMedia(_ context.Context, msg messaging.MediaMessage) (string, error) {
	return a.send(msg.SectorID, msg.IdempotencyKey, msg)
}

func (a *Adapter) SendContact(_ context.Context, msg messaging.ContactMessage) (string, error) {
	return a.send(msg.SectorID, msg.IdempotencyKey, msg)
}

func (a *Adapter) send(sectorID int64, key string, msg any) (string, error) {
	a.mu.Lock()
	held := a.held[sectorID]
	a.mu.Unlock()
	if held != nil {
		<-held
	}
	a.mu.Lock()
	defer a.mu.Unlock()
	if a.session(sectorID).status != messaging.StatusConnected {
		return "", messaging.ErrNotConnected
	}
	if err := a.failSend[sectorID]; err != nil {
		delete(a.failSend, sectorID)
		return "", err
	}
	if id, ok := a.sent[key]; ok && key != "" {
		return id, nil
	}
	id := fmt.Sprintf("fake-msg-%d", len(a.outbox)+1)
	if key != "" {
		id = "fake-msg-" + key
		a.sent[key] = id
	}
	a.outbox = append(a.outbox, sentEntry{id: id, message: msg})
	return id, nil
}

func (a *Adapter) SendReaction(_ context.Context, r messaging.Reaction) error {
	a.mu.Lock()
	defer a.mu.Unlock()
	if a.session(r.SectorID).status != messaging.StatusConnected {
		return messaging.ErrNotConnected
	}
	if a.refuseReaction[r.SectorID] {
		delete(a.refuseReaction, r.SectorID)
		return messaging.ErrNotAccepted
	}
	a.outbox = append(a.outbox, sentEntry{message: r})
	return nil
}

func (a *Adapter) FailNextReaction(sectorID int64) {
	a.mu.Lock()
	defer a.mu.Unlock()
	a.refuseReaction[sectorID] = true
}

func (a *Adapter) EditMessage(ctx context.Context, edit messaging.MessageEdit) (string, error) {
	return a.change(ctx, edit.SectorID, "fake-edit-", edit.IdempotencyKey, edit, func(c messaging.Capabilities) bool { return c.EditWindow > 0 })
}

func (a *Adapter) RevokeMessage(ctx context.Context, revoke messaging.MessageRevoke) (string, error) {
	return a.change(ctx, revoke.SectorID, "fake-revoke-", revoke.IdempotencyKey, revoke, func(c messaging.Capabilities) bool { return c.RevokeWindow > 0 })
}

func (a *Adapter) change(ctx context.Context, sectorID int64, prefix, key string, change any, supported func(messaging.Capabilities) bool) (string, error) {
	a.mu.Lock()
	held := a.held[sectorID]
	a.mu.Unlock()
	if held != nil {
		select {
		case <-held:
		case <-ctx.Done():
			return "", ctx.Err()
		}
	}
	a.mu.Lock()
	defer a.mu.Unlock()
	if a.session(sectorID).status != messaging.StatusConnected {
		return "", messaging.ErrNotConnected
	}
	if !supported(a.capabilities) {
		return "", messaging.ErrUnsupported
	}
	if err := a.failChange[sectorID]; err != nil {
		delete(a.failChange, sectorID)
		return "", err
	}
	id := prefix + key
	if _, ok := a.sent[id]; ok && key != "" {
		return id, nil
	}
	a.sent[id] = id
	a.outbox = append(a.outbox, sentEntry{id: id, message: change})
	return id, nil
}

func (a *Adapter) FailNextChange(sectorID int64, err error) {
	a.mu.Lock()
	defer a.mu.Unlock()
	a.failChange[sectorID] = err
}

func (a *Adapter) FailNextSend(sectorID int64, err error) {
	a.mu.Lock()
	defer a.mu.Unlock()
	a.failSend[sectorID] = err
}

func (a *Adapter) SentMessages() []any {
	a.mu.Lock()
	defer a.mu.Unlock()
	sent := make([]any, len(a.outbox))
	for i, entry := range a.outbox {
		sent[i] = entry.message
	}
	return sent
}

func (a *Adapter) UpdateStatus(ctx context.Context, sectorID int64, status messaging.DeliveryStatus, externalIDs ...string) error {
	return a.handler(ctx, messaging.StatusUpdated{SectorID: sectorID, ExternalMessageIDs: externalIDs, Status: status, At: time.Now()})
}

func (a *Adapter) ResolveContact(_ context.Context, sectorID int64, phone string) (string, error) {
	a.mu.Lock()
	defer a.mu.Unlock()
	if a.session(sectorID).status != messaging.StatusConnected {
		return "", messaging.ErrNotConnected
	}
	if err := a.failResolve[sectorID]; err != nil {
		delete(a.failResolve, sectorID)
		return "", err
	}
	return phone + "@fake", nil
}

func (a *Adapter) FailNextResolveContact(sectorID int64, err error) {
	a.mu.Lock()
	defer a.mu.Unlock()
	a.failResolve[sectorID] = err
}

func (a *Adapter) SetProfilePicture(contactID string) string {
	a.mu.Lock()
	defer a.mu.Unlock()
	a.pictureCount++
	p := &profilePicture{
		id:        fmt.Sprintf("fake-photo-%d", a.pictureCount),
		thumbnail: generatedPicture(contactID+"-thumbnail", 32),
		full:      generatedPicture(contactID+"-full", 96),
	}
	a.pictures[contactID] = p
	return p.id
}

func (a *Adapter) ClearProfilePicture(contactID string) {
	a.mu.Lock()
	defer a.mu.Unlock()
	delete(a.pictures, contactID)
}

func (a *Adapter) SetProfilePictureBaseURL(base string) {
	a.mu.Lock()
	defer a.mu.Unlock()
	a.pictureBase = strings.TrimRight(base, "/")
}

func (a *Adapter) FailNextProfilePicture(sectorID int64, err error) {
	a.mu.Lock()
	defer a.mu.Unlock()
	a.failPicture[sectorID] = err
}

func (a *Adapter) ProfilePicture(_ context.Context, sectorID int64, contactID, existingID string) (messaging.ProfilePicture, error) {
	a.mu.Lock()
	defer a.mu.Unlock()
	if a.session(sectorID).status != messaging.StatusConnected {
		return messaging.ProfilePicture{}, messaging.ErrNotConnected
	}
	if err := a.failPicture[sectorID]; err != nil {
		delete(a.failPicture, sectorID)
		return messaging.ProfilePicture{}, err
	}
	p := a.pictures[contactID]
	if p == nil {
		return messaging.ProfilePicture{Kind: messaging.ProfilePictureNone}, nil
	}
	if existingID != "" && existingID == p.id {
		return messaging.ProfilePicture{Kind: messaging.ProfilePictureUnchanged}, nil
	}
	return messaging.ProfilePicture{
		Kind:         messaging.ProfilePictureFound,
		ID:           p.id,
		ThumbnailURL: a.pictureURL(contactID, "thumbnail"),
		FullURL:      a.pictureURL(contactID, "full"),
	}, nil
}

func (a *Adapter) ProfilePictureImage(contactID, size string) ([]byte, bool) {
	a.mu.Lock()
	defer a.mu.Unlock()
	p := a.pictures[contactID]
	if p == nil {
		return nil, false
	}
	switch size {
	case "thumbnail":
		return append([]byte(nil), p.thumbnail...), true
	case "full":
		return append([]byte(nil), p.full...), true
	}
	return nil, false
}

func (a *Adapter) pictureURL(contactID, size string) string {
	if a.pictureBase == "" {
		return ""
	}
	return a.pictureBase + "/profile-pictures/" + url.PathEscape(contactID) + "/" + size
}

func generatedPicture(seed string, size int) []byte {
	img := image.NewRGBA(image.Rect(0, 0, size, size))
	sum := sha256.Sum256([]byte(seed))
	shade := color.RGBA{R: sum[0], G: sum[1], B: sum[2], A: 255}
	draw.Draw(img, img.Bounds(), &image.Uniform{C: shade}, image.Point{}, draw.Src)
	var buf bytes.Buffer
	_ = png.Encode(&buf, img)
	return buf.Bytes()
}
