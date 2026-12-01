// Package auth handles login, sessions, roles and permissions.
package auth

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"errors"
	"fmt"
	"log/slog"
	"strings"
	"sync/atomic"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"golang.org/x/crypto/bcrypt"

	"github.com/gcaspp-labs/xet/backend/internal/db"
)

// SessionTTL is the sliding session lifetime: each authenticated request
// pushes the expiration this far ahead.
const SessionTTL = 12 * time.Hour

// Failed login attempts allowed before the temporary lock (spec.md). The IP
// limit is higher because an office usually shares a single address.
const (
	MaxEmailFailures = 5
	MaxIPFailures    = 30
)

// CleanupInterval is how often the expired login data is removed.
const CleanupInterval = time.Hour

// MaxConcurrentLogins is how many logins one process checks at the same time.
// Each login that reaches the database holds a connection, so a burst against
// the same e-mail could occupy the whole pool; the slot is taken before the
// first query and given back at the end (#555).
const MaxConcurrentLogins = 4

// LoginSlotWait is how long a login waits for a free slot before being refused.
// The wait happens outside the database and holds no connection (#555).
const LoginSlotWait = 5 * time.Second

const (
	scopeEmail = "email"
	scopeIP    = "ip"
)

var (
	ErrInvalidCredentials = errors.New("invalid credentials")
	ErrInvalidSession     = errors.New("invalid session")
	ErrLoginLocked        = errors.New("login temporarily locked")
	// ErrLoginBusy is the refusal of a login that waited LoginSlotWait for a
	// free slot. It is not a failed attempt: it is not counted anywhere.
	ErrLoginBusy = errors.New("login busy")
)

// User is the authenticated user attached to a request.
type User struct {
	ID       int64
	Name     string
	Email    string
	Role     db.UserRole
	SectorID *int64
}

// CanAccessSector reports whether the user may work in the sector:
// agents and supervisors only in their own sector, admins in all.
func (u User) CanAccessSector(sectorID int64) bool {
	if u.Role == db.UserRoleAdmin {
		return true
	}
	return u.SectorID != nil && *u.SectorID == sectorID
}

// HasRole reports whether the user has one of the roles.
func (u User) HasRole(roles ...db.UserRole) bool {
	for _, r := range roles {
		if u.Role == r {
			return true
		}
	}
	return false
}

type Service struct {
	pool *pgxpool.Pool
	q    *db.Queries
	// passwordChecks counts the passwords compared. The tests of the login limit
	// read it to prove that simultaneous attempts do not check more than the
	// limit allows (#551).
	passwordChecks atomic.Int64
	// loginSlots limits how many logins use the database at the same time. Its
	// capacity is MaxConcurrentLogins (#555).
	loginSlots chan struct{}
	// loginWait is how long a login waits for a free slot (#555).
	loginWait time.Duration
	// loginWaitStarted, when set, is called as soon as a login starts waiting
	// for a free slot. It exists only for the tests: they wait for this signal
	// instead of a fixed delay to prove the wait (#555).
	loginWaitStarted func()
	// compareHash compares the password with the hash, counting the comparison.
	// bcrypt in production; the tests replace it to hold the check (#555).
	compareHash func(hash, password []byte) error
}

// Option changes how the service limits the simultaneous logins. It exists for
// the tests, like the other dependencies of the service (#555).
type Option func(*Service)

// WithLoginLimits sets how many logins run at the same time and how long one
// waits for a free slot, replacing MaxConcurrentLogins and LoginSlotWait.
//
// A limit without slots or without a wait is refused at assembly: it would
// either never let a login use the database or turn every burst into a refusal
// without looking at the credentials at all.
func WithLoginLimits(concurrent int, wait time.Duration) Option {
	if concurrent <= 0 {
		panic("auth: WithLoginLimits needs at least one slot")
	}
	if wait <= 0 {
		panic("auth: WithLoginLimits needs a positive wait")
	}
	return func(s *Service) {
		s.loginSlots = make(chan struct{}, concurrent)
		s.loginWait = wait
	}
}

