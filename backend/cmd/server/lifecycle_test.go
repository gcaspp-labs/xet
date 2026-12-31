package main

import (
	"context"
	"errors"
	"net"
	"net/http"
	"os"
	"syscall"
	"testing"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/gcaspp-labs/xet/backend/internal/testdb"
)

func TestServerShutdownCancelsAndWaitsBackgroundRoutines(t *testing.T) {
	pool := testdb.New(t)
	seedLinkedSector(t, pool)
	lock := lockTables(t, pool, "sectors", "sessions")
	defer func() { _ = lock.Rollback(context.Background()) }()

	addr := freeAddress(t)
	setServerEnv(t, pool.Config().ConnString(), addr)
	done := make(chan error, 1)
	go func() { done <- run() }()
	waitForHealth(t, addr, done)
	waitForBlockedQueries(t, pool, 2)

	if err := syscall.Kill(os.Getpid(), syscall.SIGTERM); err != nil {
		t.Fatalf("send SIGTERM: %v", err)
	}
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
}

func TestServerListenErrorIsPreserved(t *testing.T) {
	pool := testdb.New(t)
	seedLinkedSector(t, pool)
	lock := lockTables(t, pool, "sectors", "sessions")
	defer func() { _ = lock.Rollback(context.Background()) }()

	var listener net.ListenConfig
	occupied, err := listener.Listen(t.Context(), "tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	defer func() { _ = occupied.Close() }()
	setServerEnv(t, pool.Config().ConnString(), occupied.Addr().String())

	done := make(chan error, 1)
	go func() { done <- run() }()
	select {
	case err := <-done:
		if !errors.Is(err, syscall.EADDRINUSE) {
			t.Fatalf("run error = %v, want address already in use", err)
		}
	case <-time.After(5 * time.Second):
		t.Fatal("run did not return on listen error")
	}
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
	t.Setenv("LOG_LEVEL", "error")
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

func blockedQueries(t *testing.T, pool *pgxpool.Pool) int {
	t.Helper()
	var n int
	err := pool.QueryRow(t.Context(), `
		select count(*)
		from pg_stat_activity
		where datname = current_database()
			and wait_event_type = 'Lock'
			and (query ilike '%from sectors%' or query ilike '%delete from sessions%')`).Scan(&n)
	if err != nil {
		t.Fatal(err)
	}
	return n
}
