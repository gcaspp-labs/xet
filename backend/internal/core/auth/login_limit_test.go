package auth_test

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"log"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"sync"
	"testing"
	"time"

	"github.com/go-chi/chi/v5"
	"golang.org/x/crypto/bcrypt"

	"github.com/gcaspp-labs/xet/backend/internal/core/auth"
	"github.com/gcaspp-labs/xet/backend/internal/db"
)

const wrongPassword = "Errada#Azul47"

func loginServer(t *testing.T, e *testEnv, opts ...auth.Option) (*httptest.Server, *auth.Service) {
	t.Helper()
	svc := auth.NewService(e.Pool, opts...)
	return serveLogin(t, svc, nil), svc
}

func serveLogin(t *testing.T, svc *auth.Service, logw io.Writer, middleware ...func(http.Handler) http.Handler) *httptest.Server {
	t.Helper()
	r := chi.NewRouter()
	for _, m := range middleware {
		r.Use(m)
	}
	auth.NewHandler(slog.New(slog.NewTextHandler(io.Discard, nil)), svc, true, true).Routes(r)
	srv := httptest.NewUnstartedServer(r)
	if logw != nil {
		srv.Config.ErrorLog = log.New(logw, "", 0)
	}
	srv.Start()
	t.Cleanup(srv.Close)
	return srv
}

func cancelRequestOn(signal <-chan struct{}) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			ctx, cancel := context.WithCancel(r.Context())
			defer cancel()
			go func() {
				select {
				case <-signal:
					cancel()
				case <-ctx.Done():
				}
			}()
			next.ServeHTTP(w, r.WithContext(ctx))
		})
	}
}

func postLogin(ctx context.Context, url, email, password string) int {
	status, _ := postLoginBody(ctx, url, email, password)
	return status
}

func postLoginBody(ctx context.Context, url, email, password string) (int, map[string]string) {
	body, err := json.Marshal(map[string]string{"email": email, "password": password})
	if err != nil {
		return 0, nil
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, url+"/auth/login", bytes.NewReader(body))
	if err != nil {
		return 0, nil
	}
	req.Header.Set("Content-Type", "application/json")
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		return 0, nil
	}
	defer resp.Body.Close()
	raw, _ := io.ReadAll(resp.Body)
	out := map[string]string{}
	_ = json.Unmarshal(raw, &out)
	return resp.StatusCode, out
}

type holdPasswordCheck struct {
	started chan struct{}
	tokens  chan struct{}
}

func newHoldPasswordCheck(svc *auth.Service, password string) *holdPasswordCheck {
	h := &holdPasswordCheck{started: make(chan struct{}, 64), tokens: make(chan struct{}, 64)}
	svc.SetPasswordCheck(func(hash, given []byte) error {
		if string(given) != password {
			return bcrypt.CompareHashAndPassword(hash, given)
		}
		h.started <- struct{}{}
		<-h.tokens
		return bcrypt.CompareHashAndPassword(hash, given)
	})
	return h
}

func (h *holdPasswordCheck) ReleaseOne() { h.tokens <- struct{}{} }

func (h *holdPasswordCheck) ReleaseAll(n int) {
	for range n {
		h.ReleaseOne()
	}
}

func (h *holdPasswordCheck) WaitStarted(t *testing.T, count int) {
	t.Helper()
	for range count {
		select {
		case <-h.started:
		case <-time.After(15 * time.Second):
			t.Fatalf("only %d logins reached the password check, want %d", count-1, count)
		}
	}
}

func (e *testEnv) loginStatus(email, password string) int {
	e.T.Helper()
	return e.Do(http.MethodPost, "/api/auth/login", "", map[string]string{"email": email, "password": password}).Status
}

func (e *testEnv) failLogins(email string, times int) {
	e.T.Helper()
	for i := range times {
		if status := e.loginStatus(email, wrongPassword); status != http.StatusUnauthorized {
			e.T.Fatalf("%s, wrong attempt %d: status %d, want 401", email, i+1, status)
		}
	}
}

func (e *testEnv) seedFailures(ip string, failures int) {
	e.T.Helper()
	if _, err := e.Pool.Exec(e.T.Context(),
		"insert into login_attempts (scope, subject, failures, last_failure_at) values ('ip', $1, $2, now())", ip, failures); err != nil {
		e.T.Fatal(err)
	}
}

