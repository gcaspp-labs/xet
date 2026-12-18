package fake

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/go-chi/chi/v5"

	"github.com/gcaspp-labs/xet/backend/internal/features/helpdesk/messaging"
)

func (a *Adapter) Handler() http.Handler {
	r := chi.NewRouter()
	r.Post("/messaging/sectors/{sectorID}/pair", func(w http.ResponseWriter, r *http.Request) {
		var body struct {
			AccountID string `json:"accountId"`
		}
		_ = json.NewDecoder(r.Body).Decode(&body)
		a.control(w, r, func(sectorID int64) error {
			if body.AccountID == "" {
				body.AccountID = fmt.Sprintf("%d@s.whatsapp.net", 5511900000000+sectorID)
			}
			return a.Pair(r.Context(), sectorID, body.AccountID)
		})
	})
	r.Post("/messaging/sectors/{sectorID}/qr", func(w http.ResponseWriter, r *http.Request) {
		a.control(w, r, func(sectorID int64) error { return a.NextQR(r.Context(), sectorID) })
	})
	r.Post("/messaging/sectors/{sectorID}/drop", func(w http.ResponseWriter, r *http.Request) {
		a.control(w, r, func(sectorID int64) error { return a.Drop(r.Context(), sectorID) })
	})
	r.Post("/messaging/sectors/{sectorID}/hold", func(w http.ResponseWriter, r *http.Request) {
		a.control(w, r, func(sectorID int64) error { a.Hold(sectorID); return nil })
	})
	r.Post("/messaging/sectors/{sectorID}/release", func(w http.ResponseWriter, r *http.Request) {
		a.control(w, r, func(sectorID int64) error { a.Release(sectorID); return nil })
	})
	r.Post("/messaging/sectors/{sectorID}/receive", func(w http.ResponseWriter, r *http.Request) {
		var body struct {
			ExternalMessageID   string                `json:"externalMessageId"`
			Phone               string                `json:"phone"`
			ContactName         string                `json:"contactName"`
			Type                messaging.MessageType `json:"type"`
			Body                string                `json:"body"`
			Forwarded           bool                  `json:"forwarded"`
			ForwardedFrequently bool                  `json:"forwardedFrequently"`
			Media               *struct {
				Data            []byte `json:"data"`
				MimeType        string `json:"mimeType"`
				FileName        string `json:"fileName"`
				DurationSeconds int    `json:"durationSeconds"`
			} `json:"media"`
			Quote *struct {
				ExternalMessageID string `json:"externalMessageId"`
				Snippet           *struct {
					Type messaging.MessageType `json:"type"`
					Text string                `json:"text"`
				} `json:"snippet"`
			} `json:"quote"`
			ContactCards []struct {
				Name         string `json:"name"`
				Organization string `json:"organization"`
				Phones       []struct {
					Phone      string `json:"phone"`
					WhatsAppID string `json:"whatsAppId"`
				} `json:"phones"`
			} `json:"contactCards"`
			Preview *struct {
				URL         string `json:"url"`
				Title       string `json:"title"`
				Description string `json:"description"`
				Thumbnail   []byte `json:"thumbnail"`
			} `json:"preview"`
		}
		if err := json.NewDecoder(r.Body).Decode(&body); err != nil || body.ExternalMessageID == "" || body.Phone == "" {
			http.Error(w, "externalMessageId and phone are required", http.StatusBadRequest)
			return
		}
		msg := messaging.Message{
			ExternalMessageID:   body.ExternalMessageID,
			ExternalContactID:   body.Phone + "@s.whatsapp.net",
			Phone:               body.Phone,
			ContactName:         body.ContactName,
			Type:                messaging.TypeText,
			Body:                body.Body,
			Forwarded:           body.Forwarded,
			ForwardedFrequently: body.ForwardedFrequently,
			SentAt:              time.Now(),
		}
		if body.Type != "" {
			msg.Type = body.Type
		}
		if body.Media != nil {
			msg.Media = &messaging.Media{
				Data: body.Media.Data, MimeType: body.Media.MimeType,
				FileName: body.Media.FileName, DurationSeconds: body.Media.DurationSeconds,
			}
		}
		if body.Quote != nil {
			msg.Quote = &messaging.Quote{ExternalMessageID: body.Quote.ExternalMessageID}
			if sn := body.Quote.Snippet; sn != nil {
				msg.Quote.Snippet = &messaging.QuoteSnippet{Type: messaging.TypeText, Text: sn.Text}
				if sn.Type != "" {
					msg.Quote.Snippet.Type = sn.Type
				}
			}
		}
		for _, c := range body.ContactCards {
			card := messaging.ContactCard{Name: c.Name, Organization: c.Organization}
			for _, p := range c.Phones {
				card.Phones = append(card.Phones, messaging.ContactPhone{Phone: p.Phone, WhatsAppID: p.WhatsAppID})
			}
			msg.ContactCards = append(msg.ContactCards, card)
		}
		if body.Preview != nil {
			msg.Preview = &messaging.Preview{
				URL: body.Preview.URL, Title: body.Preview.Title,
				Description: body.Preview.Description, Thumbnail: body.Preview.Thumbnail,
			}
		}
		a.control(w, r, func(sectorID int64) error { return a.Receive(r.Context(), sectorID, msg) })
	})
	r.Post("/messaging/sectors/{sectorID}/send-outside", func(w http.ResponseWriter, r *http.Request) {
		var body struct {
			ExternalMessageID string    `json:"externalMessageId"`
			Phone             string    `json:"phone"`
			ContactName       string    `json:"contactName"`
			Body              string    `json:"body"`
			At                time.Time `json:"at"`
		}
		if err := json.NewDecoder(r.Body).Decode(&body); err != nil || body.ExternalMessageID == "" || body.Phone == "" {
			http.Error(w, "externalMessageId and phone are required", http.StatusBadRequest)
			return
		}
		sentAt := body.At
		if sentAt.IsZero() {
			sentAt = time.Now()
		}
		msg := messaging.Message{
			ExternalMessageID: body.ExternalMessageID,
			ExternalContactID: body.Phone + "@s.whatsapp.net",
			Phone:             body.Phone,
			ContactName:       body.ContactName,
			Type:              messaging.TypeText,
			Body:              body.Body,
			SentAt:            sentAt,
		}
		a.control(w, r, func(sectorID int64) error { return a.SendOutside(r.Context(), sectorID, msg) })
	})
	r.Post("/messaging/sectors/{sectorID}/react", func(w http.ResponseWriter, r *http.Request) {
		var body struct {
			TargetExternalMessageID string `json:"targetExternalMessageId"`
			Phone                   string `json:"phone"`
			Emoji                   string `json:"emoji"`
			FromSectorPhone         bool   `json:"fromSectorPhone"`
			Group                   bool   `json:"group"`
		}
		if err := json.NewDecoder(r.Body).Decode(&body); err != nil || body.TargetExternalMessageID == "" || body.Phone == "" {
			http.Error(w, "targetExternalMessageId and phone are required", http.StatusBadRequest)
			return
		}
		ev := messaging.ReactionReceived{
			TargetExternalMessageID: body.TargetExternalMessageID,
			ExternalContactID:       body.Phone + "@s.whatsapp.net",
			Phone:                   body.Phone,
			Emoji:                   body.Emoji,
			FromSectorPhone:         body.FromSectorPhone,
			Group:                   body.Group,
		}
		a.control(w, r, func(sectorID int64) error { return a.React(r.Context(), sectorID, ev) })
	})
	r.Post("/messaging/sectors/{sectorID}/edit", func(w http.ResponseWriter, r *http.Request) {
		var body struct {
			changeBody
			Body string `json:"body"`
		}
		if err := json.NewDecoder(r.Body).Decode(&body); err != nil || body.TargetExternalMessageID == "" || body.Phone == "" {
			http.Error(w, "targetExternalMessageId and phone are required", http.StatusBadRequest)
			return
		}
		ev := messaging.MessageEdited{
			ExternalEventID: body.ExternalEventID, TargetExternalMessageID: body.TargetExternalMessageID,
			ExternalContactID: body.Phone + "@s.whatsapp.net", Phone: body.Phone,
			FromSector: body.FromSector, Body: body.Body, At: body.At,
		}
		a.control(w, r, func(sectorID int64) error { return a.Edit(r.Context(), sectorID, ev) })
	})
	r.Post("/messaging/sectors/{sectorID}/revoke", func(w http.ResponseWriter, r *http.Request) {
		var body changeBody
		if err := json.NewDecoder(r.Body).Decode(&body); err != nil || body.TargetExternalMessageID == "" || body.Phone == "" {
			http.Error(w, "targetExternalMessageId and phone are required", http.StatusBadRequest)
			return
		}
		ev := messaging.MessageRevoked{
			ExternalEventID: body.ExternalEventID, TargetExternalMessageID: body.TargetExternalMessageID,
			ExternalContactID: body.Phone + "@s.whatsapp.net", Phone: body.Phone,
			FromSector: body.FromSector, At: body.At,
		}
		a.control(w, r, func(sectorID int64) error { return a.Revoke(r.Context(), sectorID, ev) })
	})
	r.Post("/messaging/capabilities", func(w http.ResponseWriter, r *http.Request) {
		var body *struct {
			EditWindowSeconds   int  `json:"editWindowSeconds"`
			RevokeWindowSeconds int  `json:"revokeWindowSeconds"`
			ReceivesChanges     bool `json:"receivesChanges"`
		}
		if err := json.NewDecoder(r.Body).Decode(&body); err != nil && !errors.Is(err, io.EOF) {
			http.Error(w, "invalid body", http.StatusBadRequest)
			return
		}
		c := DefaultCapabilities
		if body != nil {
			c = messaging.Capabilities{
				EditWindow:      time.Duration(body.EditWindowSeconds) * time.Second,
				RevokeWindow:    time.Duration(body.RevokeWindowSeconds) * time.Second,
				ReceivesChanges: body.ReceivesChanges,
			}
		}
		a.SetCapabilities(c)
		w.WriteHeader(http.StatusNoContent)
	})
	r.Post("/messaging/sectors/{sectorID}/status", func(w http.ResponseWriter, r *http.Request) {
		var body struct {
			Status             messaging.DeliveryStatus `json:"status"`
			ExternalMessageIDs []string                 `json:"externalMessageIds"`
		}
		if err := json.NewDecoder(r.Body).Decode(&body); err != nil || body.Status == "" {
			http.Error(w, "status is required", http.StatusBadRequest)
			return
		}
		a.control(w, r, func(sectorID int64) error {
			return a.UpdateStatus(r.Context(), sectorID, body.Status, body.ExternalMessageIDs...)
		})
	})
	r.Post("/messaging/sectors/{sectorID}/saved-contacts", func(w http.ResponseWriter, r *http.Request) {
		var body struct {
			Contacts []struct {
				Name  string `json:"name"`
				Phone string `json:"phone"`
			} `json:"contacts"`
		}
		if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
			http.Error(w, "invalid body", http.StatusBadRequest)
			return
		}
		contacts := make([]messaging.SavedContact, len(body.Contacts))
		for i, c := range body.Contacts {
			contacts[i] = messaging.SavedContact{Name: c.Name, Phone: c.Phone}
		}
		a.control(w, r, func(sectorID int64) error {
			a.SetSavedContacts(sectorID, contacts...)
			return nil
		})
	})
	r.Post("/messaging/sectors/{sectorID}/profile-picture", func(w http.ResponseWriter, r *http.Request) {
		var body struct {
			ContactID string `json:"contactId"`
		}
		if err := json.NewDecoder(r.Body).Decode(&body); err != nil || body.ContactID == "" {
			http.Error(w, "contactId is required", http.StatusBadRequest)
			return
		}
		a.control(w, r, func(int64) error {
			a.SetProfilePictureBaseURL(requestBaseURL(r))
			a.SetProfilePicture(body.ContactID)
			return nil
		})
	})
	r.Delete("/messaging/sectors/{sectorID}/profile-picture", func(w http.ResponseWriter, r *http.Request) {
		contactID := r.URL.Query().Get("contactId")
		if contactID == "" {
			http.Error(w, "contactId is required", http.StatusBadRequest)
			return
		}
		a.control(w, r, func(int64) error {
			a.ClearProfilePicture(contactID)
			return nil
		})
	})
	r.Get("/messaging/profile-pictures/{contactID}/{size}", func(w http.ResponseWriter, r *http.Request) {
		data, ok := a.ProfilePictureImage(chi.URLParam(r, "contactID"), chi.URLParam(r, "size"))
		if !ok {
			http.NotFound(w, r)
			return
		}
		w.Header().Set("Content-Type", "image/png")
		_, _ = w.Write(data)
	})
	r.Post("/messaging/sectors/{sectorID}/fail-next-profile-picture", func(w http.ResponseWriter, r *http.Request) {
		a.control(w, r, func(sectorID int64) error {
			a.FailNextProfilePicture(sectorID, ErrProfilePictureUnreachable)
			return nil
		})
	})
	r.Post("/messaging/sectors/{sectorID}/fail-next-reaction", func(w http.ResponseWriter, r *http.Request) {
		a.control(w, r, func(sectorID int64) error {
			a.FailNextReaction(sectorID)
			return nil
		})
	})
	r.Post("/messaging/sectors/{sectorID}/fail-next-change", func(w http.ResponseWriter, r *http.Request) {
		var body *struct {
			Result string `json:"result"`
		}
		if err := json.NewDecoder(r.Body).Decode(&body); err != nil && !errors.Is(err, io.EOF) {
			http.Error(w, "invalid body", http.StatusBadRequest)
			return
		}
		fail := messaging.ErrNotAccepted
		if body != nil && body.Result == "uncertain" {
			fail = context.DeadlineExceeded
		}
		a.control(w, r, func(sectorID int64) error {
			a.FailNextChange(sectorID, fail)
			return nil
		})
	})
	r.Post("/messaging/sectors/{sectorID}/unreachable", func(w http.ResponseWriter, r *http.Request) {
		a.control(w, r, func(sectorID int64) error {
			a.FailNextDisconnect(sectorID)
			return nil
		})
	})
	r.Post("/messaging/sectors/{sectorID}/logout", func(w http.ResponseWriter, r *http.Request) {
		a.control(w, r, func(sectorID int64) error { return a.LogOut(r.Context(), sectorID) })
	})
	r.Get("/messaging/sectors/{sectorID}/sent", func(w http.ResponseWriter, r *http.Request) {
		sectorID, err := strconv.ParseInt(chi.URLParam(r, "sectorID"), 10, 64)
		if err != nil {
			http.Error(w, "invalid sector", http.StatusNotFound)
			return
		}
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(a.sentTo(sectorID))
	})
	return r
}

