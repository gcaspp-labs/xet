package testapi

import (
	"bytes"
	"context"
	"encoding/json"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"sync"
	"testing"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"golang.org/x/crypto/bcrypt"

	"github.com/gcaspp-labs/xet/backend/internal/core/auth"
	"github.com/gcaspp-labs/xet/backend/internal/core/directory"
	"github.com/gcaspp-labs/xet/backend/internal/core/sectors"
	"github.com/gcaspp-labs/xet/backend/internal/core/users"
	"github.com/gcaspp-labs/xet/backend/internal/db"
	"github.com/gcaspp-labs/xet/backend/internal/features/helpdesk"
	"github.com/gcaspp-labs/xet/backend/internal/features/helpdesk/messaging"
	"github.com/gcaspp-labs/xet/backend/internal/features/helpdesk/messaging/fake"
	"github.com/gcaspp-labs/xet/backend/internal/platform/realtime"
	"github.com/gcaspp-labs/xet/backend/internal/platform/storage"
	"github.com/gcaspp-labs/xet/backend/internal/server"
	"github.com/gcaspp-labs/xet/backend/internal/testdb"
)

const Password = "Cofre#Azul47"

const LegacyRobotToken = "xet-e2e-robot-token"

var passwordHash = sync.OnceValues(func() (string, error) {
	if err := users.ValidatePassword(Password); err != nil {
		return "", err
	}
	hash, err := bcrypt.GenerateFromPassword([]byte(Password), bcrypt.MinCost)
	return string(hash), err
})

type Env struct {
	T             *testing.T
	Pool          *pgxpool.Pool
	Q             *db.Queries
	URL           string
	Sectors       *sectors.Service
	TicketService *helpdesk.Service
	WhatsApp      *fake.Adapter
	Files         storage.Storage
	CNPJAPI       *FakeCNPJAPI
	Transcriber   *FakeTranscriber

	stop func()
}

type Options struct {
	WithoutTranscriber   bool
	TranscriptionTimeout time.Duration
	Storage              storage.Storage
}

func (e *Env) Stop() { e.stop() }

func (e *Env) RouterWith(provider messaging.Provider) http.Handler {
	return e.RouterWithOptions(server.Options{SecureCookie: true, Messaging: provider})
}

func (e *Env) RouterWithOptions(opts server.Options) http.Handler {
	if opts.Messaging == nil {
		opts.Messaging = e.WhatsApp
	}
	return server.NewRouter(slog.New(slog.NewTextHandler(io.Discard, nil)), server.Services{
		Auth: auth.NewService(e.Pool), Users: users.NewService(e.Pool, e.TicketService), Sectors: e.Sectors, Directory: directory.NewService(e.Pool, e.CNPJAPI.URL()), Helpdesk: e.TicketService, Hub: realtime.NewHub(),
	}, opts)
}

func (e *Env) RouterWithoutLegacyRobot() http.Handler {
	return e.RouterWithOptions(server.Options{SecureCookie: true})
}

func New(t *testing.T, extra func(a *auth.Handler, r chi.Router)) *Env {
	t.Helper()
	return Start(t, testdb.New(t), extra)
}

func NewWith(t *testing.T, extra func(a *auth.Handler, r chi.Router), opts Options) *Env {
	t.Helper()
	return StartWith(t, testdb.New(t), extra, opts)
}

func Start(t *testing.T, pool *pgxpool.Pool, extra func(a *auth.Handler, r chi.Router)) *Env {
	t.Helper()
	return StartWith(t, pool, extra, Options{})
}