func NewService(pool *pgxpool.Pool, opts ...Option) *Service {
	s := &Service{
		pool:        pool,
		q:           db.New(pool),
		loginSlots:  make(chan struct{}, MaxConcurrentLogins),
		loginWait:   LoginSlotWait,
		compareHash: bcrypt.CompareHashAndPassword,
	}
	for _, opt := range opts {
		opt(s)
	}
	return s
}

// checkPassword compares the password with the hash, counting the comparison.
func (s *Service) checkPassword(hash, password []byte) error {
	s.passwordChecks.Add(1)
	return s.compareHash(hash, password)
}

// acquireLoginSlot takes the slot that limits how many logins use the database
// at the same time. A queued login waits outside the database, holding no
// connection; if it does not get a slot within loginWait, or the request is
// canceled, it is refused with ErrLoginBusy. The returned function gives the
// slot back and must run however the login ends.
func (s *Service) acquireLoginSlot(ctx context.Context) (func(), error) {
	select {
	case s.loginSlots <- struct{}{}:
		return s.releaseLoginSlot, nil
	default:
	}
	if s.loginWaitStarted != nil {
		s.loginWaitStarted()
	}
	timer := time.NewTimer(s.loginWait)
	defer timer.Stop()
	select {
	case s.loginSlots <- struct{}{}:
		return s.releaseLoginSlot, nil
	case <-timer.C:
		return nil, ErrLoginBusy
	case <-ctx.Done():
		return nil, ErrLoginBusy
	}
}

// releaseLoginSlot gives the slot back after the login ends, even with an
// error or a panic.
func (s *Service) releaseLoginSlot() {
	<-s.loginSlots
}

// dummyHash keeps login timing similar when the e-mail does not exist.
var dummyHash, _ = bcrypt.GenerateFromPassword([]byte("dummy-password"), bcrypt.DefaultCost)

// Login checks the credentials and opens a new session, returning its token.
//
// The logins of an e-mail are checked one at a time: the transaction holds a
// lock of the e-mail while it compares the password, so a burst of guesses
// cannot get more passwords checked than the limit allows (#551). The lock is
// read before the password, so a blocked account is refused even with the right
// password, and only a wrong password counts.
//
// The IP attempt is counted before the password, in its own short transaction
// so the row is not locked during bcrypt, and given back when the password is
// right: an office shares one IP, so the limit has to hold for simultaneous
// attempts without making simultaneous right logins fail (#535, #551).
//
// At most MaxConcurrentLogins logins use the database at once: a burst would
// otherwise keep one connection per login while each waits for the e-mail lock,
// occupying the whole pool (#555). The wait for a slot is outside the database,
// and a login that does not get one is refused with ErrLoginBusy.
func (s *Service) Login(ctx context.Context, email, password, ip string) (string, User, time.Time, error) {
	email = normalizeEmail(email)

	release, err := s.acquireLoginSlot(ctx)
	if err != nil {
		return "", User{}, time.Time{}, err
	}
	defer release()

	if err := s.countIPCheck(ctx, ip); err != nil {
		return "", User{}, time.Time{}, err
	}

	tx, err := s.pool.Begin(ctx)
	if err != nil {
		return "", User{}, time.Time{}, fmt.Errorf("begin login: %w", err)
	}
	defer func() { _ = tx.Rollback(ctx) }()
	q := s.q.WithTx(tx)

	if err := q.LockLoginEmail(ctx, email); err != nil {
		return "", User{}, time.Time{}, fmt.Errorf("lock login: %w", err)
	}
	blocked, err := q.LoginLocked(ctx, db.LoginLockedParams{Scope: scopeEmail, Subject: email})
	if err != nil {
		return "", User{}, time.Time{}, fmt.Errorf("check login lock: %w", err)
	}
	if blocked {
		return "", User{}, time.Time{}, s.refuseLogin(ctx, tx, q, ip)
	}

	u, err := q.GetUserByEmail(ctx, email)
	if errors.Is(err, pgx.ErrNoRows) {
		_ = s.checkPassword(dummyHash, []byte(password))
		return "", User{}, time.Time{}, s.failLogin(ctx, tx, q, email)
	}
	if err != nil {
		return "", User{}, time.Time{}, fmt.Errorf("get user: %w", err)
	}
	if s.checkPassword([]byte(u.PasswordHash), []byte(password)) != nil || !u.Active {
		return "", User{}, time.Time{}, s.failLogin(ctx, tx, q, email)
	}

	return s.openSession(ctx, tx, q, u, email, ip)
}

