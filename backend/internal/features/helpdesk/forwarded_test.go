package helpdesk_test

import (
	"testing"

	"github.com/gcaspp-labs/xet/backend/internal/features/helpdesk/messaging"
)

func TestForwardedMessagesAreRecordedAndReturnedByTheAPI(t *testing.T) {
	t.Parallel()
	c := newQuoteCase(t)
	cases := []struct {
		id       string
		mark     bool
		frequent bool
		message  messaging.Message
		wantType string
	}{
		{
			id: "FWD-TEXT", mark: true, frequent: false, wantType: "text",
			message: text("FWD-TEXT", quoteContact, quotePhone, "Bom dia"),
		},
		{
			id: "FWD-TEXT-FREQ", mark: true, frequent: true, wantType: "text",
			message: text("FWD-TEXT-FREQ", quoteContact, quotePhone, "Bom dia de novo"),
		},
		{
			id: "FWD-IMAGE", mark: true, frequent: false, wantType: "image",
			message: mediaMessage("FWD-IMAGE", messaging.TypeImage, "foto.jpg", "image/jpeg"),
		},
		{
			id: "FWD-VIDEO", mark: true, frequent: false, wantType: "video",
			message: mediaMessage("FWD-VIDEO", messaging.TypeVideo, "video.mp4", "video/mp4"),
		},
		{
			id: "FWD-AUDIO", mark: true, frequent: false, wantType: "audio",
			message: mediaMessage("FWD-AUDIO", messaging.TypeAudio, "", "audio/ogg"),
		},
		{
			id: "FWD-DOCUMENT", mark: true, frequent: false, wantType: "document",
			message: mediaMessage("FWD-DOCUMENT", messaging.TypeDocument, "nota.pdf", "application/pdf"),
		},
		{
			id: "FWD-STICKER", mark: true, frequent: false, wantType: "sticker",
			message: mediaMessage("FWD-STICKER", messaging.TypeSticker, "", "image/webp"),
		},
		{
			id: "FWD-CONTACT", mark: true, frequent: false, wantType: "contact",
			message: forwardedContact("FWD-CONTACT"),
		},
		{
			id: "PLAIN", mark: false, frequent: false, wantType: "text",
			message: text("PLAIN", quoteContact, quotePhone, "Mensagem normal"),
		},
	}
	for i := range cases {
		cases[i].message.Forwarded = cases[i].mark
		cases[i].message.ForwardedFrequently = cases[i].frequent
		c.receive(c.sector.ID, cases[i].message)
	}
	ticket := c.tickets(c.sector.ID)[0].ID
	for _, tc := range cases {
		got := c.apiMessage(ticket, tc.id)
		if got["type"] != tc.wantType {
			t.Fatalf("%s: type = %v, want %s", tc.id, got["type"], tc.wantType)
		}
		if got["forwarded"] != tc.mark || got["forwardedFrequently"] != tc.frequent {
			t.Fatalf("%s: forwarded = %v, frequently = %v; want %v, %v",
				tc.id, got["forwarded"], got["forwardedFrequently"], tc.mark, tc.frequent)
		}
	}
}

func TestForwardedFrequentlyWithoutTheForwardedMarkIsIgnored(t *testing.T) {
	t.Parallel()
	c := newQuoteCase(t)
	msg := text("FWD-ODD", quoteContact, quotePhone, "Sem marca")
	msg.Forwarded = false
	msg.ForwardedFrequently = true
	c.receive(c.sector.ID, msg)
	ticket := c.tickets(c.sector.ID)[0].ID
	got := c.apiMessage(ticket, "FWD-ODD")
	if got["forwarded"] != false || got["forwardedFrequently"] != false {
		t.Fatalf("forwarded = %v, frequently = %v; want false, false", got["forwarded"], got["forwardedFrequently"])
	}
}

func mediaMessage(id string, typ messaging.MessageType, fileName, mimeType string) messaging.Message {
	m := text(id, quoteContact, quotePhone, "")
	m.Type = typ
	m.Media = &messaging.Media{Data: []byte("bytes"), MimeType: mimeType, FileName: fileName}
	return m
}

func forwardedContact(id string) messaging.Message {
	m := text(id, quoteContact, quotePhone, "")
	m.Type = messaging.TypeContact
	m.ContactCards = []messaging.ContactCard{{
		Name:   "Maria",
		Phones: []messaging.ContactPhone{{Phone: "5521966665555"}},
	}}
	return m
}