func (e *testEnv) ageAttempts(minutes int) {
	e.T.Helper()
	if _, err := e.Pool.Exec(e.T.Context(), `update login_attempts
		set last_failure_at = last_failure_at - make_interval(mins => $1),
			locked_until = locked_until - make_interval(mins => $1)`, minutes); err != nil {
		e.T.Fatal(err)
	}
}

func TestLoginLocksAfterEmailFailures(t *testing.T) {
	t.Parallel()
	e := newTestEnv(t, nil)
	sector := e.Sector("Contabilidade")
	e.User("ana@exemplo.com", db.UserRoleAgent, &sector.ID)
	e.User("bia@exemplo.com", db.UserRoleAgent, &sector.ID)

	e.failLogins("ana@exemplo.com", auth.MaxEmailFailures)

	resp := e.Do(http.MethodPost, "/api/auth/login", "", map[string]string{"email": "ANA@exemplo.com", "password": testPassword})
	if resp.Status != http.StatusTooManyRequests || resp.Body["error"] == "" {
		t.Fatalf("locked login: status %d, body %v", resp.Status, resp.Body)
	}
	if status := e.loginStatus("bia@exemplo.com", testPassword); status != http.StatusOK {
		t.Fatalf("other user: status %d", status)
	}

	e.ageAttempts(14)
	if status := e.loginStatus("ana@exemplo.com", testPassword); status != http.StatusTooManyRequests {
		t.Fatalf("before the end of the lock: status %d", status)
	}
	e.ageAttempts(2)
	if status := e.loginStatus("ana@exemplo.com", testPassword); status != http.StatusOK {
		t.Fatalf("after the lock: status %d", status)
	}
}

func TestLoginLockDoesNotRevealUnknownEmail(t *testing.T) {
	t.Parallel()
	e := newTestEnv(t, nil)

	e.failLogins("nao@existe.com", auth.MaxEmailFailures)
	if status := e.loginStatus("nao@existe.com", wrongPassword); status != http.StatusTooManyRequests {
		t.Fatalf("unknown e-mail: status %d", status)
	}
}

func TestLoginFailuresStartOverOnSuccessAndWithTime(t *testing.T) {
	t.Parallel()
	e := newTestEnv(t, nil)
	sector := e.Sector("Contabilidade")
	e.User("ana@exemplo.com", db.UserRoleAgent, &sector.ID)

	e.failLogins("ana@exemplo.com", auth.MaxEmailFailures-1)
	if status := e.loginStatus("ana@exemplo.com", testPassword); status != http.StatusOK {
		t.Fatalf("right password: status %d", status)
	}

	e.failLogins("ana@exemplo.com", auth.MaxEmailFailures-1)
	e.ageAttempts(16)
	e.failLogins("ana@exemplo.com", auth.MaxEmailFailures-1)
	if status := e.loginStatus("ana@exemplo.com", testPassword); status != http.StatusOK {
		t.Fatalf("after old failures: status %d", status)
	}
}

func TestLoginAcceptsSimultaneousCorrectLogins(t *testing.T) {
	t.Parallel()
	e := newTestEnv(t, nil)
	sector := e.Sector("Contabilidade")
	u := e.User("ana@exemplo.com", db.UserRoleAgent, &sector.ID)
	hash, err := bcrypt.GenerateFromPassword([]byte(testPassword), bcrypt.DefaultCost)
	if err != nil {
		t.Fatal(err)
	}
	if _, err := e.Pool.Exec(t.Context(), "update users set password_hash = $1 where id = $2", string(hash), u.ID); err != nil {
		t.Fatal(err)
	}

	const attempts = 6
	srv, _ := loginServer(t, e, auth.WithLoginLimits(auth.MaxConcurrentLogins, time.Minute))
	statuses := make([]int, attempts)
	var wg sync.WaitGroup
	for i := range attempts {
		wg.Go(func() {
			statuses[i] = postLogin(t.Context(), srv.URL, "ana@exemplo.com", testPassword)
		})
	}
	wg.Wait()

	for i, status := range statuses {
		if status != http.StatusOK {
			t.Fatalf("simultaneous login %d: status %d, want 200", i+1, status)
		}
	}
	var rows int
	if err := e.Pool.QueryRow(t.Context(), "select count(*) from login_attempts").Scan(&rows); err != nil {
		t.Fatal(err)
	}
	if rows != 0 {
		t.Fatalf("right logins counted as attempts: %d", rows)
	}
}

