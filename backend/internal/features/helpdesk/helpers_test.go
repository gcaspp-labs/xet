package helpdesk_test

import (
	"encoding/json"
	"fmt"
	"net/http"
	"testing"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/gcaspp-labs/xet/backend/internal/core/auth"
	"github.com/gcaspp-labs/xet/backend/internal/features/helpdesk/messaging"
	"github.com/gcaspp-labs/xet/backend/internal/testapi"
)

const testPassword = testapi.Password

type response = testapi.Response

var (
	id    = testapi.ID
	names = testapi.Names
)

type testEnv struct{ *testapi.Env }

func newTestEnv(t *testing.T, extra func(a *auth.Handler, r chi.Router)) *testEnv {
	t.Helper()
	return &testEnv{testapi.New(t, extra)}
}

// newTestEnvWith starts the API with the options of the test, such as the
// transcription feature off or a short time limit.
func newTestEnvWith(t *testing.T, opts testapi.Options) *testEnv {
	t.Helper()
	return &testEnv{testapi.NewWith(t, nil, opts)}
}

func startServer(t *testing.T, pool *pgxpool.Pool, extra func(a *auth.Handler, r chi.Router)) *testEnv {
	t.Helper()
	return &testEnv{testapi.Start(t, pool, extra)}
}

// startServerWith starts the API on the same database with the options of the
// test, such as the storage of the previous run.
func startServerWith(t *testing.T, pool *pgxpool.Pool, opts testapi.Options) *testEnv {
	t.Helper()
	return &testEnv{testapi.StartWith(t, pool, nil, opts)}
}

// editMessage asks for the edit of a message, as the panel does.
func (e *testEnv) editMessage(messageID int64, token, requestID, body string) response {
	e.T.Helper()
	return e.Do(http.MethodPost, fmt.Sprintf("/api/messages/%d/edit", messageID), token,
		map[string]string{"clientRequestId": requestID, "body": body})
}

// deleteMessage asks for the deletion of a message for everyone or only in the system.
func (e *testEnv) deleteMessage(messageID int64, token, requestID, scope string) response {
	e.T.Helper()
	return e.Do(http.MethodPost, fmt.Sprintf("/api/messages/%d/delete", messageID), token,
		map[string]string{"clientRequestId": requestID, "scope": scope})
}

// sentChanges returns the edits and deletions for everyone handed to the provider.
func (e *testEnv) sentChanges() []any {
	e.T.Helper()
	var out []any
	for _, m := range e.WhatsApp.SentMessages() {
		switch m.(type) {
		case messaging.MessageEdit, messaging.MessageRevoke:
			out = append(out, m)
		}
	}
	return out
}

type actionRow struct {
	Kind, Status string
	Reason       *string
	EventID      *string
}

func (e *testEnv) actions(messageID int64) []actionRow {
	e.T.Helper()
	rows, err := e.Pool.Query(e.T.Context(),
		"select kind::text, status::text, failure_reason, external_event_id from message_actions where message_id = $1 order by id", messageID)
	if err != nil {
		e.T.Fatal(err)
	}
	defer rows.Close()
	var out []actionRow
	for rows.Next() {
		var a actionRow
		if err := rows.Scan(&a.Kind, &a.Status, &a.Reason, &a.EventID); err != nil {
			e.T.Fatal(err)
		}
		out = append(out, a)
	}
	return out
}

// messageAudit lists the audit actions recorded on the message, in order.
func (e *testEnv) messageAudit(messageID int64) []string {
	e.T.Helper()
	rows, err := e.Pool.Query(e.T.Context(),
		"select action from audit_logs where entity_type = 'message' and entity_id = $1 order by id", messageID)
	if err != nil {
		e.T.Fatal(err)
	}
	defer rows.Close()
	var out []string
	for rows.Next() {
		var a string
		if err := rows.Scan(&a); err != nil {
			e.T.Fatal(err)
		}
		out = append(out, a)
	}
	return out
}

// backdate moves the send of the message to the past, as if it had gone ago.
func (e *testEnv) backdate(messageID int64, ago time.Duration) {
	e.T.Helper()
	if _, err := e.Pool.Exec(e.T.Context(), "update messages set sent_at = now() - $2::interval where id = $1",
		messageID, fmt.Sprintf("%d microseconds", ago.Microseconds())); err != nil {
		e.T.Fatal(err)
	}
}

