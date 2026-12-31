package main

import (
	"bufio"
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"io"
	"log/slog"
	"net"
	"net/http"
	"os"
	"sync"
	"syscall"
	"testing"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/gcaspp-labs/xet/backend/internal/core/auth"
	"github.com/gcaspp-labs/xet/backend/internal/features/helpdesk/messaging"
	"github.com/gcaspp-labs/xet/backend/internal/features/helpdesk/messaging/fake"
	"github.com/gcaspp-labs/xet/backend/internal/testdb"
)

func TestServerShutdownCancelsAndWaitsBackgroundRoutines(t *testing.T) {
	addr := freeAddress(t)
	fixture := newServerFixture(t, addr)
	srv := startBlockedServer(t, nil)
	waitForHealth(t, addr, srv.done)

	runShutdownScenario(t, fixture, srv, func() {
		if err := syscall.Kill(os.Getpid(), syscall.SIGTERM); err != nil {
			t.Fatalf("send SIGTERM: %v", err)
		}
	}, nil)
}

func TestServerListenErrorIsPreserved(t *testing.T) {
	var listener net.ListenConfig
	occupied, err := listener.Listen(t.Context(), "tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	defer func() { _ = occupied.Close() }()
	fixture := newServerFixture(t, occupied.Addr().String())

	listening := make(chan struct{})
	proceed := make(chan struct{})
	allowListen := sync.OnceFunc(func() { close(proceed) })
	defer allowListen()
	srv := startBlockedServer(t, func(server *http.Server) error {
		close(listening)
		<-proceed
		return server.ListenAndServe()
	})
	select {
	case <-listening:
	case err := <-srv.done:
		t.Fatalf("run exited before listening: %v", err)
	case <-time.After(5 * time.Second):
		t.Fatal("server did not reach the listen step")
	}

	runShutdownScenario(t, fixture, srv, allowListen, syscall.EADDRINUSE)
}

func TestServerShutdownWaitsForSessionCleanup(t *testing.T) {
	addr := freeAddress(t)
	pool := testdb.New(t)
	setServerEnv(t, pool.Config().ConnString(), addr)

	logs := &logBuffer{}
	blocked := make(chan struct{})
	release := make(chan struct{})
	releaseCleanup := sync.OnceFunc(func() { close(release) })
	arrived := sync.OnceFunc(func() { close(blocked) })
	defer releaseCleanup()
	overrideHooks(t, nil, logs, nil, func(ctx context.Context, service *auth.Service, logger *slog.Logger) {
		service.RunCleanup(ctx, auth.CleanupInterval, logger)
		arrived()
		<-release
	})

	done := make(chan error, 1)
	go func() { done <- run() }()
	waitForHealth(t, addr, done)
	if err := syscall.Kill(os.Getpid(), syscall.SIGTERM); err != nil {
		t.Fatalf("send SIGTERM: %v", err)
	}
	select {
	case <-blocked:
	case <-time.After(10 * time.Second):
		t.Fatal("session cleanup did not finish after cancellation")
	}
	assertStillRunning(t, done, "session cleanup")
	releaseCleanup()
	select {
	case err := <-done:
		if err != nil {
			t.Fatalf("run returned error on SIGTERM: %v", err)
		}
	case <-time.After(5 * time.Second):
		t.Fatal("run did not return after SIGTERM")
	}
	if n := blockedQueries(t, pool); n != 0 {
		t.Fatalf("%d background queries still running after run returned", n)
	}
	assertLogOrder(t, logs.bytes(), "background routines stopped", "messaging provider closed", "database pool closed")
}

type serverRun struct {
	logs           *logBuffer
	done           chan error
	entered        <-chan struct{}
	releaseConnect func()
}

func startBlockedServer(t *testing.T, listen func(*http.Server) error) *serverRun {
	t.Helper()
	logs := &logBuffer{}
	release := make(chan struct{})
	releaseConnect := sync.OnceFunc(func() { close(release) })
	wrap, entered := blockConnect(release)
	overrideHooks(t, listen, logs, wrap, nil)
	done := make(chan error, 1)
	go func() { done <- run() }()
	t.Cleanup(releaseConnect)
	return &serverRun{logs: logs, done: done, entered: entered, releaseConnect: releaseConnect}
}

func runShutdownScenario(t *testing.T, fixture *serverFixture, srv *serverRun, trigger func(), wantErr error) {
	t.Helper()
	waitForBothRoutinesBlocked(t, fixture.pool)
	if err := fixture.sectorsLock.Rollback(t.Context()); err != nil {
		t.Fatal(err)
	}
	waitForConnect(t, srv.entered)
	trigger()
	assertStillRunning(t, srv.done, "reconnect")
	srv.releaseConnect()
	select {
	case err := <-srv.done:
		if wantErr == nil {
			if err != nil {
				t.Fatalf("run returned error: %v", err)
			}
		} else if !errors.Is(err, wantErr) {
			t.Fatalf("run error = %v, want %v", err, wantErr)
		}
	case <-time.After(5 * time.Second):
		t.Fatal("run did not return")
	}
	if n := blockedQueries(t, fixture.pool); n != 0 {
		t.Fatalf("%d background queries still running after run returned", n)
	}
	assertLogOrder(t, srv.logs.bytes(), "background routines stopped", "messaging provider closed", "database pool closed")
}

type blockingProvider struct {
	*fake.Adapter
	entered func()
	release <-chan struct{}
}

func blockConnect(release <-chan struct{}) (func(messaging.Provider) messaging.Provider, <-chan struct{}) {
	entered := make(chan struct{})
	arrived := sync.OnceFunc(func() { close(entered) })
	return func(provider messaging.Provider) messaging.Provider {
		return &blockingProvider{Adapter: provider.(*fake.Adapter), entered: arrived, release: release}
	}, entered
}

func (p *blockingProvider) Connect(ctx context.Context, account messaging.Account) error {
	p.entered()
	<-p.release
	return p.Adapter.Connect(ctx, account)
}

type serverFixture struct {
	pool        *pgxpool.Pool
	sectorsLock pgx.Tx
}

func newServerFixture(t *testing.T, addr string) *serverFixture {
	t.Helper()
	pool := testdb.New(t)
	seedLinkedSector(t, pool)
	sectorsLock := lockTable(t, pool, "sectors")
	sessionsLock := lockTable(t, pool, "sessions")
	t.Cleanup(func() {
		_ = sessionsLock.Rollback(context.Background())
		_ = sectorsLock.Rollback(context.Background())
	})
	setServerEnv(t, pool.Config().ConnString(), addr)
	return &serverFixture{pool: pool, sectorsLock: sectorsLock}
}

func overrideHooks(t *testing.T, listen func(*http.Server) error, output io.Writer, wrap func(messaging.Provider) messaging.Provider, cleanup func(context.Context, *auth.Service, *slog.Logger)) {
	t.Helper()
	previousListen, previousOutput := listenAndServe, logOutput
	previousWrap, previousCleanup := wrapProvider, runCleanup
	if listen != nil {
		listenAndServe = listen
	}
	if output != nil {
		logOutput = output
	}
	if wrap != nil {
		wrapProvider = wrap
	}
	if cleanup != nil {
		runCleanup = cleanup
	}
	t.Cleanup(func() {
		listenAndServe = previousListen
		logOutput = previousOutput
		wrapProvider = previousWrap
		runCleanup = previousCleanup
	})
}

func lockTable(t *testing.T, pool *pgxpool.Pool, table string) pgx.Tx {
	t.Helper()
	tx, err := pool.Begin(t.Context())
	if err != nil {
		t.Fatal(err)
	}
	if _, err := tx.Exec(t.Context(), "lock table "+table+" in access exclusive mode"); err != nil {
		t.Fatal(err)
	}
	return tx
}

func seedLinkedSector(t *testing.T, pool *pgxpool.Pool) {
	t.Helper()
	if _, err := pool.Exec(t.Context(), `
		insert into sectors (name, phone, provider, external_account_id, connection_status)
		values ('Contabilidade', '5511999990000', 'whatsmeow', '5511999990000@s.whatsapp.net', 'disconnected')`); err != nil {
		t.Fatal(err)
	}
}

func freeAddress(t *testing.T) string {
	t.Helper()
	var listener net.ListenConfig
	ln, err := listener.Listen(t.Context(), "tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	addr := ln.Addr().String()
	if err := ln.Close(); err != nil {
		t.Fatal(err)
	}
	return addr
}

func setServerEnv(t *testing.T, databaseURL, addr string) {
	t.Helper()
	t.Setenv("DATABASE_URL", databaseURL)
	t.Setenv("HTTP_ADDR", addr)
	t.Setenv("MESSAGING_PROVIDER", "fake")
	t.Setenv("STORAGE_DIR", t.TempDir())
	t.Setenv("COOKIE_SECURE", "false")
	t.Setenv("LOG_LEVEL", "info")
}

func waitForHealth(t *testing.T, addr string, done <-chan error) {
	t.Helper()
	client := &http.Client{Timeout: time.Second}
	deadline := time.Now().Add(10 * time.Second)
	for time.Now().Before(deadline) {
		select {
		case err := <-done:
			t.Fatalf("run exited before listening: %v", err)
		default:
		}
		req, err := http.NewRequestWithContext(t.Context(), http.MethodGet, "http://"+addr+"/health", nil)
		if err != nil {
			t.Fatal(err)
		}
		resp, err := client.Do(req)
		if err == nil {
			_ = resp.Body.Close()
			if resp.StatusCode == http.StatusOK {
				return
			}
		}
		time.Sleep(10 * time.Millisecond)
	}
	t.Fatal("server did not answer /health")
}

func waitForConnect(t *testing.T, entered <-chan struct{}) {
	t.Helper()
	select {
	case <-entered:
	case <-time.After(10 * time.Second):
		t.Fatal("reconnect routine did not reach provider.Connect")
	}
}

func waitForBothRoutinesBlocked(t *testing.T, pool *pgxpool.Pool) {
	t.Helper()
	deadline := time.Now().Add(10 * time.Second)
	for time.Now().Before(deadline) {
		reconnect, cleanup := blockedRoutineQueries(t, pool)
		if reconnect > 0 && cleanup > 0 {
			return
		}
		time.Sleep(10 * time.Millisecond)
	}
	reconnect, cleanup := blockedRoutineQueries(t, pool)
	t.Fatalf("blocked routine queries: reconnect %d, cleanup %d; want both active", reconnect, cleanup)
}

func blockedRoutineQueries(t *testing.T, pool *pgxpool.Pool) (int, int) {
	t.Helper()
	var reconnect, cleanup int
	err := pool.QueryRow(t.Context(), `
		select
			count(*) filter (where query ilike '%from sectors%'),
			count(*) filter (where query ilike '%delete from sessions%')
		from pg_stat_activity
		where datname = current_database()
			and wait_event_type = 'Lock'`).Scan(&reconnect, &cleanup)
	if err != nil {
		t.Fatal(err)
	}
	return reconnect, cleanup
}

func blockedQueries(t *testing.T, pool *pgxpool.Pool) int {
	t.Helper()
	reconnect, cleanup := blockedRoutineQueries(t, pool)
	return reconnect + cleanup
}

func assertStillRunning(t *testing.T, done <-chan error, routine string) {
	t.Helper()
	select {
	case err := <-done:
		t.Fatalf("run returned before the %s routine finished: %v", routine, err)
	case <-time.After(500 * time.Millisecond):
	}
}

func assertLogOrder(t *testing.T, logs []byte, wanted ...string) {
	t.Helper()
	var got []string
	scanner := bufio.NewScanner(bytes.NewReader(logs))
	for scanner.Scan() {
		var entry struct {
			Msg string `json:"msg"`
		}
		if err := json.Unmarshal(scanner.Bytes(), &entry); err != nil {
			t.Fatalf("parse server log %q: %v", scanner.Text(), err)
		}
		if entry.Msg != "" {
			got = append(got, entry.Msg)
		}
	}
	if err := scanner.Err(); err != nil {
		t.Fatal(err)
	}
	next := 0
	for _, msg := range got {
		if next < len(wanted) && msg == wanted[next] {
			next++
		}
	}
	if next != len(wanted) {
		t.Fatalf("log messages = %v, want order %v", got, wanted)
	}
	t.Logf("server log messages: %v", got)
}

type logBuffer struct {
	mu     sync.Mutex
	buffer bytes.Buffer
}

func (b *logBuffer) Write(p []byte) (int, error) {
	b.mu.Lock()
	defer b.mu.Unlock()
	return b.buffer.Write(p)
}

func (b *logBuffer) bytes() []byte {
	b.mu.Lock()
	defer b.mu.Unlock()
	return append([]byte(nil), b.buffer.Bytes()...)
}