func TestLoginLimitHoldsUnderConcurrency(t *testing.T) {
	t.Parallel()
	e := newTestEnv(t, nil)
	sector := e.Sector("Contabilidade")
	e.User("ana@exemplo.com", db.UserRoleAgent, &sector.ID)
	srv, svc := loginServer(t, e)

	const attempts = 20
	statuses := make([]int, attempts)
	var wg sync.WaitGroup
	for i := range attempts {
		wg.Go(func() {
			statuses[i] = postLogin(t.Context(), srv.URL, "ana@exemplo.com", wrongPassword)
		})
	}
	wg.Wait()

	counts := map[int]int{}
	for _, status := range statuses {
		counts[status]++
	}
	if counts[http.StatusUnauthorized] != auth.MaxEmailFailures || counts[http.StatusTooManyRequests] != attempts-auth.MaxEmailFailures {
		t.Fatalf("statuses: %v, want %d checked passwords and the rest locked", counts, auth.MaxEmailFailures)
	}
	if checked := svc.PasswordChecks(); checked != auth.MaxEmailFailures {
		t.Fatalf("passwords checked: %d, want %d", checked, auth.MaxEmailFailures)
	}
}

func TestLoginCorrectPasswordDuringBurstIsLocked(t *testing.T) {
	t.Parallel()
	e := newTestEnv(t, nil)
	sector := e.Sector("Contabilidade")
	e.User("ana@exemplo.com", db.UserRoleAgent, &sector.ID)
	srv, svc := loginServer(t, e)

	const burst = 24
	var wg sync.WaitGroup
	for range burst {
		wg.Go(func() {
			_ = postLogin(t.Context(), srv.URL, "ana@exemplo.com", wrongPassword)
		})
	}

	deadline := time.Now().Add(10 * time.Second)
	for svc.PasswordChecks() < auth.MaxEmailFailures {
		if time.Now().After(deadline) {
			t.Fatalf("passwords checked: %d, want the burst to reach %d", svc.PasswordChecks(), auth.MaxEmailFailures)
		}
		time.Sleep(2 * time.Millisecond)
	}
	if status := postLogin(t.Context(), srv.URL, "ana@exemplo.com", testPassword); status != http.StatusTooManyRequests {
		t.Fatalf("right password during the burst: status %d, want 429", status)
	}
	wg.Wait()
}

func TestLoginIPLimitHoldsUnderConcurrency(t *testing.T) {
	t.Parallel()
	e := newTestEnv(t, nil)
	const attempts = 40
	srv, svc := loginServer(t, e, auth.WithLoginLimits(attempts, auth.LoginSlotWait))

	statuses := make([]int, attempts)
	var wg sync.WaitGroup
	for i := range attempts {
		wg.Go(func() {
			statuses[i] = postLogin(t.Context(), srv.URL, fmt.Sprintf("nao%d@exemplo.com", i), wrongPassword)
		})
	}
	wg.Wait()

	counts := map[int]int{}
	for _, status := range statuses {
		counts[status]++
	}
	if counts[http.StatusUnauthorized] != auth.MaxIPFailures || counts[http.StatusTooManyRequests] != attempts-auth.MaxIPFailures {
		t.Fatalf("statuses: %v, want %d checked passwords and the rest locked", counts, auth.MaxIPFailures)
	}
	if checked := svc.PasswordChecks(); checked != auth.MaxIPFailures {
		t.Fatalf("passwords checked: %d, want %d", checked, auth.MaxIPFailures)
	}
}

func TestLoginLocksAfterIPFailures(t *testing.T) {
	t.Parallel()
	e := newTestEnv(t, nil)
	sector := e.Sector("Contabilidade")
	e.User("ana@exemplo.com", db.UserRoleAgent, &sector.ID)
	e.seedFailures("127.0.0.1", auth.MaxIPFailures-2)

	if status := e.loginStatus("ana@exemplo.com", testPassword); status != http.StatusOK {
		t.Fatalf("right password: status %d", status)
	}
	e.failLogins("outro@exemplo.com", 1)
	e.failLogins("mais-um@exemplo.com", 1)
	if status := e.loginStatus("ana@exemplo.com", testPassword); status != http.StatusTooManyRequests {
		t.Fatalf("locked IP: status %d", status)
	}

	var rows int
	if err := e.Pool.QueryRow(t.Context(), "select count(*) from login_attempts where subject = 'ana@exemplo.com'").Scan(&rows); err != nil {
		t.Fatal(err)
	}
	if rows != 0 {
		t.Fatalf("e-mail attempts counted during the IP lock: %d", rows)
	}
}

