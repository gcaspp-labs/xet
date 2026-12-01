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

// loginServer starts the login route with a service the test can inspect.
func loginServer(t *testing.T, e *testEnv, opts ...auth.Option) (*httptest.Server, *auth.Service) {
	t.Helper()
	svc := auth.NewService(e.Pool, opts...)
	return serveLogin(t, svc, nil), svc
}

// serveLogin starts the login route of the service behind the middleware. When
// logw is set, the server writes its own log (a panic, for example) there.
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

// cancelRequestOn cancels the context of the requests of this server when the
// test closes the signal, as a client that disconnects in the middle does. The
// context is the only thing the cancellation changes: the response still goes
// to the client, so the test can read the refusal (#555).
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

// postLogin returns the status of a login. It does not touch testing.T, so it
// can run on the goroutines of a simultaneous burst.
func postLogin(ctx context.Context, url, email, password string) int {
	status, _ := postLoginBody(ctx, url, email, password)
	return status
}

// postLoginBody returns the status and the JSON body of a login. Like postLogin,
// it does not touch testing.T.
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

// holdPasswordCheck makes the service hold every password check of password
// until release is used. It is how a test keeps the logins inside the database
// long enough to measure them (#555).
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

// ReleaseOne lets one held password check continue.
func (h *holdPasswordCheck) ReleaseOne() { h.tokens <- struct{}{} }

// ReleaseAll lets the given number of held password checks continue.
func (h *holdPasswordCheck) ReleaseAll(n int) {
	for range n {
		h.ReleaseOne()
	}
}

// WaitStarted waits until count password checks are held.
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
	// Com as vagas do login (#555), a conferência de custo padrão fica mais
	// lenta sob -race; a espera é maior no teste, a regra do login é a mesma.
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
	// O limite do IP é o que este teste mede: as vagas do login ficam de fora,
	// para as 40 conferências chegarem juntas como antes (#551, #555).
	const attempts = 40
	srv, svc := loginServer(t, e, auth.WithLoginLimits(attempts, auth.LoginSlotWait))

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

const loginBusyMessage = "Muitos acessos ao mesmo tempo. Tente de novo em instantes."

