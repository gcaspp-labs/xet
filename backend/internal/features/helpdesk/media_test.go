package helpdesk_test

import (
	"bytes"
	"fmt"
	"net/http"
	"strings"
	"testing"

	"github.com/gcaspp-labs/xet/backend/internal/features/helpdesk/messaging"
)

// O cartão do documento (#624) usa o mesmo GET para "Visualizar" e "Baixar": sem parâmetro, o
// que o navegador mostra sai inline e o resto sai como anexo; com ?download=1, qualquer tipo sai
// como anexo. O nome original vai no cabeçalho e o sandbox continua em todos.
func TestDocumentMediaPreviewAndDownload(t *testing.T) {
	t.Parallel()
	c := newConversation(t)
	e := c.e

	const contact, phone = "5511988887777@s.whatsapp.net", "5511988887777"
	pdfData := []byte("%PDF-1.7 contrato de prestação")
	pdf := text("DOC-PDF", contact, phone, "Segue o contrato")
	pdf.Type = messaging.TypeDocument
	pdf.Media = &messaging.Media{Data: pdfData, MimeType: "application/pdf", FileName: "contrato.pdf"}
	e.receive(c.sector.ID, pdf)

	docxData := []byte("PK\x03\x04 termo de referência")
	docx := text("DOC-DOCX", contact, phone, "")
	docx.Type = messaging.TypeDocument
	docx.Media = &messaging.Media{
		Data:     docxData,
		MimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
		FileName: "termo.docx",
	}
	e.receive(c.sector.ID, docx)

	audioData := []byte("OggS áudio")
	audio := text("MEDIA-AUDIO", contact, phone, "")
	audio.Type = messaging.TypeAudio
	audio.Media = &messaging.Media{Data: audioData, MimeType: "audio/ogg; codecs=opus", DurationSeconds: 3}
	e.receive(c.sector.ID, audio)

	imageData := []byte("PNG imagem")
	image := text("MEDIA-IMAGE", contact, phone, "")
	image.Type = messaging.TypeImage
	image.Media = &messaging.Media{Data: imageData, MimeType: "image/png"}
	e.receive(c.sector.ID, image)

	videoData := []byte("MP4 vídeo")
	video := text("MEDIA-VIDEO", contact, phone, "")
	video.Type = messaging.TypeVideo
	video.Media = &messaging.Media{Data: videoData, MimeType: "video/mp4", DurationSeconds: 2}
	e.receive(c.sector.ID, video)

	// A conversa já nasce com o texto que abriu o chamado; o que importa são as mídias.
	msgs := e.messages(e.tickets(c.sector.ID)[0].ID)
	var withMedia []messageRow
	for _, m := range msgs {
		if m.MediaID != nil {
			withMedia = append(withMedia, m)
		}
	}
	if len(withMedia) != 5 {
		t.Fatalf("messages with media = %d, want 5", len(withMedia))
	}
	mediaID := func(m messageRow) int64 {
		t.Helper()
		if m.MediaID == nil {
			t.Fatalf("message %+v without media", m)
		}
		return *m.MediaID
	}
	pdfID, docxID, audioID := mediaID(withMedia[0]), mediaID(withMedia[1]), mediaID(withMedia[2])
	imageID, videoID := mediaID(withMedia[3]), mediaID(withMedia[4])

	check := func(name string, id int64, query, wantDisposition, wantMime, fileName string, wantBody []byte) {
		t.Helper()
		status, header, body := e.get(fmt.Sprintf("/api/media/%d%s", id, query), c.anaToken)
		if status != http.StatusOK {
			t.Fatalf("%s: status %d, quer 200", name, status)
		}
		if got := header.Get("Content-Type"); got != wantMime {
			t.Fatalf("%s: Content-Type = %q, quer %q", name, got, wantMime)
		}
		// O nome original continua no cabeçalho, para o "Baixar" salvar com ele.
		if got := header.Get("Content-Disposition"); !strings.HasPrefix(got, wantDisposition+";") ||
			!strings.Contains(got, fileName) {
			t.Fatalf("%s: Content-Disposition = %q, quer %q com %q", name, got, wantDisposition, fileName)
		}
		if got := header.Get("Content-Security-Policy"); got != "sandbox" {
			t.Fatalf("%s: Content-Security-Policy = %q, quer sandbox", name, got)
		}
		if got := header.Get("X-Content-Type-Options"); got != "nosniff" {
			t.Fatalf("%s: X-Content-Type-Options = %q, quer nosniff", name, got)
		}
		if !bytes.Equal(body, wantBody) {
			t.Fatalf("%s: body = %q, quer %q", name, body, wantBody)
		}
	}

	const docxMime = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
	const audioMime = "audio/ogg; codecs=opus"

	// O PDF abre no navegador (o "Visualizar" aponta para cá) e o sandbox não o impede:
	// conferido no Chromium 156.0.8078.4, registrado na PR. Ele também baixa com ?download=1.
	check("pdf inline", pdfID, "", "inline", "application/pdf", "contrato.pdf", pdfData)
	check("pdf download", pdfID, "?download=1", "attachment", "application/pdf", "contrato.pdf", pdfData)

	// O DOCX já é anexo sem parâmetro; com ?download=1 continua anexo.
	check("docx inline path", docxID, "", "attachment", docxMime, "termo.docx", docxData)
	check("docx download", docxID, "?download=1", "attachment", docxMime, "termo.docx", docxData)

	// Áudio, vídeo e imagem continuam abrindo no navegador sem parâmetro e baixam com ?download=1.
	check("audio inline", audioID, "", "inline", audioMime, "arquivo-", audioData)
	check("audio download", audioID, "?download=1", "attachment", audioMime, "arquivo-", audioData)
	check("image inline", imageID, "", "inline", "image/png", "arquivo-", imageData)
	check("image download", imageID, "?download=1", "attachment", "image/png", "arquivo-", imageData)
	check("video inline", videoID, "", "inline", "video/mp4", "arquivo-", videoData)
	check("video download", videoID, "?download=1", "attachment", "video/mp4", "arquivo-", videoData)
}