func TestLoginIPBehindProxy(t *testing.T) {
	t.Parallel()
	e := newTestEnv(t, nil)
	sector := e.Sector("Contabilidade")
	e.User("ana@exemplo.com", db.UserRoleAgent, &sector.ID)
	e.seedFailures("203.0.113.1", auth.MaxIPFailures)
	if _, err := e.Pool.Exec(t.Context(), "update login_attempts set locked_until = now() + interval '15 minutes'"); err != nil {
		t.Fatal(err)
	}

	r := chi.NewRouter()
	auth.NewHandler(slog.New(slog.NewTextHandler(io.Discard, nil)), auth.NewService(e.Pool), true, true).Routes(r)
	proxied := httptest.NewServer(r)
	t.Cleanup(proxied.Close)

	cases := []struct {
		name      string
		url       string
		forwarded string
		want      int
	}{
		{"trusted proxy, locked IP", proxied.URL, "203.0.113.1", http.StatusTooManyRequests},
		{"trusted proxy, the client cannot forge the last value", proxied.URL, "198.51.100.9, 203.0.113.1", http.StatusTooManyRequests},
		{"trusted proxy, other IP", proxied.URL, "198.51.100.9", http.StatusOK},
		{"no proxy, the header is ignored", e.URL + "/api", "203.0.113.1", http.StatusOK},
	}
	for _, tc := range cases {
		body, err := json.Marshal(map[string]string{"email": "ana@exemplo.com", "password": testPassword})
		if err != nil {
			t.Fatal(err)
		}
		req, err := http.NewRequestWithContext(t.Context(), http.MethodPost, tc.url+"/auth/login", bytes.NewReader(body))
		if err != nil {
			t.Fatal(err)
		}
		req.Header.Set("Content-Type", "application/json")
		req.Header.Set("X-Forwarded-For", tc.forwarded)
		resp, err := http.DefaultClient.Do(req)
		if err != nil {
			t.Fatal(err)
		}
		_ = resp.Body.Close()
		if resp.StatusCode != tc.want {
			t.Fatalf("%s: status %d, want %d", tc.name, resp.StatusCode, tc.want)
		}
	}
}

func TestCleanupRemovesExpiredLoginData(t *testing.T) {
	t.Parallel()
	e := newTestEnv(t, nil)
	sector := e.Sector("Contabilidade")
	gone := e.User("ana@exemplo.com", db.UserRoleAgent, &sector.ID)
	active := e.User("bia@exemplo.com", db.UserRoleAgent, &sector.ID)
	ctx := t.Context()

	if err := e.Q.CreateSession(ctx, db.CreateSessionParams{TokenHash: "expired", UserID: gone.ID, ExpiresAt: time.Now().Add(-time.Minute)}); err != nil {
		t.Fatal(err)
	}
	if err := e.Q.CreateSession(ctx, db.CreateSessionParams{TokenHash: "valid", UserID: active.ID, ExpiresAt: time.Now().Add(time.Hour)}); err != nil {
		t.Fatal(err)
	}
	if _, err := e.Pool.Exec(ctx, `insert into login_attempts (scope, subject, failures, last_failure_at, locked_until) values
		('email', 'velha@exemplo.com', 2, now() - interval '16 minutes', null),
		('email', 'recente@exemplo.com', 2, now() - interval '1 minute', null),
		('email', 'bloqueada@exemplo.com', 5, now() - interval '16 minutes', now() + interval '1 minute')`); err != nil {
		t.Fatal(err)
	}

	cleanupCtx, stop := context.WithCancel(ctx)
	var wg sync.WaitGroup
	wg.Go(func() {
		auth.NewService(e.Pool).RunCleanup(cleanupCtx, 20*time.Millisecond, slog.New(slog.NewTextHandler(io.Discard, nil)))
	})
	t.Cleanup(func() {
		stop()
		wg.Wait()
	})

	deadline := time.Now().Add(5 * time.Second)
	for e.Count("sessions") != 1 || e.Count("login_attempts") != 2 {
		if time.Now().After(deadline) {
			t.Fatalf("sessions = %d, attempts = %d", e.Count("sessions"), e.Count("login_attempts"))
		}
		time.Sleep(10 * time.Millisecond)
	}

	var token string
	if err := e.Pool.QueryRow(ctx, "select token_hash from sessions").Scan(&token); err != nil {
		t.Fatal(err)
	}
	if token != "valid" {
		t.Fatalf("remaining session: %s", token)
	}
	var subjects int
	if err := e.Pool.QueryRow(ctx, "select count(*) from login_attempts where subject in ('recente@exemplo.com', 'bloqueada@exemplo.com')").Scan(&subjects); err != nil {
		t.Fatal(err)
	}
	if subjects != 2 {
		t.Fatalf("recent and locked attempts must stay, got %d", subjects)
	}
}