// openSession is the part of the login that comes after the password check: it
// confirms the user is still the one checked, clears the e-mail attempts, gives
// back the IP attempt and creates the session, all in the login transaction.
func (s *Service) openSession(ctx context.Context, tx pgx.Tx, q *db.Queries, u db.User, email, ip string) (string, User, time.Time, error) {
	token, err := newToken()
	if err != nil {
		return "", User{}, time.Time{}, err
	}
	expiresAt := time.Now().Add(SessionTTL)

	// The password was checked a moment ago: lock the user and make sure the
	// hash is still the one checked, so a password change (or a deactivation)
	// that commits meanwhile does not get a session afterwards.
	locked, err := q.GetUserForUpdate(ctx, u.ID)
	if err != nil {
		return "", User{}, time.Time{}, fmt.Errorf("lock user: %w", err)
	}
	if locked.PasswordHash != u.PasswordHash || !locked.Active {
		return "", User{}, time.Time{}, ErrInvalidCredentials
	}
	if err := ClearLoginAttempts(ctx, q, email); err != nil {
		return "", User{}, time.Time{}, err
	}
	if err := refundLoginAttempt(ctx, q, scopeIP, ip, MaxIPFailures); err != nil {
		return "", User{}, time.Time{}, err
	}
	if err := q.DeleteExpiredUserSessions(ctx, u.ID); err != nil {
		return "", User{}, time.Time{}, fmt.Errorf("delete expired sessions: %w", err)
	}
	if err := q.CreateSession(ctx, db.CreateSessionParams{
		TokenHash: HashToken(token),
		UserID:    u.ID,
		ExpiresAt: expiresAt,
	}); err != nil {
		return "", User{}, time.Time{}, fmt.Errorf("create session: %w", err)
	}
	if err := tx.Commit(ctx); err != nil {
		return "", User{}, time.Time{}, fmt.Errorf("commit login: %w", err)
	}

	return token, User{ID: u.ID, Name: u.Name, Email: u.Email, Role: u.Role, SectorID: u.SectorID}, expiresAt, nil
}

// countIPCheck counts the password check of the IP before it happens, in its
// own transaction, or refuses the login when the IP is blocked.
func (s *Service) countIPCheck(ctx context.Context, ip string) error {
	if _, err := s.q.RegisterLoginAttempt(ctx, db.RegisterLoginAttemptParams{
		Scope: scopeIP, Subject: ip, MaxFailures: MaxIPFailures,
	}); err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return ErrLoginLocked
		}
		return fmt.Errorf("register login attempt: %w", err)
	}
	return nil
}

// failLogin saves the wrong attempt of the e-mail and returns the refusal. The
// IP attempt was already counted before the password check.
func (s *Service) failLogin(ctx context.Context, tx pgx.Tx, q *db.Queries, email string) error {
	if _, err := q.RegisterLoginAttempt(ctx, db.RegisterLoginAttemptParams{
		Scope: scopeEmail, Subject: email, MaxFailures: MaxEmailFailures,
	}); err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return ErrLoginLocked
		}
		return fmt.Errorf("register login attempt: %w", err)
	}
	if err := tx.Commit(ctx); err != nil {
		return fmt.Errorf("commit login: %w", err)
	}
	return ErrInvalidCredentials
}

// refuseLogin ends a login refused before the password, giving back the IP
// attempt counted for it.
func (s *Service) refuseLogin(ctx context.Context, tx pgx.Tx, q *db.Queries, ip string) error {
	if err := refundLoginAttempt(ctx, q, scopeIP, ip, MaxIPFailures); err != nil {
		return err
	}
	if err := tx.Commit(ctx); err != nil {
		return fmt.Errorf("commit login: %w", err)
	}
	return ErrLoginLocked
}