func StartWith(t *testing.T, pool *pgxpool.Pool, extra func(a *auth.Handler, r chi.Router), opts Options) *Env {
	t.Helper()
	logger := slog.New(slog.NewTextHandler(io.Discard, nil))
	hub := realtime.NewHub()
	sectorService := sectors.NewService(pool)
	files := opts.Storage
	if files == nil {
		files = storage.NewDisk(t.TempDir())
	}
	tickets := helpdesk.NewService(pool, files, hub)
	whatsapp := fake.New(tickets.HandleEvent)
	tickets.SetProvider(whatsapp)
	t.Cleanup(tickets.Wait)
	var transcription *FakeTranscriber
	if !opts.WithoutTranscriber {
		transcription = newFakeTranscriber(t)
		tickets.SetTranscriber(transcription.URL())
		if opts.TranscriptionTimeout > 0 {
			tickets.SetTranscriptionTimeout(opts.TranscriptionTimeout)
		}
	}
	queueCtx, stopQueue := context.WithCancel(context.Background())
	tickets.RunTranscriptions(queueCtx)
	cnpjAPI := newFakeCNPJAPI(t)
	handler := server.NewRouter(logger, server.Services{
		Auth: auth.NewService(pool), Users: users.NewService(pool, tickets), Sectors: sectorService, Directory: directory.NewService(pool, cnpjAPI.URL()), Helpdesk: tickets, Hub: hub,
	}, server.Options{
		SecureCookie: true, Messaging: whatsapp, SessionCheckInterval: 200 * time.Millisecond,
		LegacyRobotToken: LegacyRobotToken,
	})
	if extra != nil {
		a := auth.NewHandler(logger, auth.NewService(pool), true, false)
		r := chi.NewRouter()
		r.Mount("/", handler)
		r.Route("/test", func(r chi.Router) { extra(a, r) })
		handler = r
	}
	srv := httptest.NewServer(handler)
	var once sync.Once
	stop := func() { once.Do(func() { stopQueue(); tickets.WaitTranscriptions(); srv.Close() }) }
	t.Cleanup(stop)
	return &Env{T: t, Pool: pool, Q: db.New(pool), URL: srv.URL, Sectors: sectorService, TicketService: tickets, WhatsApp: whatsapp, Files: files, CNPJAPI: cnpjAPI, Transcriber: transcription, stop: stop}
}

func (e *Env) Sector(name string) db.Sector {
	e.T.Helper()
	s, err := e.Q.CreateSector(e.T.Context(), db.CreateSectorParams{Name: name, Provider: "whatsmeow"})
	if err != nil {
		e.T.Fatal(err)
	}
	return s
}

func (e *Env) User(email string, role db.UserRole, sectorID *int64) db.User {
	e.T.Helper()
	hash, err := passwordHash()
	if err != nil {
		e.T.Fatal(err)
	}
	u, err := e.Q.CreateUser(e.T.Context(), db.CreateUserParams{
		Name: email, Nickname: email, Email: email, PasswordHash: hash, Role: role, SectorID: sectorID,
	})
	if err != nil {
		e.T.Fatal(err)
	}
	return u
}

type Response struct {
	Status  int
	Body    map[string]any
	Cookies []*http.Cookie
}

func (e *Env) Do(method, path, token string, body any) Response {
	e.T.Helper()
	var reader io.Reader
	if body != nil {
		b, err := json.Marshal(body)
		if err != nil {
			e.T.Fatal(err)
		}
		reader = bytes.NewReader(b)
	}
	req, err := http.NewRequestWithContext(e.T.Context(), method, e.URL+path, reader)
	if err != nil {
		e.T.Fatal(err)
	}
	if token != "" {
		req.AddCookie(&http.Cookie{Name: auth.SessionCookie, Value: token})
	}
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		e.T.Fatal(err)
	}
	defer resp.Body.Close()
	out := Response{Status: resp.StatusCode, Cookies: resp.Cookies()}
	raw, _ := io.ReadAll(resp.Body)
	if len(raw) > 0 {
		_ = json.Unmarshal(raw, &out.Body)
	}
	return out
}

func (e *Env) Login(email, password string) string {
	e.T.Helper()
	resp := e.Do(http.MethodPost, "/api/auth/login", "", map[string]string{"email": email, "password": password})
	if resp.Status != http.StatusOK {
		e.T.Fatalf("login %s: status %d, body %v", email, resp.Status, resp.Body)
	}
	for _, c := range resp.Cookies {
		if c.Name == auth.SessionCookie {
			return c.Value
		}
	}
	e.T.Fatalf("login %s: no session cookie", email)
	return ""
}

