package main

import (
	"bufio"
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"net"
	"net/http"
	"os"
	"sync"
	"syscall"
	"testing"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/gcaspp-labs/xet/backend/internal/features/helpdesk/messaging"
	"github.com/gcaspp-labs/xet/backend/internal/features/helpdesk/messaging/fake"
	"github.com/gcaspp-labs/xet/backend/internal/testdb"
)

func TestServerShutdownCancelsAndWaitsBackgroundRoutines(t *testing.T) {
	addr := freeAddress(t)
	fixture := newServerFixture(t, addr)
	logs := &logBuffer{}
	entered, release := make(chan struct{}), make(chan struct{})
	var releaseOnce sync.Once
	releaseConnect := func() { releaseOnce.Do(func() { close(release) }) }
	defer releaseConnect()

	done := make(chan error, 1)
	go func() { done <- runServer(nil, logs, blockConnect(entered, release)) }()
	waitForHealth(t, addr, done)
	waitForBothRoutinesBlocked(t, fixture.pool)
	if err := fixture.sectorsLock.Rollback(t.Context()); err != nil {
		t.Fatal(err)
	}
	waitForConnect(t, entered)

	if err := syscall.Kill(os.Getpid(), syscall.SIGTERM); err != nil {
		t.Fatalf("send SIGTERM: %v", err)
	}
	assertStillRunning(t, done)
	releaseConnect()
	select {
	case err := <-done:
		if err != nil {
			t.Fatalf("run returned error on SIGTERM: %v", err)
		}
	case <-time.After(5 * time.Second):
		t.Fatal("run did not return after SIGTERM")
	}
	if n := blockedQueries(t, fixture.pool); n != 0 {
		t.Fatalf("%d background queries still running after run returned", n)
	}
	assertLogOrder(t, logs.bytes(), "background routines stopped", "messaging provider closed", "database pool closed")
}

func TestServerListenErrorIsPreserved(t *testing.T) {
	var listener net.ListenConfig
	occupied, err := listener.Listen(t.Context(), "tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	defer func() { _ = occupied.Close() }()
	fixture := newServerFixture(t, occupied.Addr().String())
	logs := &logBuffer{}
	entered, release := make(chan struct{}), make(chan struct{})
	var releaseOnce sync.Once
	releaseConnect := func() { releaseOnce.Do(func() { close(release) }) }
	defer releaseConnect()

	listening := make(chan struct{})
	proceed := make(chan struct{})
	var proceedOnce sync.Once
	allowListen := func() { proceedOnce.Do(func() { close(proceed) }) }
	defer allowListen()

	done := make(chan error, 1)
	go func() {
		done <- runServer(func(srv *http.Server) error {
			close(listening)
			<-proceed
			return srv.ListenAndServe()
		}, logs, blockConnect(entered, release))
	}()
	select {
	case <-listening:
	case err := <-done:
		t.Fatalf("run exited before listening: %v", err)
	case <-time.After(5 * time.Second):
		t.Fatal("server did not reach the listen step")
	}
	waitForBothRoutinesBlocked(t, fixture.pool)
	if err := fixture.sectorsLock.Rollback(t.Context()); err != nil {
		t.Fatal(err)
	}
	waitForConnect(t, entered)
	allowListen()

	assertStillRunning(t, done)
	releaseConnect()
	select {
	case err := <-done:
		if !errors.Is(err, syscall.EADDRINUSE) {
			t.Fatalf("run error = %v, want address already in use", err)
		}
	case <-time.After(5 * time.Second):
		t.Fatal("run did not return on listen error")
	}
	if n := blockedQueries(t, fixture.pool); n != 0 {
		t.Fatalf("%d background queries still running after run returned", n)
	}
	assertLogOrder(t, logs.bytes(), "background routines stopped", "messaging provider closed", "database pool closed")
}

type blockingProvider struct {
	*fake.Adapter
	entered chan struct{}
	release chan struct{}
	once    sync.Once
}

func blockConnect(entered, release chan struct{}) func(messaging.Provider) messaging.Provider {
	return func(provider messaging.Provider) messaging.Provider {
		return &blockingProvider{
			Adapter: provider.(*fake.Adapter),
			entered: entered,
			release: release,
		}
	}
}

func (p *blockingProvider) Connect(ctx context.Context, account messaging.Account) error {
	p.once.Do(func() { close(p.entered) })
	<-p.release
	return p.Adapter.Connect(ctx, account)
}

type serverFixture struct {
	pool         *pgxpool.Pool
	sectorsLock  pgx.Tx
	sessionsLock pgx.Tx
}

func newServerFixture(t *testing.T, addr string) *serverFixture {
	t.Helper()
	pool := testdb.New(t)
	seedLinkedSector(t, pool)
	sectorsLock := lockTables(t, pool, "sectors")
	sessionsLock := lockTables(t, pool, "sessions")
	t.Cleanup(func() {
		_ = sessionsLock.Rollback(context.Background())
		_ = sectorsLock.Rollback(context.Background())
	})
	setServerEnv(t, pool.Config().ConnString(), addr)
	return &serverFixture{pool: pool, sectorsLock: sectorsLock, sessionsLock: sessionsLock}
}

func lockTables(t *testing.T, pool *pgxpool.Pool, tables ...string) pgx.Tx {
	t.Helper()
	tx, err := pool.Begin(t.Context())
	if err != nil {
		t.Fatal(err)
	}
	for _, table := range tables {
		if _, err := tx.Exec(t.Context(), "lock table "+table+" in access exclusive mode"); err != nil {
			t.Fatal(err)
		}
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
	waitForBlockedQueries(t, pool, 2)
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

func waitForBlockedQueries(t *testing.T, pool *pgxpool.Pool, want int) {
	t.Helper()
	deadline := time.Now().Add(10 * time.Second)
	for time.Now().Before(deadline) {
		if blockedQueries(t, pool) >= want {
			return
		}
		time.Sleep(10 * time.Millisecond)
	}
	t.Fatalf("background queries did not block on the lock")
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

func assertStillRunning(t *testing.T, done <-chan error) {
	t.Helper()
	select {
	case err := <-done:
		t.Fatalf("run returned before the reconnect routine finished: %v", err)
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