// refundLoginAttempt gives back the attempt counted for a right password.
func refundLoginAttempt(ctx context.Context, q *db.Queries, scope, subject string, maxFailures int32) error {
	if err := q.RefundLoginAttempt(ctx, db.RefundLoginAttemptParams{
		Scope: scope, Subject: subject, MaxFailures: maxFailures,
	}); err != nil {
		return fmt.Errorf("refund login attempt: %w", err)
	}
	if err := q.DeleteEmptyLoginAttempt(ctx, db.DeleteEmptyLoginAttemptParams{
		Scope: scope, Subject: subject,
	}); err != nil {
		return fmt.Errorf("delete empty login attempt: %w", err)
	}
	return nil
}

// ClearLoginAttempts forgets the failed attempts of the e-mail, ending its lock.
func ClearLoginAttempts(ctx context.Context, q *db.Queries, email string) error {
	if err := q.DeleteLoginAttempts(ctx, db.DeleteLoginAttemptsParams{Scope: scopeEmail, Subject: normalizeEmail(email)}); err != nil {
		return fmt.Errorf("delete login attempts: %w", err)
	}
	return nil
}

func normalizeEmail(email string) string {
	return strings.ToLower(strings.TrimSpace(email))
}

// RunCleanup removes the expired sessions and the stale login attempts now and
// at each interval, until the context ends. Without it, the sessions of users
// who never log in again would stay forever.
func (s *Service) RunCleanup(ctx context.Context, interval time.Duration, logger *slog.Logger) {
	ticker := time.NewTicker(interval)
	defer ticker.Stop()
	for {
		if err := s.cleanup(ctx); err != nil && ctx.Err() == nil {
			logger.Error("clean up login data", "error", err)
		}
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
		}
	}
}

func (s *Service) cleanup(ctx context.Context) error {
	return pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) error {
		q := s.q.WithTx(tx)
		if err := q.DeleteExpiredSessions(ctx); err != nil {
			return fmt.Errorf("delete expired sessions: %w", err)
		}
		if err := q.DeleteStaleLoginAttempts(ctx); err != nil {
			return fmt.Errorf("delete stale login attempts: %w", err)
		}
		return nil
	})
}

// Authenticate validates the session token, renews its expiration and returns its user.
func (s *Service) Authenticate(ctx context.Context, token string) (User, time.Time, error) {
	if token == "" {
		return User{}, time.Time{}, ErrInvalidSession
	}
	row, err := s.q.TouchSession(ctx, db.TouchSessionParams{
		TokenHash: HashToken(token),
		ExpiresAt: time.Now().Add(SessionTTL),
	})
	if errors.Is(err, pgx.ErrNoRows) {
		return User{}, time.Time{}, ErrInvalidSession
	}
	if err != nil {
		return User{}, time.Time{}, fmt.Errorf("touch session: %w", err)
	}
	return User{ID: row.ID, Name: row.Name, Email: row.Email, Role: row.Role, SectorID: row.SectorID}, row.ExpiresAt, nil
}

// CheckSession validates the session token without renewing it, for long
// connections that should not keep the session alive on their own.
func (s *Service) CheckSession(ctx context.Context, token string) (User, error) {
	if token == "" {
		return User{}, ErrInvalidSession
	}
	row, err := s.q.GetSessionUser(ctx, HashToken(token))
	if errors.Is(err, pgx.ErrNoRows) {
		return User{}, ErrInvalidSession
	}
	if err != nil {
		return User{}, fmt.Errorf("get session: %w", err)
	}
	return User{ID: row.ID, Name: row.Name, Email: row.Email, Role: row.Role, SectorID: row.SectorID}, nil
}

// Logout ends the session of the token, if it exists.
func (s *Service) Logout(ctx context.Context, token string) error {
	if token == "" {
		return nil
	}
	if err := s.q.DeleteSession(ctx, HashToken(token)); err != nil {
		return fmt.Errorf("delete session: %w", err)
	}
	return nil
}

func newToken() (string, error) {
	b := make([]byte, 32)
	if _, err := rand.Read(b); err != nil {
		return "", fmt.Errorf("generate token: %w", err)
	}
	return base64.RawURLEncoding.EncodeToString(b), nil
}

// HashToken is how a session token is stored: sessions keep only its hash.
func HashToken(token string) string {
	sum := sha256.Sum256([]byte(token))
	return hex.EncodeToString(sum[:])
}