func (e *Env) AuditChanges(entityType string, entityID int64) ([]string, []map[string]map[string]any) {
	e.T.Helper()
	logs, err := e.Q.ListAuditLogsByEntity(e.T.Context(), db.ListAuditLogsByEntityParams{EntityType: entityType, EntityID: entityID})
	if err != nil {
		e.T.Fatal(err)
	}
	actions := make([]string, len(logs))
	changes := make([]map[string]map[string]any, len(logs))
	for i, l := range logs {
		actions[i] = l.Action
		if err := json.Unmarshal(l.Changes, &changes[i]); err != nil {
			e.T.Fatalf("audit changes %s: %v", l.Changes, err)
		}
	}
	return actions, changes
}

func (e *Env) DoList(method, path, token string) []map[string]any {
	e.T.Helper()
	req, err := http.NewRequestWithContext(e.T.Context(), method, e.URL+path, nil)
	if err != nil {
		e.T.Fatal(err)
	}
	req.AddCookie(&http.Cookie{Name: auth.SessionCookie, Value: token})
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		e.T.Fatal(err)
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		e.T.Fatalf("%s %s: status %d", method, path, resp.StatusCode)
	}
	var out []map[string]any
	if err := json.NewDecoder(resp.Body).Decode(&out); err != nil {
		e.T.Fatal(err)
	}
	return out
}

func (e *Env) DoPage(path, token string) ([]map[string]any, Response) {
	e.T.Helper()
	resp := e.Do(http.MethodGet, path, token, nil)
	if resp.Status != http.StatusOK {
		e.T.Fatalf("GET %s: status %d, body %v", path, resp.Status, resp.Body)
	}
	raw, ok := resp.Body["items"].([]any)
	if !ok {
		e.T.Fatalf("GET %s: no items in %v", path, resp.Body)
	}
	items := make([]map[string]any, len(raw))
	for i, item := range raw {
		items[i], _ = item.(map[string]any)
	}
	return items, resp
}

func (e *Env) DoPageItems(path, token string) []map[string]any {
	e.T.Helper()
	items, _ := e.DoPage(path, token)
	return items
}

func (e *Env) Municipality(name string) int64 {
	e.T.Helper()
	var id int64
	if err := e.Pool.QueryRow(e.T.Context(), "select id from municipalities where name = $1", name).Scan(&id); err != nil {
		e.T.Fatalf("municipality %s: %v", name, err)
	}
	return id
}

func (e *Env) Organization(token, name, cnpj string) int64 {
	e.T.Helper()
	return e.OrganizationIn(token, name, cnpj, "Itu")
}

func (e *Env) OrganizationIn(token, name, cnpj, municipality string) int64 {
	e.T.Helper()
	resp := e.Do(http.MethodPost, "/api/organizations", token, map[string]any{"name": name, "cnpj": cnpj, "municipalityId": e.Municipality(municipality)})
	if resp.Status != http.StatusCreated {
		e.T.Fatalf("create organization %s: status %d, body %v", name, resp.Status, resp.Body)
	}
	return ID(resp.Body)
}

func (e *Env) Contact(token, name, phone string, orgID, sectorID int64) int64 {
	e.T.Helper()
	resp := e.Do(http.MethodPost, "/api/contacts", token, map[string]any{"name": name, "phone": phone, "organizationId": orgID, "sectorIds": []int64{sectorID}})
	if resp.Status != http.StatusCreated {
		e.T.Fatalf("create contact %s: status %d, body %v", name, resp.Status, resp.Body)
	}
	return ID(resp.Body)
}

func (e *Env) MediaFile(key string) int64 {
	e.T.Helper()
	var id int64
	if err := e.Pool.QueryRow(e.T.Context(), `
		insert into media_files (storage_key, mime_type, size_bytes, sha256)
		values ($1, 'image/jpeg', 10, repeat('a', 64)) returning id`, key).Scan(&id); err != nil {
		e.T.Fatalf("media file %s: %v", key, err)
	}
	return id
}

func (e *Env) Count(table string) int {
	e.T.Helper()
	var n int
	if err := e.Pool.QueryRow(e.T.Context(), "select count(*) from "+table).Scan(&n); err != nil {
		e.T.Fatal(err)
	}
	return n
}

func Names(list []map[string]any) []string {
	out := make([]string, len(list))
	for i, item := range list {
		out[i], _ = item["name"].(string)
	}
	return out
}

func ID(body map[string]any) int64 {
	v, _ := body["id"].(float64)
	return int64(v)
}