// Uma rajada de logins não pode ocupar o pool: só MaxConcurrentLogins usam o
// banco de cada vez, e os demais esperam fora dele (#555).
func TestLoginLimitsLoginsUsingDatabase(t *testing.T) {
	t.Parallel()
	e := newTestEnv(t, nil)
	sector := e.Sector("Contabilidade")
	srv, svc := loginServer(t, e, auth.WithLoginLimits(auth.MaxConcurrentLogins, time.Minute))
	hold := newHoldPasswordCheck(svc, wrongPassword)
	var releaseOnce sync.Once
	releaseAll := func() { releaseOnce.Do(func() { hold.ReleaseAll(64) }) }
	t.Cleanup(releaseAll)

	// Usuários de verdade, com o hash de custo mínimo dos testes: a conferência
	// depois da vaga é rápida e o teste mede só o uso do banco.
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

	// Nenhum outro login entra no trecho que usa o banco enquanto as vagas
	// estiverem ocupadas.
	select {
	case <-hold.started:
		t.Fatal("a login beyond the limit reached the database")
	case <-time.After(100 * time.Millisecond):
	}

	// As conexões em uso pelo login nunca passam do limite: os que esperam a
	// vaga ficam fora do banco, sem segurar conexão.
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

// Com as vagas ocupadas, um login a mais é recusado com o aviso próprio, e a
// recusa não conta como tentativa errada nem do e-mail nem do IP (#555).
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

	// Não dá para consultar o banco agora: as 4 vagas ocupam o pool inteiro em
	// máquinas de 4 CPUs. A conferência do IP dos bloqueadores já foi contada
	// antes de a senha ser segurada; a recusa por falta de vaga não pode mexer
	// nesse número, então a conferência é feita depois de liberar as vagas.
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

// Quando uma vaga é liberada dentro do prazo, o login que esperava segue
// normalmente e a senha certa gera a sessão (#555).
func TestLoginWaitsForSlotWithinDeadline(t *testing.T) {
	t.Parallel()
	e := newTestEnv(t, nil)
	sector := e.Sector("Contabilidade")
	e.User("ana@exemplo.com", db.UserRoleAgent, &sector.ID)
	// O sinal da fila é o próprio serviço que dá: sem espera fixa, o teste só
	// solta uma vaga depois de saber que o login certo está esperando (#555).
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

	// O login certo entra na fila enquanto todas as vagas estão ocupadas.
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

// Todo login devolve a vaga ao terminar, inclusive os recusados: depois de
// muitas falhas seguidas, um login certo ainda consegue uma (#555).
func TestLoginGivesBackSlotAfterFailure(t *testing.T) {
	t.Parallel()
	e := newTestEnv(t, nil)
	sector := e.Sector("Contabilidade")
	e.User("ana@exemplo.com", db.UserRoleAgent, &sector.ID)

	// Mais falhas do que as vagas: uma vaga presa travaria o login seguinte.
	for i := range auth.MaxConcurrentLogins * 3 {
		email := fmt.Sprintf("nao%d@exemplo.com", i)
		e.User(email, db.UserRoleAgent, &sector.ID)
		if status := e.loginStatus(email, wrongPassword); status != http.StatusUnauthorized {
			t.Fatalf("wrong attempt %d: status %d, want 401", i+1, status)
		}
	}

	// O e-mail bloqueado também devolve a vaga, mesmo recusado antes da senha.
	e.User("bloqueada@exemplo.com", db.UserRoleAgent, &sector.ID)
	e.failLogins("bloqueada@exemplo.com", auth.MaxEmailFailures)
	if status := e.loginStatus("bloqueada@exemplo.com", testPassword); status != http.StatusTooManyRequests {
		t.Fatalf("blocked e-mail: status %d, want 429", status)
	}

	if status := e.loginStatus("ana@exemplo.com", testPassword); status != http.StatusOK {
		t.Fatalf("right login after the failures: status %d, want 200", status)
	}
}

// A vaga também volta quando o login termina em pânico: o defer a devolve
// durante a desmontagem da pilha (#555). O pedido passa pela API, como os
// demais: o pânico sobe até o servidor HTTP, que fecha a conexão sem resposta.
func TestLoginGivesBackSlotOnPanic(t *testing.T) {
	t.Parallel()
	e := newTestEnv(t, nil)
	// Uma senha só provoca o pânico; as outras seguem o bcrypt de sempre.
	const panickingPassword = "Panico#Azul47"
	// Uma vaga só: se ela não voltar, o login seguinte espera e é recusado.
	svc := auth.NewService(e.Pool, auth.WithLoginLimits(1, 200*time.Millisecond))
	svc.SetPasswordCheck(func(hash, given []byte) error {
		if string(given) == panickingPassword {
			panic("password check panic")
		}
		return bcrypt.CompareHashAndPassword(hash, given)
	})
	// O pânico é proposital: o log do servidor não interessa ao teste.
	srv := serveLogin(t, svc, io.Discard)

	if status := postLogin(t.Context(), srv.URL, "nao@exemplo.com", panickingPassword); status != 0 {
		t.Fatalf("panicking login: status %d, want the connection closed by the panic", status)
	}

	// Sem a vaga devolvida, o segundo login esperaria os 200 ms e sairia com 429.
	status, _ := postLoginBody(t.Context(), srv.URL, "nao@exemplo.com", wrongPassword)
	if status != http.StatusUnauthorized {
		t.Fatalf("login after the panic: status %d, want 401", status)
	}
}

// Com as vagas ocupadas, um pedido cancelado enquanto espera é recusado com o
// aviso próprio, não deixa vaga presa e não conta como tentativa (#555).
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
	// Os bloqueadores seguram as vagas num servidor comum; só o pedido que
	// espera passa pelo servidor que o teste cancela.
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

	// Só dá para consultar o banco depois de soltar as vagas: elas ocupam o pool
	// inteiro nas máquinas de 4 CPUs.
	releaseAll()
	wg.Wait()

	// A recusa não contou tentativa: só as dos bloqueadores ficaram, nenhuma do
	// e-mail que esperava.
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

	// Nenhuma vaga ficou presa: o login certo ainda passa.
	if status := postLogin(t.Context(), busy.URL, "ana@exemplo.com", testPassword); status != http.StatusOK {
		t.Fatalf("login after the canceled wait: status %d, want 200", status)
	}
}

// Um limite sem vaga ou sem espera é recusado na montagem: um login nunca usaria
// o banco, ou toda rajada seria recusada sem conferir a senha (#555).
func TestWithLoginLimitsRefusesEmptyValues(t *testing.T) {
	t.Parallel()
	cases := []struct {
		name       string
		concurrent int
		wait       time.Duration
	}{
		{"sem vaga", 0, time.Second},
		{"vaga negativa", -1, time.Second},
		{"sem espera", auth.MaxConcurrentLogins, 0},
		{"espera negativa", auth.MaxConcurrentLogins, -time.Second},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			defer func() {
				if recover() == nil {
					t.Fatalf("WithLoginLimits(%d, %s) did not panic", tc.concurrent, tc.wait)
				}
			}()
			auth.WithLoginLimits(tc.concurrent, tc.wait)
		})
	}
}
