package main

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"sync"
	"syscall"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/jackc/pgx/v5/stdlib"

	"github.com/gcaspp-labs/xet/backend/db/migrations"
	"github.com/gcaspp-labs/xet/backend/internal/config"
	"github.com/gcaspp-labs/xet/backend/internal/core/auth"
	"github.com/gcaspp-labs/xet/backend/internal/core/directory"
	"github.com/gcaspp-labs/xet/backend/internal/core/sectors"
	"github.com/gcaspp-labs/xet/backend/internal/core/users"
	"github.com/gcaspp-labs/xet/backend/internal/features/helpdesk"
	"github.com/gcaspp-labs/xet/backend/internal/features/helpdesk/messaging/fake"
	"github.com/gcaspp-labs/xet/backend/internal/features/helpdesk/messaging/whatsmeow"
	"github.com/gcaspp-labs/xet/backend/internal/platform/realtime"
	"github.com/gcaspp-labs/xet/backend/internal/platform/storage"
	"github.com/gcaspp-labs/xet/backend/internal/server"
	"github.com/gcaspp-labs/xet/backend/internal/testapi/transcriberfake"
)

func main() {
	if len(os.Args) > 1 && os.Args[1] == "create-admin" {
		if err := runCreateAdmin(os.Args[2:]); err != nil {
			fmt.Fprintln(os.Stderr, err)
			os.Exit(1)
		}
		return
	}
	if err := run(); err != nil {
		slog.Error("server stopped", "error", err)
		os.Exit(1)
	}
}

func openDatabase(ctx context.Context, databaseURL string) (*pgxpool.Pool, error) {
	pool, err := pgxpool.New(ctx, databaseURL)
	if err != nil {
		return nil, fmt.Errorf("connect database: %w", err)
	}
	if err := pool.Ping(ctx); err != nil {
		pool.Close()
		return nil, fmt.Errorf("ping database: %w", err)
	}

	sqlDB := stdlib.OpenDBFromPool(pool)
	err = migrations.Up(ctx, sqlDB)
	_ = sqlDB.Close()
	if err != nil {
		pool.Close()
		return nil, err
	}
	return pool, nil
}

func run() error {
	cfg, err := config.Load()
	if err != nil {
		return err
	}

	logger := slog.New(slog.NewJSONHandler(os.Stdout, &slog.HandlerOptions{Level: cfg.LogLevel}))
	slog.SetDefault(logger)

	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	pool, err := openDatabase(ctx, cfg.DatabaseURL)
	if err != nil {
		return err
	}
	defer pool.Close()
	logger.Info("database migrated")

	hub := realtime.NewHub()
	tickets := helpdesk.NewService(pool, storage.NewDisk(cfg.StorageDir), hub)
	defer tickets.Wait()
	if cfg.LegacyRobotToken == "" {
		logger.Warn("LEGACY_ROBOT_TOKEN is empty: the internal legacy routes are disabled")
	}
	tickets.SetLegacyRobot(cfg.LegacyRobotURL, cfg.LegacyRobotToken)
	if cfg.TranscriberURL != "" {
		tickets.SetTranscriber(cfg.TranscriberURL)
	}
	failed, err := tickets.FailPending(ctx)
	if err != nil {
		return err
	}
	if failed > 0 {
		logger.Warn("pending messages marked as failed", "count", failed)
	}
	uncertain, err := tickets.UncertainPending(ctx)
	if err != nil {
		return err
	}
	if uncertain > 0 {
		logger.Warn("pending message changes marked as uncertain", "count", uncertain)
	}
	opts := server.Options{SecureCookie: cfg.CookieSecure, TrustProxy: cfg.TrustProxy, LegacyRobotToken: cfg.LegacyRobotToken}
	switch cfg.MessagingProvider {
	case "fake":
		provider := fake.New(tickets.HandleEvent)
		opts.Messaging = provider
		testRoutes := chi.NewRouter()
		testRoutes.Mount("/", provider.Handler())
		if cfg.TranscriberURL != "" {
			testRoutes.Mount("/transcriber", transcriberfake.New().Handler())
		}
		opts.TestRoutes = testRoutes
		logger.Warn("using the fake messaging provider: for end-to-end tests only")
	default:
		provider, err := whatsmeow.New(ctx, pool, tickets.HandleEvent, logger)
		if err != nil {
			return err
		}
		defer func() { _ = provider.Close() }()
		opts.Messaging = provider
	}
	tickets.SetProvider(opts.Messaging)

	queueCtx, stopQueue := context.WithCancel(ctx)
	defer tickets.WaitTranscriptions()
	defer stopQueue()
	tickets.RunTranscriptions(queueCtx)

	workerCtx, stopWorkers := context.WithCancel(ctx)
	defer stopWorkers()
	var workers sync.WaitGroup
	workers.Go(func() {
		if err := tickets.Reconnect(workerCtx, opts.Messaging); err != nil && workerCtx.Err() == nil {
			logger.Error("reconnect sectors", "error", err)
		}
	})

	authService := auth.NewService(pool)
	workers.Go(func() {
		authService.RunCleanup(workerCtx, auth.CleanupInterval, logger)
	})

	srv := &http.Server{
		Addr: cfg.HTTPAddr,
		Handler: server.NewRouter(logger, server.Services{
			Auth:      authService,
			Users:     users.NewService(pool, tickets),
			Sectors:   sectors.NewService(pool),
			Directory: directory.NewService(pool, cfg.CNPJAPIURL),
			Helpdesk:  tickets,
			Hub:       hub,
		}, opts),
		ReadHeaderTimeout: 10 * time.Second,
	}

	errCh := make(chan error, 1)
	go func() {
		logger.Info("server listening", "addr", cfg.HTTPAddr)
		if err := srv.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
			errCh <- err
		}
		close(errCh)
	}()

	var listenErr error
	select {
	case listenErr = <-errCh:
	case <-ctx.Done():
		logger.Info("shutting down")
		stopWorkers()
		shutdownCtx, cancel := context.WithTimeout(context.Background(), 15*time.Second)
		defer cancel()
		listenErr = srv.Shutdown(shutdownCtx)
	}
	stopWorkers()
	workers.Wait()
	return listenErr
}
