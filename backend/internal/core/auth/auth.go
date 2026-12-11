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

const SessionTTL = 12 * time.Hour

const (
	MaxEmailFailures = 5
	MaxIPFailures    = 30
)

const CleanupInterval = time.Hour

const MaxConcurrentLogins = 4

const LoginSlotWait = 5 * time.Second

const (
	scopeEmail = "email"
	scopeIP    = "ip"
)

var (
	ErrInvalidCredentials = errors.New("invalid credentials")
	ErrInvalidSession     = errors.New("invalid session")
	ErrLoginLocked        = errors.New("login temporarily locked")
	ErrLoginBusy          = errors.New("login busy")
)

type User struct {
	ID       int64
	Name     string
	Nickname string
	Email    string
	Role     db.UserRole
	SectorID *int64
}

// SectorScope é o filtro de setor de quem lista chamados: nil para o
// administrador (todos os setores), senão o setor do próprio usuário; ok é
// falso para quem não tem setor e não vê nenhum.
func (u User) SectorScope() (*int64, bool) {
	if u.Role == db.UserRoleAdmin {
		return nil, true
	}
	if u.SectorID == nil {
		return nil, false
	}
	return u.SectorID, true
}

func (u User) CanAccessSector(sectorID int64) bool {
	scope, ok := u.SectorScope()
	return ok && (scope == nil || *scope == sectorID)
}

func (u User) HasRole(roles ...db.UserRole) bool {
	for _, r := range roles {
		if u.Role == r {
			return true
		}
	}
	return false
}

type Service struct {
	pool             *pgxpool.Pool
	q                *db.Queries
	passwordChecks   atomic.Int64
	loginSlots       chan struct{}
	loginWait        time.Duration
	loginWaitStarted func()
	compareHash      func(hash, password []byte) error
}

type Option func(*Service)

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

func (s *Service) checkPassword(hash, password []byte) error {
	s.passwordChecks.Add(1)
	return s.compareHash(hash, password)
}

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

func (s *Service) releaseLoginSlot() {
	<-s.loginSlots
}

var dummyHash, _ = bcrypt.GenerateFromPassword([]byte("dummy-password"), bcrypt.DefaultCost)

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

func (s *Service) openSession(ctx context.Context, tx pgx.Tx, q *db.Queries, u db.User, email, ip string) (string, User, time.Time, error) {
	token, err := newToken()
	if err != nil {
		return "", User{}, time.Time{}, err
	}
	expiresAt := time.Now().Add(SessionTTL)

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

	return token, User{ID: u.ID, Name: u.Name, Nickname: u.Nickname, Email: u.Email, Role: u.Role, SectorID: u.SectorID}, expiresAt, nil
}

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

func (s *Service) refuseLogin(ctx context.Context, tx pgx.Tx, q *db.Queries, ip string) error {
	if err := refundLoginAttempt(ctx, q, scopeIP, ip, MaxIPFailures); err != nil {
		return err
	}
	if err := tx.Commit(ctx); err != nil {
		return fmt.Errorf("commit login: %w", err)
	}
	return ErrLoginLocked
}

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

func ClearLoginAttempts(ctx context.Context, q *db.Queries, email string) error {
	if err := q.DeleteLoginAttempts(ctx, db.DeleteLoginAttemptsParams{Scope: scopeEmail, Subject: normalizeEmail(email)}); err != nil {
		return fmt.Errorf("delete login attempts: %w", err)
	}
	return nil
}

func normalizeEmail(email string) string {
	return strings.ToLower(strings.TrimSpace(email))
}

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
	return User{ID: row.ID, Name: row.Name, Nickname: row.Nickname, Email: row.Email, Role: row.Role, SectorID: row.SectorID}, row.ExpiresAt, nil
}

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
	return User{ID: row.ID, Name: row.Name, Nickname: row.Nickname, Email: row.Email, Role: row.Role, SectorID: row.SectorID}, nil
}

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

func HashToken(token string) string {
	sum := sha256.Sum256([]byte(token))
	return hex.EncodeToString(sum[:])
}