// waitAction waits until the message has an action with the status.
func (e *testEnv) waitAction(messageID int64, status string) {
	e.T.Helper()
	deadline := time.Now().Add(10 * time.Second)
	for time.Now().Before(deadline) {
		for _, a := range e.actions(messageID) {
			if a.Status == status {
				return
			}
		}
		time.Sleep(10 * time.Millisecond)
	}
	e.T.Fatalf("no %s action on message %d: %+v", status, messageID, e.actions(messageID))
}

// waitTicketLockWaiters waits until n transactions wait for the lock of a ticket.
func (e *testEnv) waitTicketLockWaiters(n int) {
	e.T.Helper()
	deadline := time.Now().Add(10 * time.Second)
	for time.Now().Before(deadline) {
		var waiting int
		if err := e.Pool.QueryRow(e.T.Context(), `
			select count(*) from pg_stat_activity
			where wait_event_type = 'Lock' and query like '%from tickets%for update%' and datname = current_database()`).Scan(&waiting); err != nil {
			e.T.Fatal(err)
		}
		if waiting >= n {
			return
		}
		time.Sleep(10 * time.Millisecond)
	}
	e.T.Fatalf("fewer than %d transactions wait for a ticket", n)
}

// phoneFormFor asks for what the phone registration window starts with.
func (e *testEnv) phoneFormFor(sectorID, contactID int64, token string) response {
	e.T.Helper()
	return e.Do(http.MethodGet, fmt.Sprintf("/api/sectors/%d/phone-tickets/form?contactId=%d", sectorID, contactID), token, nil)
}

// contactWithModule creates a contact registered in the sector with one of its
// modules.
func (e *testEnv) contactWithModule(token, name, phone string, orgID, sectorID, moduleID int64) int64 {
	e.T.Helper()
	resp := e.Do(http.MethodPost, "/api/contacts", token, map[string]any{
		"name": name, "phone": phone, "organizationId": orgID,
		"sectorIds": []int64{sectorID}, "moduleIds": []int64{moduleID},
	})
	if resp.Status != http.StatusCreated {
		e.T.Fatalf("create contact %s: status %d, body %v", name, resp.Status, resp.Body)
	}
	return id(resp.Body)
}

// sentConversation is an assigned conversation with a text sent by Ana from
// the panel, known to WhatsApp.
type sentConversation struct {
	conversation
	sent int64
}

func newSentConversation(t *testing.T) sentConversation {
	t.Helper()
	c := newConversation(t)
	c.assign()
	resp := c.e.sendText(c.ticket.ID, c.anaToken, requestA, "Segue o boleto de setembro")
	if resp.Status != http.StatusOK || resp.Body["status"] != "sent" {
		t.Fatalf("send: status %d, body %v", resp.Status, resp.Body)
	}
	return sentConversation{conversation: c, sent: int64(resp.Body["id"].(float64))}
}

const (
	cardContact = "5511988887777@s.whatsapp.net"
	cardPhone   = "5511988887777"
)

// contactMessage is a contact message of the customer with the cards.
func contactMessage(id string, cards ...messaging.ContactCard) messaging.Message {
	m := text(id, cardContact, cardPhone, "")
	m.Type, m.ContactCards = messaging.TypeContact, cards
	return m
}

// storedCards returns the type and the cards recorded in the message with
// the provider ID, the cards as the column keeps them.
func (e *testEnv) storedCards(externalID string) (string, any) {
	e.T.Helper()
	var typ string
	var raw []byte
	if err := e.Pool.QueryRow(e.T.Context(),
		`select type::text, contact_cards from messages where external_message_id = $1`, externalID).Scan(&typ, &raw); err != nil {
		e.T.Fatalf("message %s: %v", externalID, err)
	}
	if raw == nil {
		return typ, nil
	}
	var cards any
	if err := json.Unmarshal(raw, &cards); err != nil {
		e.T.Fatal(err)
	}
	return typ, cards
}

func jsonValue(t *testing.T, s string) any {
	t.Helper()
	var v any
	if err := json.Unmarshal([]byte(s), &v); err != nil {
		t.Fatal(err)
	}
	return v
}