const loginBusyMessage = "Muitos acessos ao mesmo tempo. Tente de novo em instantes."

func TestLoginLimitsLoginsUsingDatabase(t *testing.T) {
	t.Parallel()
	e := newTestEnv(t, nil)
	sector := e.Sector("Contabilidade")
	srv, svc := loginServer(t, e, auth.WithLoginLimits(auth.MaxConcurrentLogins, time.Minute))
	hold := newHoldPasswordCheck(svc, wrongPassword)
	var releaseOnce sync.Once
	releaseAll := func() { releaseOnce.Do(func() { hold.ReleaseAll(64) }) }
	t.Cleanup(releaseAll)

	const attempts = auth.MaxConcurrentLogins + 2
	for i := range attempts {
		e.User(fmt.Sprintf("nao%d@exemplo.com", i), db.UserRoleAgent, &sector.ID)
	}
	statuses := make([]int, attempts)
	var wg sync.WaitGroup
	for i := range attempts {
		wg.Go(func() {
			statuses[i] = postLogin(t.Context(), srv.URL, fmt.Sprintf("nao%d@exemplo.com", i), wrongPassword)
		})
	}

	hold.WaitStarted(t, auth.MaxConcurrentLogins)

	select {
	case <-hold.started:
		t.Fatal("a login beyond the limit reached the database")
	case <-time.After(100 * time.Millisecond):
	}

	maxAcquired := 0
	for deadline := time.Now().Add(200 * time.Millisecond); time.Now().Before(deadline); {
		if n := int(e.Pool.Stat().AcquiredConns()); n > maxAcquired {
			maxAcquired = n
		}
	}
	if maxAcquired == 0 {
		t.Fatal("no connection measured during the burst")
	}
	if maxAcquired > auth.MaxConcurrentLogins {
		t.Fatalf("connections used by the logins: %d, want at most %d", maxAcquired, auth.MaxConcurrentLogins)
	}

	releaseAll()
	wg.Wait()
	for i, status := range statuses {
		if status != http.StatusUnauthorized {
			t.Fatalf("simultaneous login %d: status %d, want 401", i+1, status)
		}
	}
}

func TestLoginRefusesWhenAllSlotsBusy(t *testing.T) {
	t.Parallel()
	e := newTestEnv(t, nil)
	sector := e.Sector("Contabilidade")
	wait := 100 * time.Millisecond
	srv, svc := loginServer(t, e, auth.WithLoginLimits(auth.MaxConcurrentLogins, wait))
	hold := newHoldPasswordCheck(svc, wrongPassword)
	var releaseOnce sync.Once
	releaseAll := func() { releaseOnce.Do(func() { hold.ReleaseAll(64) }) }
	t.Cleanup(releaseAll)

	var wg sync.WaitGroup
	for i := range auth.MaxConcurrentLogins {
		e.User(fmt.Sprintf("bloqueia%d@exemplo.com", i), db.UserRoleAgent, &sector.ID)
		wg.Go(func() {
			postLogin(t.Context(), srv.URL, fmt.Sprintf("bloqueia%d@exemplo.com", i), wrongPassword)
		})
	}
	hold.WaitStarted(t, auth.MaxConcurrentLogins)

	email := "espera@exemplo.com"
	started := time.Now()
	status, body := postLoginBody(t.Context(), srv.URL, email, wrongPassword)
	if elapsed := time.Since(started); elapsed < wait {
		t.Fatalf("refusal after %s, want at least the wait of %s", elapsed, wait)
	}
	if status != http.StatusTooManyRequests {
		t.Fatalf("login with all slots busy: status %d, want 429", status)
	}
	if body["error"] != loginBusyMessage {
		t.Fatalf("busy message: %q, want %q", body["error"], loginBusyMessage)
	}

	releaseAll()
	wg.Wait()

	failures := func(query string, args ...any) int {
		var n int
		if err := e.Pool.QueryRow(t.Context(), query, args...).Scan(&n); err != nil {
			t.Fatal(err)
		}
		return n
	}
	if got := failures("select coalesce((select failures from login_attempts where scope = 'ip' and subject = $1), 0)", "127.0.0.1"); got != auth.MaxConcurrentLogins {
		t.Fatalf("IP attempts after the refusal: %d, want only the %d of the burst", got, auth.MaxConcurrentLogins)
	}
	if got := failures("select count(*) from login_attempts where scope = 'email' and subject = $1", email); got != 0 {
		t.Fatalf("e-mail attempts after the refusal: %d, want 0", got)
	}
}

