package helpdesk

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"strings"

	"github.com/jackc/pgx/v5"

	"github.com/gcaspp-labs/xet/backend/internal/features/helpdesk/messaging"
	"github.com/gcaspp-labs/xet/backend/internal/platform/nullable"
)

type storedContactCard struct {
	Name         string               `json:"name"`
	Organization *string              `json:"organization"`
	Phones       []storedContactPhone `json:"phones"`
}

type storedContactPhone struct {
	Phone      string  `json:"phone"`
	WhatsAppID *string `json:"wa_id"`
}

func encodeContactCards(in []messaging.ContactCard) (cards []byte, ok bool, err error) {
	var stored []storedContactCard
	for _, c := range in {
		card := storedContactCard{
			Name:         strings.TrimSpace(c.Name),
			Organization: nullable.String(strings.TrimSpace(c.Organization)),
			Phones:       []storedContactPhone{},
		}
		for _, p := range c.Phones {
			phone := onlyDigits(p.Phone)
			if phone == "" {
				continue
			}
			card.Phones = append(card.Phones, storedContactPhone{Phone: phone, WhatsAppID: nullable.String(onlyDigits(p.WhatsAppID))})
		}
		if card.Name != "" {
			stored = append(stored, card)
		}
	}
	if len(stored) == 0 {
		return nil, false, nil
	}
	cards, err = json.Marshal(stored)
	if err != nil {
		return nil, false, fmt.Errorf("encode contact cards: %w", err)
	}
	return cards, true, nil
}

type ContactCard struct {
	Name         string
	Organization *string
	Phones       []ContactPhone
}

type ContactPhone struct {
	Phone      string
	WhatsAppID *string
}

func ReadContactCards(raw []byte) ([]ContactCard, error) {
	if raw == nil {
		return nil, nil
	}
	var stored []storedContactCard
	if err := json.Unmarshal(raw, &stored); err != nil {
		return nil, fmt.Errorf("decode contact cards: %w", err)
	}
	out := make([]ContactCard, len(stored))
	for i, c := range stored {
		out[i] = ContactCard{Name: c.Name, Organization: c.Organization, Phones: make([]ContactPhone, len(c.Phones))}
		for j, p := range c.Phones {
			out[i].Phones[j] = ContactPhone(p)
		}
	}
	return out, nil
}

func onlyDigits(s string) string {
	var b strings.Builder
	for _, r := range s {
		if r >= '0' && r <= '9' {
			b.WriteRune(r)
		}
	}
	return b.String()
}

func (s *Service) cardOf(ctx context.Context, contactID int64) ([]byte, error) {
	c, err := s.q.GetContactWithOrganization(ctx, contactID)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, ErrUnknownContact
	}
	if err != nil {
		return nil, fmt.Errorf("get contact: %w", err)
	}
	if !c.Contact.Registered || c.Contact.Phone == nil || *c.Contact.Phone == "" {
		return nil, ErrContactNotSendable
	}
	card := messaging.ContactCard{Name: c.Contact.Name, Phones: []messaging.ContactPhone{{Phone: *c.Contact.Phone}}}
	if c.OrganizationName != nil {
		card.Organization = *c.OrganizationName
		if c.MunicipalityName != nil && *c.MunicipalityName != "" {
			card.Organization += " — " + *c.MunicipalityName
		}
	}
	cards, ok, err := encodeContactCards([]messaging.ContactCard{card})
	if err != nil {
		return nil, err
	}
	if !ok {
		return nil, ErrContactNotSendable
	}
	return cards, nil
}

func decodeContactCards(raw []byte) ([]messaging.ContactCard, error) {
	var stored []storedContactCard
	if err := json.Unmarshal(raw, &stored); err != nil {
		return nil, fmt.Errorf("decode contact cards: %w", err)
	}
	out := make([]messaging.ContactCard, len(stored))
	for i, c := range stored {
		out[i] = messaging.ContactCard{Name: c.Name}
		if c.Organization != nil {
			out[i].Organization = *c.Organization
		}
		for _, p := range c.Phones {
			phone := messaging.ContactPhone{Phone: p.Phone}
			if p.WhatsAppID != nil {
				phone.WhatsAppID = *p.WhatsAppID
			}
			out[i].Phones = append(out[i].Phones, phone)
		}
	}
	return out, nil
}

func sentCard(raw []byte) (messaging.ContactCard, error) {
	cards, err := decodeContactCards(raw)
	if err != nil {
		return messaging.ContactCard{}, err
	}
	if len(cards) == 0 {
		return messaging.ContactCard{}, errors.New("contact message without cards")
	}
	return cards[0], nil
}

func firstCardName(raw []byte) (string, error) {
	card, err := sentCard(raw)
	if err != nil {
		return "", fmt.Errorf("quoted contact: %w", err)
	}
	return card.Name, nil
}