type sentItem struct {
	ID                      string     `json:"id"`
	Kind                    string     `json:"kind"`
	Type                    string     `json:"type,omitempty"`
	To                      string     `json:"to,omitempty"`
	Body                    string     `json:"body,omitempty"`
	Card                    *sentCard  `json:"card,omitempty"`
	Quote                   *sentQuote `json:"quote,omitempty"`
	Emoji                   string     `json:"emoji,omitempty"`
	TargetExternalMessageID string     `json:"targetExternalMessageId,omitempty"`
}

type sentCard struct {
	Name         string   `json:"name"`
	Organization string   `json:"organization,omitempty"`
	Phones       []string `json:"phones,omitempty"`
}

type sentQuote struct {
	ExternalMessageID string `json:"externalMessageId"`
	Type              string `json:"type,omitempty"`
	Text              string `json:"text,omitempty"`
}

func quoteOf(q *messaging.Quote) *sentQuote {
	if q == nil {
		return nil
	}
	out := &sentQuote{ExternalMessageID: q.ExternalMessageID}
	if q.Snippet != nil {
		out.Type = string(q.Snippet.Type)
		out.Text = q.Snippet.Text
	}
	return out
}

func (a *Adapter) sentTo(sectorID int64) []sentItem {
	a.mu.Lock()
	defer a.mu.Unlock()
	items := []sentItem{}
	for _, entry := range a.outbox {
		item := sentItem{ID: entry.id}
		var sector int64
		switch m := entry.message.(type) {
		case messaging.TextMessage:
			sector = m.SectorID
			item.Kind, item.To, item.Body, item.Quote = "text", m.To, m.Body, quoteOf(m.Quote)
		case messaging.MediaMessage:
			sector = m.SectorID
			item.Kind, item.Type, item.To = "media", string(m.Type), m.To
			item.Body, item.Quote = m.Caption, quoteOf(m.Quote)
		case messaging.ContactMessage:
			sector = m.SectorID
			card := sentCard{Name: m.Card.Name, Organization: m.Card.Organization}
			for _, p := range m.Card.Phones {
				card.Phones = append(card.Phones, p.Phone)
			}
			item.Kind, item.To, item.Card, item.Quote = "contact", m.To, &card, quoteOf(m.Quote)
		case messaging.Reaction:
			sector = m.SectorID
			item.Kind, item.To, item.Emoji = "reaction", m.To, m.Emoji
			item.TargetExternalMessageID = m.TargetExternalMessageID
		case messaging.MessageEdit:
			sector = m.SectorID
			item.Kind, item.Type, item.To = "edit", string(m.Type), m.To
			item.Body, item.TargetExternalMessageID = m.Body, m.TargetExternalMessageID
		case messaging.MessageRevoke:
			sector = m.SectorID
			item.Kind, item.To = "revoke", m.To
			item.TargetExternalMessageID = m.TargetExternalMessageID
		default:
			continue
		}
		if sector != sectorID {
			continue
		}
		items = append(items, item)
	}
	return items
}

type changeBody struct {
	ExternalEventID         string    `json:"externalEventId"`
	TargetExternalMessageID string    `json:"targetExternalMessageId"`
	Phone                   string    `json:"phone"`
	FromSector              bool      `json:"fromSector"`
	At                      time.Time `json:"at"`
}

func requestBaseURL(r *http.Request) string {
	scheme := "http"
	if r.TLS != nil {
		scheme = "https"
	}
	prefix := r.URL.Path
	if i := strings.LastIndex(prefix, "/sectors/"); i >= 0 {
		prefix = prefix[:i]
	}
	return scheme + "://" + r.Host + prefix
}

func (a *Adapter) control(w http.ResponseWriter, r *http.Request, action func(sectorID int64) error) {
	sectorID, err := strconv.ParseInt(chi.URLParam(r, "sectorID"), 10, 64)
	if err != nil {
		http.Error(w, "invalid sector", http.StatusNotFound)
		return
	}
	err = action(sectorID)
	switch {
	case errors.Is(err, ErrNotPairing):
		http.Error(w, err.Error(), http.StatusConflict)
	case err != nil:
		http.Error(w, err.Error(), http.StatusInternalServerError)
	default:
		w.WriteHeader(http.StatusNoContent)
	}
}