func TestLoginWaitsForSlotWithinDeadline(t *testing.T) {
	t.Parallel()
	e := newTestEnv(t, nil)
	sector := e.Sector("Contabilidade")
	e.User("ana@exemplo.com", db.UserRoleAgent, &sector.ID)
	waiting := make(chan struct{}, 1)
	srv, svc := loginServer(t, e,
		auth.WithLoginLimits(auth.MaxConcurrentLogins, time.Minute),
		auth.WithLoginWaitStarted(func() { waiting <- struct{}{} }),
	)
	hold := newHoldPasswordCheck(svc, wrongPassword)
	var releaseOnce sync.Once
	releaseAll := func() { releaseOnce.Do(func() { hold.ReleaseAll(64) }) }
	t.Cleanup(releaseAll)

	var wg sync.WaitGroup
	for i := range auth.MaxConcurrentLogins {
		e.User(fmt.Sprintf("bloqueia%d@exemplo.com", i), db.UserRoleAgent, &sector.ID)
		wg.Go(func() {
			postLogin(t.Context(), srv.URL, fmt.Sprintf("bloqueia%d@exemplo.com", i), wrongPassword)
		})
	}
	hold.WaitStarted(t, auth.MaxConcurrentLogins)

	done := make(chan int, 1)
	go func() {
		done <- postLogin(t.Context(), srv.URL, "ana@exemplo.com", testPassword)
	}()
	select {
	case <-waiting:
	case <-time.After(15 * time.Second):
		t.Fatal("the right login did not wait for a free slot")
	}

	hold.ReleaseOne()
	select {
	case status := <-done:
		if status != http.StatusOK {
			t.Fatalf("waiter after a freed slot: status %d, want 200", status)
		}
	case <-time.After(30 * time.Second):
		t.Fatal("waiter did not proceed after a slot was freed")
	}

	releaseAll()
	wg.Wait()

	var sessions int
	if err := e.Pool.QueryRow(t.Context(), "select count(*) from sessions where user_id = (select id from users where email = 'ana@exemplo.com')").Scan(&sessions); err != nil {
		t.Fatal(err)
	}
	if sessions != 1 {
		t.Fatalf("sessions of the waiter: %d, want 1", sessions)
	}
}

func TestLoginGivesBackSlotAfterFailure(t *testing.T) {
	t.Parallel()
	e := newTestEnv(t, nil)
	sector := e.Sector("Contabilidade")
	e.User("ana@exemplo.com", db.UserRoleAgent, &sector.ID)

	for i := range auth.MaxConcurrentLogins * 3 {
		email := fmt.Sprintf("nao%d@exemplo.com", i)
		e.User(email, db.UserRoleAgent, &sector.ID)
		if status := e.loginStatus(email, wrongPassword); status != http.StatusUnauthorized {
			t.Fatalf("wrong attempt %d: status %d, want 401", i+1, status)
		}
	}

	e.User("bloqueada@exemplo.com", db.UserRoleAgent, &sector.ID)
	e.failLogins("bloqueada@exemplo.com", auth.MaxEmailFailures)
	if status := e.loginStatus("bloqueada@exemplo.com", testPassword); status != http.StatusTooManyRequests {
		t.Fatalf("blocked e-mail: status %d, want 429", status)
	}

	if status := e.loginStatus("ana@exemplo.com", testPassword); status != http.StatusOK {
		t.Fatalf("right login after the failures: status %d, want 200", status)
	}
}

