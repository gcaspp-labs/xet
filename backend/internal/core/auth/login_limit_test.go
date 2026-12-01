package auth_test

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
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

// loginServer starts the login route with a service the test can inspect.
func loginServer(t *testing.T, e *testEnv) (*httptest.Server, *auth.Service) {
	t.Helper()
	svc := auth.NewService(e.Pool)
	r := chi.NewRouter()
	auth.NewHandler(slog.New(slog.NewTextHandler(io.Discard, nil)), svc, true, true).Routes(r)
	srv := httptest.NewServer(r)
	t.Cleanup(srv.Close)
	return srv, svc
}

// postLogin returns the status of a login. It does not touch testing.T, so it
// can run on the goroutines of a simultaneous burst.
func postLogin(ctx context.Context, url, email, password string) int {
	body, err := json.Marshal(map[string]string{"email": email, "password": password})
	if err != nil {
		return 0
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, url+"/auth/login", bytes.NewReader(body))
	if err != nil {
		return 0
	}
	req.Header.Set("Content-Type", "application/json")
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		return 0
	}
	defer resp.Body.Close()
	_, _ = io.Copy(io.Discard, resp.Body)
	return resp.StatusCode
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

// seedFailures saves the failed attempts of an IP, without the cost of bcrypt.
func (e *testEnv) seedFailures(ip string, failures int) {
	e.T.Helper()
	if _, err := e.Pool.Exec(e.T.Context(),
		"insert into login_attempts (scope, subject, failures, last_failure_at) values ('ip', $1, $2, now())", ip, failures); err != nil {
		e.T.Fatal(err)
	}
}

// ageAttempts moves the attempts back in time, as if the minutes had passed.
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

	// Locked even with the right password, and whatever the case of the e-mail.
	resp := e.Do(http.MethodPost, "/api/auth/login", "", map[string]string{"email": "ANA@exemplo.com", "password": testPassword})
	if resp.Status != http.StatusTooManyRequests || resp.Body["error"] == "" {
		t.Fatalf("locked login: status %d, body %v", resp.Status, resp.Body)
	}
	if status := e.loginStatus("bia@exemplo.com", testPassword); status != http.StatusOK {
		t.Fatalf("other user: status %d", status)
	}

	// Attempts during the lock do not extend it.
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
	// A senha com o custo padrão do bcrypt leva o tempo da aplicação real. Com o
	// custo mínimo dos testes, a conferência é rápida demais e as limpezas de um
	// login se intercalam com o cadastro do outro, escondendo a corrida (#535).
	hash, err := bcrypt.GenerateFromPassword([]byte(testPassword), bcrypt.DefaultCost)
	if err != nil {
		t.Fatal(err)
	}
	if _, err := e.Pool.Exec(t.Context(), "update users set password_hash = $1 where id = $2", string(hash), u.ID); err != nil {
		t.Fatal(err)
	}

	// Um login certo não gasta o limite de tentativas erradas: com a contagem
	// antes da senha, os últimos logins simultâneos recebiam 429 (#535).
	const attempts = 6
	statuses := make([]int, attempts)
	var wg sync.WaitGroup
	for i := range attempts {
		wg.Go(func() {
			statuses[i] = e.loginStatus("ana@exemplo.com", testPassword)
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
	// O contador podia ficar em 5 com as 20 senhas conferidas (#551): o que
	// prova o limite é o número de conferências.
	if checked := svc.PasswordChecks(); checked != auth.MaxEmailFailures {
		t.Fatalf("passwords checked: %d, want %d", checked, auth.MaxEmailFailures)
	}
}

// Uma senha certa que chega no meio de uma rajada de senhas erradas não pode
// ser conferida: a conta já gastou as 5 conferências do período (#551).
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

	// Espera a rajada gastar as conferências do e-mail; a certa chega com as
	// erradas ainda em voo.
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

// O limite de 30 do IP também vale para as conferências: uma rajada de senhas
// erradas de vários e-mails não confere mais do que 30 (#551).
func TestLoginIPLimitHoldsUnderConcurrency(t *testing.T) {
	t.Parallel()
	e := newTestEnv(t, nil)
	srv, svc := loginServer(t, e)

	const attempts = 40
	statuses := make([]int, attempts)
	var wg sync.WaitGroup
	for i := range attempts {
		wg.Go(func() {
			// E-mails que não existem também contam a conferência da senha.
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

	// A right login takes back only its own attempt, so an account of the
	// attacker does not start the count over.
	if status := e.loginStatus("ana@exemplo.com", testPassword); status != http.StatusOK {
		t.Fatalf("right password: status %d", status)
	}
	e.failLogins("outro@exemplo.com", 1)
	e.failLogins("mais-um@exemplo.com", 1)
	if status := e.loginStatus("ana@exemplo.com", testPassword); status != http.StatusTooManyRequests {
		t.Fatalf("locked IP: status %d", status)
	}

	// The lock of the IP does not count against the e-mail.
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

	// Neither user logs in again: nothing but the routine removes the session.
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
