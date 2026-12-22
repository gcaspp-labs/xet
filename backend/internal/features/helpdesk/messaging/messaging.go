package messaging

import (
	"context"
	"errors"
	"strings"
	"time"
)

var (
	ErrNotConnected    = errors.New("sector not connected")
	ErrContactNotFound = errors.New("contact not found in provider")
	ErrNotAccepted     = errors.New("provider did not accept the message")
	ErrUnsupported     = errors.New("provider does not support the action")
)

type ConnectionStatus string

const (
	StatusDisconnected ConnectionStatus = "disconnected"
	StatusConnecting   ConnectionStatus = "connecting"
	StatusConnected    ConnectionStatus = "connected"
	StatusLoggedOut    ConnectionStatus = "logged_out"
)

type MessageType string

const (
	TypeText             MessageType = "text"
	TypeImage            MessageType = "image"
	TypeVideo            MessageType = "video"
	TypeAudio            MessageType = "audio"
	TypeDocument         MessageType = "document"
	TypeContact          MessageType = "contact"
	TypeSticker          MessageType = "sticker"
	TypeUnsupported      MessageType = "unsupported"
	TypeMediaUnavailable MessageType = "media_unavailable"
)

const MaxReceivedFileSize = 100 << 20

type DeliveryStatus string

const (
	DeliverySent      DeliveryStatus = "sent"
	DeliveryDelivered DeliveryStatus = "delivered"
	DeliveryRead      DeliveryStatus = "read"
	DeliveryFailed    DeliveryStatus = "failed"
)

type Media struct {
	Data            []byte
	MimeType        string
	FileName        string
	DurationSeconds int
	Waveform        []byte
}

type Preview struct {
	URL         string
	Title       string
	Description string
	Thumbnail   []byte
}

func IsLinkAddress(address string) bool {
	return strings.HasPrefix(address, "http://") || strings.HasPrefix(address, "https://")
}

type Message struct {
	ExternalMessageID   string
	ExternalContactID   string
	Phone               string
	ContactName         string
	Group               bool
	Type                MessageType
	Body                string
	Media               *Media
	SentAt              time.Time
	Quote               *Quote
	ContactCards        []ContactCard
	Preview             *Preview
	Forwarded           bool
	ForwardedFrequently bool
}

type ContactCard struct {
	Name         string
	Phones       []ContactPhone
	Organization string
}

type ContactPhone struct {
	Phone      string
	WhatsAppID string
}

type ProfilePictureKind string

const (
	ProfilePictureFound     ProfilePictureKind = "found"
	ProfilePictureNone      ProfilePictureKind = "none"
	ProfilePictureUnchanged ProfilePictureKind = "unchanged"
)

type ProfilePicture struct {
	Kind         ProfilePictureKind
	ID           string
	ThumbnailURL string
	FullURL      string
}

type Quote struct {
	ExternalMessageID string
	FromSector        bool
	Snippet           *QuoteSnippet
}

type QuoteSnippet struct {
	Type MessageType
	Text string
}

type Event interface {
	Sector() int64
}

type ConnectionChanged struct {
	SectorID  int64
	Status    ConnectionStatus
	AccountID string
	Phone     string
}

type MessageReceived struct {
	SectorID int64
	Message  Message
}

type MessageSentOutside struct {
	SectorID int64
	Message  Message
}

type StatusUpdated struct {
	SectorID           int64
	ExternalMessageIDs []string
	Status             DeliveryStatus
	At                 time.Time
}

type ReactionReceived struct {
	SectorID                int64
	TargetExternalMessageID string
	ExternalContactID       string
	Phone                   string
	Group                   bool
	Emoji                   string
	FromSectorPhone         bool
	At                      time.Time
}

type MessageEdited struct {
	SectorID                int64
	ExternalEventID         string
	TargetExternalMessageID string
	ExternalContactID       string
	Phone                   string
	Group                   bool
	FromSector              bool
	Body                    string
	At                      time.Time
}

type MessageRevoked struct {
	SectorID                int64
	ExternalEventID         string
	TargetExternalMessageID string
	ExternalContactID       string
	Phone                   string
	Group                   bool
	FromSector              bool
	At                      time.Time
}

func (e ConnectionChanged) Sector() int64  { return e.SectorID }
func (e MessageReceived) Sector() int64    { return e.SectorID }
func (e MessageSentOutside) Sector() int64 { return e.SectorID }
func (e StatusUpdated) Sector() int64      { return e.SectorID }
func (e ReactionReceived) Sector() int64   { return e.SectorID }
func (e MessageEdited) Sector() int64      { return e.SectorID }
func (e MessageRevoked) Sector() int64     { return e.SectorID }

type EventHandler func(ctx context.Context, ev Event) error

type Account struct {
	SectorID  int64
	AccountID string
}

type TextMessage struct {
	SectorID       int64
	To             string
	Body           string
	IdempotencyKey string
	Quote          *Quote
}

type MediaMessage struct {
	SectorID       int64
	To             string
	Type           MessageType
	Media          Media
	Caption        string
	IdempotencyKey string
	Quote          *Quote
}

type ContactMessage struct {
	SectorID       int64
	To             string
	Card           ContactCard
	IdempotencyKey string
	Quote          *Quote
}

type Reaction struct {
	SectorID                int64
	To                      string
	TargetExternalMessageID string
	TargetFromSector        bool
	Emoji                   string
}

type MessageEdit struct {
	SectorID                int64
	To                      string
	TargetExternalMessageID string
	Type                    MessageType
	Body                    string
	IdempotencyKey          string
}

type MessageRevoke struct {
	SectorID                int64
	To                      string
	TargetExternalMessageID string
	IdempotencyKey          string
}

type Capabilities struct {
	EditWindow      time.Duration
	RevokeWindow    time.Duration
	ReceivesChanges bool
}

type Provider interface {
	Connect(ctx context.Context, account Account) error
	Disconnect(ctx context.Context, sectorID int64) error
	Status(sectorID int64) ConnectionStatus
	SendText(ctx context.Context, msg TextMessage) (string, error)
	SendMedia(ctx context.Context, msg MediaMessage) (string, error)
	SendContact(ctx context.Context, msg ContactMessage) (string, error)
	SendReaction(ctx context.Context, r Reaction) error
	EditMessage(ctx context.Context, edit MessageEdit) (string, error)
	RevokeMessage(ctx context.Context, revoke MessageRevoke) (string, error)
	ResolveContact(ctx context.Context, sectorID int64, phone string) (string, error)
	ProfilePicture(ctx context.Context, sectorID int64, contactID, existingID string) (ProfilePicture, error)
	Capabilities() Capabilities
}

type QRPairing interface {
	QRCode(sectorID int64) (string, bool)
}

type SavedContact struct {
	Name  string
	Phone string
}

type ContactBook interface {
	SavedContacts(ctx context.Context, sectorID int64) ([]SavedContact, error)
}