func TestLoginGivesBackSlotOnPanic(t *testing.T) {
	t.Parallel()
	e := newTestEnv(t, nil)
	const panickingPassword = "Panico#Azul47"
	svc := auth.NewService(e.Pool, auth.WithLoginLimits(1, 200*time.Millisecond))
	svc.SetPasswordCheck(func(hash, given []byte) error {
		if string(given) == panickingPassword {
			panic("password check panic")
		}
		return bcrypt.CompareHashAndPassword(hash, given)
	})
	srv := serveLogin(t, svc, io.Discard)

	if status := postLogin(t.Context(), srv.URL, "nao@exemplo.com", panickingPassword); status != 0 {
		t.Fatalf("panicking login: status %d, want the connection closed by the panic", status)
	}

	status, _ := postLoginBody(t.Context(), srv.URL, "nao@exemplo.com", wrongPassword)
	if status != http.StatusUnauthorized {
		t.Fatalf("login after the panic: status %d, want 401", status)
	}
}

func TestLoginCanceledWhileWaitingForSlot(t *testing.T) {
	t.Parallel()
	e := newTestEnv(t, nil)
	sector := e.Sector("Contabilidade")
	e.User("ana@exemplo.com", db.UserRoleAgent, &sector.ID)

	waiting := make(chan struct{}, 1)
	svc := auth.NewService(e.Pool,
		auth.WithLoginLimits(auth.MaxConcurrentLogins, time.Minute),
		auth.WithLoginWaitStarted(func() { waiting <- struct{}{} }),
	)
	busy := serveLogin(t, svc, nil)
	cancel := make(chan struct{})
	queued := serveLogin(t, svc, nil, cancelRequestOn(cancel))

	hold := newHoldPasswordCheck(svc, wrongPassword)
	var releaseOnce sync.Once
	releaseAll := func() { releaseOnce.Do(func() { hold.ReleaseAll(64) }) }
	t.Cleanup(releaseAll)

	var wg sync.WaitGroup
	for i := range auth.MaxConcurrentLogins {
		e.User(fmt.Sprintf("bloqueia%d@exemplo.com", i), db.UserRoleAgent, &sector.ID)
		wg.Go(func() {
			postLogin(t.Context(), busy.URL, fmt.Sprintf("bloqueia%d@exemplo.com", i), wrongPassword)
		})
	}
	hold.WaitStarted(t, auth.MaxConcurrentLogins)

	type login struct {
		status int
		body   map[string]string
	}
	done := make(chan login, 1)
	go func() {
		status, body := postLoginBody(t.Context(), queued.URL, "ana@exemplo.com", testPassword)
		done <- login{status, body}
	}()
	select {
	case <-waiting:
	case <-time.After(15 * time.Second):
		t.Fatal("the login did not wait for a free slot")
	}

	close(cancel)
	select {
	case got := <-done:
		if got.status != http.StatusTooManyRequests || got.body["error"] != loginBusyMessage {
			t.Fatalf("canceled login: status %d, body %v, want 429 with the busy message", got.status, got.body)
		}
	case <-time.After(30 * time.Second):
		t.Fatal("the canceled login did not return")
	}

	releaseAll()
	wg.Wait()

	var ipFailures, emailAttempts int
	if err := e.Pool.QueryRow(t.Context(),
		"select coalesce((select failures from login_attempts where scope = 'ip' and subject = $1), 0)", "127.0.0.1").Scan(&ipFailures); err != nil {
		t.Fatal(err)
	}
	if ipFailures != auth.MaxConcurrentLogins {
		t.Fatalf("IP attempts after the canceled wait: %d, want only the %d of the blockers", ipFailures, auth.MaxConcurrentLogins)
	}
	if err := e.Pool.QueryRow(t.Context(),
		"select count(*) from login_attempts where scope = 'email' and subject = $1", "ana@exemplo.com").Scan(&emailAttempts); err != nil {
		t.Fatal(err)
	}
	if emailAttempts != 0 {
		t.Fatalf("e-mail attempts of the canceled wait: %d, want 0", emailAttempts)
	}

	if status := postLogin(t.Context(), busy.URL, "ana@exemplo.com", testPassword); status != http.StatusOK {
		t.Fatalf("login after the canceled wait: status %d, want 200", status)
	}
}
