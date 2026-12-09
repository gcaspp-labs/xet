package whatsmeow

import (
	"context"
	"errors"
	"reflect"
	"strings"
	"testing"
	"time"

	"go.mau.fi/whatsmeow"
	"go.mau.fi/whatsmeow/proto/waE2E"
	"google.golang.org/protobuf/proto"

	"github.com/gcaspp-labs/xet/backend/internal/features/helpdesk/messaging"
)

type downloads struct {
	data []byte
	err  error
}

func (d downloads) Download(context.Context, whatsmeow.DownloadableMessage) ([]byte, error) {
	return d.data, d.err
}

func TestStickerBecomesImageMessage(t *testing.T) {
	a, rec, logs := newTestAdapter(t)
	at := time.Date(2026, 11, 27, 9, 0, 0, 0, time.UTC)
	webp := []byte("RIFF\x00\x00\x00\x00WEBPVP8 ")
	sticker := &waE2E.StickerMessage{Mimetype: proto.String("image/webp"), FileLength: proto.Uint64(uint64(len(webp)))}
	s := &session{sectorID: 7, adapter: a, downloads: downloads{data: webp}}

	rec.reset()
	if !s.message(incoming("STK-1", false, at, &waE2E.Message{StickerMessage: sticker})) {
		t.Fatal("event not acknowledged")
	}
	rec.mu.Lock()
	got, ok := rec.events[0].(messaging.MessageReceived)
	rec.mu.Unlock()
	if !ok {
		t.Fatalf("event = %#v, want MessageReceived", rec.events[0])
	}
	want := messaging.Message{
		ExternalMessageID: "STK-1",
		ExternalContactID: contactChat.String(),
		Phone:             "5511988887777",
		Type:              messaging.TypeSticker,
		Media:             &messaging.Media{Data: webp, MimeType: "image/webp"},
		SentAt:            at,
	}
	if !reflect.DeepEqual(got.Message, want) {
		t.Fatalf("message = %#v\nwant %#v", got.Message, want)
	}

	before := logs.String()
	rec.reset()
	lottie := &waE2E.StickerMessage{IsLottie: proto.Bool(true), Mimetype: proto.String("application/was")}
	if !s.message(incoming("STK-2", false, at, &waE2E.Message{StickerMessage: lottie})) {
		t.Fatal("lottie event not acknowledged")
	}
	rec.mu.Lock()
	defer rec.mu.Unlock()
	gotLottie, ok := rec.events[0].(messaging.MessageReceived)
	if !ok || gotLottie.Message.Type != messaging.TypeUnsupported || gotLottie.Message.Media != nil {
		t.Fatalf("lottie event = %#v", rec.events[0])
	}
	notice := strings.TrimPrefix(logs.String(), before)
	if !strings.Contains(notice, "whatsapp message unsupported") || !strings.Contains(notice, "fields=stickerMessage") {
		t.Fatalf("lottie log = %q, want the unsupported notice with fields=stickerMessage", notice)
	}
}

func TestStickerAboveTheLimitBecomesMediaUnavailable(t *testing.T) {
	a, rec, _ := newTestAdapter(t)
	at := time.Date(2026, 11, 27, 9, 0, 0, 0, time.UTC)
	big := &waE2E.StickerMessage{
		Mimetype:   proto.String("image/webp"),
		FileLength: proto.Uint64(messaging.MaxReceivedFileSize + 1),
	}
	s := &session{sectorID: 7, adapter: a, downloads: downloads{data: []byte("x")}}

	rec.reset()
	if !s.message(incoming("STK-3", false, at, &waE2E.Message{StickerMessage: big})) {
		t.Fatal("event not acknowledged")
	}
	rec.mu.Lock()
	defer rec.mu.Unlock()
	got, ok := rec.events[0].(messaging.MessageReceived)
	if !ok || got.Message.Type != messaging.TypeMediaUnavailable || got.Message.Media != nil {
		t.Fatalf("event = %#v", rec.events[0])
	}
}

func TestStickerDownloadFailureBecomesMediaUnavailable(t *testing.T) {
	a, rec, _ := newTestAdapter(t)
	at := time.Date(2026, 11, 27, 9, 0, 0, 0, time.UTC)
	sticker := &waE2E.StickerMessage{
		Mimetype:   proto.String("image/webp"),
		FileLength: proto.Uint64(2048),
	}
	s := &session{sectorID: 7, adapter: a, downloads: downloads{err: errors.New("connection reset by peer")}}

	rec.reset()
	if !s.message(incoming("STK-4", false, at, &waE2E.Message{StickerMessage: sticker})) {
		t.Fatal("event not acknowledged")
	}
	rec.mu.Lock()
	defer rec.mu.Unlock()
	got, ok := rec.events[0].(messaging.MessageReceived)
	if !ok || got.Message.Type != messaging.TypeMediaUnavailable || got.Message.Media != nil {
		t.Fatalf("event = %#v", rec.events[0])
	}
}

func TestStickerIsQuotedWithoutText(t *testing.T) {
	quoting := incoming("Q-STK", false, time.Date(2026, 11, 27, 9, 0, 0, 0, time.UTC),
		&waE2E.Message{ExtendedTextMessage: &waE2E.ExtendedTextMessage{
			Text: proto.String("Essa mesmo?"),
			ContextInfo: &waE2E.ContextInfo{
				StanzaID:      proto.String("STK-1"),
				QuotedMessage: &waE2E.Message{StickerMessage: &waE2E.StickerMessage{Mimetype: proto.String("image/webp")}},
			},
		}})
	q := quote(quoting.Message)
	want := &messaging.Quote{ExternalMessageID: "STK-1", Snippet: &messaging.QuoteSnippet{Type: messaging.TypeSticker}}
	if !reflect.DeepEqual(q, want) {
		t.Fatalf("quote = %#v, want %#v", q, want)
	}

	ctx := replyContext(nil, contactChat, &messaging.Quote{
		ExternalMessageID: "STK-1",
		Snippet:           &messaging.QuoteSnippet{Type: messaging.TypeSticker},
	})
	if ctx.GetStanzaID() != "STK-1" || ctx.GetQuotedMessage().GetStickerMessage() == nil {
		t.Fatalf("reply context = %v", ctx)
	}
	if sn := snippet(ctx.GetQuotedMessage()); !reflect.DeepEqual(sn, &messaging.QuoteSnippet{Type: messaging.TypeSticker}) {
		t.Fatalf("snippet of the quoted sticker = %+v", sn)
	}
}
