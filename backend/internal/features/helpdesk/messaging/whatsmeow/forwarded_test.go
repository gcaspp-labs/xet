package whatsmeow

import (
	"strings"
	"testing"
	"time"

	"go.mau.fi/whatsmeow/proto/waE2E"
	"google.golang.org/protobuf/proto"

	"github.com/gcaspp-labs/xet/backend/internal/features/helpdesk/messaging"
)

func TestAlbumMessageBecomesNoMessage(t *testing.T) {
	a, rec, logs := newTestAdapter(t)
	s := &session{sectorID: 7, adapter: a}
	at := time.Date(2026, 12, 18, 9, 0, 0, 0, time.UTC)
	album := &waE2E.Message{AlbumMessage: &waE2E.AlbumMessage{ExpectedImageCount: proto.Uint32(2)}}

	rec.reset()
	if !s.message(incoming("ALB-1", false, at, album)) {
		t.Fatal("album event not acknowledged")
	}
	rec.mu.Lock()
	events := append([]messaging.Event(nil), rec.events...)
	rec.mu.Unlock()
	if len(events) != 0 {
		t.Fatalf("events = %#v, want none", events)
	}
	if strings.Contains(logs.String(), "whatsapp message unsupported") {
		t.Fatalf("album was logged as unsupported: %s", logs)
	}
}

func TestForwardedMessageKeepsTheMarkForEachType(t *testing.T) {
	a, rec, _ := newTestAdapter(t)
	at := time.Date(2026, 12, 18, 9, 0, 0, 0, time.UTC)
	s := &session{sectorID: 7, adapter: a, downloads: downloads{data: []byte("x")}}
	forwarded := func() *waE2E.ContextInfo {
		return &waE2E.ContextInfo{IsForwarded: proto.Bool(true), ForwardingScore: proto.Uint32(5)}
	}
	cases := []struct {
		name string
		raw  *waE2E.Message
		want messaging.MessageType
	}{
		{name: "text", want: messaging.TypeText, raw: &waE2E.Message{ExtendedTextMessage: &waE2E.ExtendedTextMessage{
			Text: proto.String("Bom dia"), ContextInfo: forwarded(),
		}}},
		{name: "image", want: messaging.TypeImage, raw: &waE2E.Message{ImageMessage: &waE2E.ImageMessage{
			Mimetype: proto.String("image/jpeg"), FileLength: proto.Uint64(1), ContextInfo: forwarded(),
		}}},
		{name: "video", want: messaging.TypeVideo, raw: &waE2E.Message{VideoMessage: &waE2E.VideoMessage{
			Mimetype: proto.String("video/mp4"), FileLength: proto.Uint64(1), ContextInfo: forwarded(),
		}}},
		{name: "audio", want: messaging.TypeAudio, raw: &waE2E.Message{AudioMessage: &waE2E.AudioMessage{
			Mimetype: proto.String("audio/ogg"), FileLength: proto.Uint64(1), ContextInfo: forwarded(),
		}}},
		{name: "document", want: messaging.TypeDocument, raw: &waE2E.Message{DocumentMessage: &waE2E.DocumentMessage{
			Mimetype: proto.String("application/pdf"), FileName: proto.String("nota.pdf"), FileLength: proto.Uint64(1), ContextInfo: forwarded(),
		}}},
		{name: "contact", want: messaging.TypeContact, raw: &waE2E.Message{ContactMessage: &waE2E.ContactMessage{
			DisplayName: proto.String("Maria"),
			Vcard:       proto.String("BEGIN:VCARD\nVERSION:3.0\nFN:Maria\nTEL;type=CELL:+5511988887777\nEND:VCARD"),
			ContextInfo: forwarded(),
		}}},
		{name: "sticker", want: messaging.TypeSticker, raw: &waE2E.Message{StickerMessage: &waE2E.StickerMessage{
			Mimetype: proto.String("image/webp"), FileLength: proto.Uint64(1), ContextInfo: forwarded(),
		}}},
	}
	for i, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			rec.reset()
			if !s.message(incoming("FWD-"+tc.name, false, at.Add(time.Duration(i)*time.Second), tc.raw)) {
				t.Fatal("event not acknowledged")
			}
			rec.mu.Lock()
			events := append([]messaging.Event(nil), rec.events...)
			rec.mu.Unlock()
			if len(events) != 1 {
				t.Fatalf("events = %#v, want one", events)
			}
			got, ok := events[0].(messaging.MessageReceived)
			if !ok {
				t.Fatalf("event = %#v, want MessageReceived", events[0])
			}
			if got.Message.Type != tc.want || !got.Message.Forwarded || !got.Message.ForwardedFrequently {
				t.Fatalf("message = %+v, want type %s forwarded and frequent", got.Message, tc.want)
			}
		})
	}
}

func TestForwardingScoreMarksFrequentlyFromFive(t *testing.T) {
	a, rec, _ := newTestAdapter(t)
	at := time.Date(2026, 12, 18, 9, 0, 0, 0, time.UTC)
	s := &session{sectorID: 7, adapter: a}
	cases := []struct {
		name         string
		forwarded    bool
		score        uint32
		wantMark     bool
		wantFrequent bool
	}{
		{name: "not forwarded", forwarded: false, score: 5, wantMark: false, wantFrequent: false},
		{name: "zero", forwarded: true, score: 0, wantMark: true, wantFrequent: false},
		{name: "four", forwarded: true, score: 4, wantMark: true, wantFrequent: false},
		{name: "five", forwarded: true, score: 5, wantMark: true, wantFrequent: true},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			raw := &waE2E.Message{ExtendedTextMessage: &waE2E.ExtendedTextMessage{
				Text: proto.String("Olha isso"),
				ContextInfo: &waE2E.ContextInfo{
					IsForwarded:     proto.Bool(tc.forwarded),
					ForwardingScore: proto.Uint32(tc.score),
				},
			}}
			rec.reset()
			if !s.message(incoming("SCORE-"+tc.name, false, at, raw)) {
				t.Fatal("event not acknowledged")
			}
			rec.mu.Lock()
			events := append([]messaging.Event(nil), rec.events...)
			rec.mu.Unlock()
			got := events[0].(messaging.MessageReceived).Message
			if got.Forwarded != tc.wantMark || got.ForwardedFrequently != tc.wantFrequent {
				t.Fatalf("forwarded = %v, frequently = %v; want %v, %v",
					got.Forwarded, got.ForwardedFrequently, tc.wantMark, tc.wantFrequent)
			}
		})
	}
}
