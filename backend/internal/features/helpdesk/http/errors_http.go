package helpdeskhttp

import (
	"errors"
	"net/http"
	"strconv"
	"strings"

	"github.com/gcaspp-labs/xet/backend/internal/features/helpdesk"
	"github.com/gcaspp-labs/xet/backend/internal/platform/httpx"
)

// msgSectorForbidden is the refusal of a ticket or route of another sector,
// shared by the conversation routes and the Tentar de novo of the launch.
const msgSectorForbidden = "Você não tem acesso a este setor."

type ticketContactResponse struct {
	ID         int64   `json:"id"`
	Name       string  `json:"name"`
	Phone      *string `json:"phone"`
	Registered bool    `json:"registered"`
	// PhotoVersion changes when the contact photo changes; the screens build
	// the image address with it so they do not show the stale photo from the
	// cache. Null when the contact has no photo (spec #482).
	PhotoVersion *string `json:"photoVersion"`
}

// urlTicketID parses the ticket ID of the route; on failure it answers 404.
func urlTicketID(w http.ResponseWriter, r *http.Request) (int64, bool) {
	return httpx.URLID(w, r, "ticketID", "Chamado não encontrado.")
}

// ticketError answers the errors shared by the conversation routes.
func (h *Handler) ticketError(w http.ResponseWriter, r *http.Request, err error) {
	var notSent helpdesk.ReactionNotSentError
	var notChangeable helpdesk.NotChangeableError
	var notApplied helpdesk.ChangeNotAppliedError
	var notTranscribable helpdesk.NotTranscribableError
	switch {
	case errors.Is(err, helpdesk.ErrNotFound):
		httpx.WriteError(w, http.StatusNotFound, "Chamado não encontrado.")
	case errors.Is(err, helpdesk.ErrMessageNotFound):
		httpx.WriteError(w, http.StatusNotFound, "Mensagem não encontrada.")
	case errors.Is(err, helpdesk.ErrMediaNotFound):
		httpx.WriteError(w, http.StatusNotFound, "Arquivo não encontrado.")
	case errors.Is(err, helpdesk.ErrPhotoNotFound):
		httpx.WriteError(w, http.StatusNotFound, "Foto não encontrada.")
	case errors.Is(err, helpdesk.ErrForbidden):
		httpx.WriteError(w, http.StatusForbidden, msgSectorForbidden)
	case errors.Is(err, helpdesk.ErrNotAssignee):
		httpx.WriteError(w, http.StatusForbidden, "Apenas o responsável pelo chamado pode responder. Assuma o chamado ou peça a transferência.")
	case errors.Is(err, helpdesk.ErrClosed):
		httpx.WriteError(w, http.StatusConflict, "Este chamado já foi encerrado.")
	case errors.Is(err, helpdesk.ErrPending):
		httpx.WriteError(w, http.StatusConflict, "Este chamado está pendente. Retome o chamado para continuar.")
	case errors.Is(err, helpdesk.ErrRequestReused):
		httpx.WriteError(w, http.StatusConflict, "Este envio já foi usado em outra mensagem. Tente novamente.")
	case errors.Is(err, helpdesk.ErrNotFailed):
		httpx.WriteError(w, http.StatusConflict, "Esta mensagem não está com falha.")
	case errors.Is(err, helpdesk.ErrNotQuotable):
		httpx.WriteError(w, http.StatusUnprocessableEntity, "Não é possível responder citando esta mensagem.")
	case errors.Is(err, helpdesk.ErrInvalidAudio):
		httpx.WriteError(w, http.StatusUnprocessableEntity, "Não foi possível ler o áudio gravado. Grave novamente.")
	case errors.Is(err, helpdesk.ErrInvalidEmoji):
		httpx.WriteError(w, http.StatusUnprocessableEntity, "Escolha um emoji para reagir.")
	case errors.Is(err, helpdesk.ErrNotReactable):
		httpx.WriteError(w, http.StatusConflict, "Não é possível reagir a esta mensagem.")
	case errors.As(err, &notSent):
		httpx.WriteError(w, http.StatusBadGateway, notSent.Reason)
	case errors.As(err, &notChangeable):
		httpx.WriteError(w, http.StatusConflict, notChangeable.Reason)
	case errors.As(err, &notApplied):
		httpx.WriteError(w, http.StatusBadGateway, notApplied.Reason)
	case errors.Is(err, helpdesk.ErrChangeInProgress):
		httpx.WriteError(w, http.StatusConflict, "Esta mensagem já tem uma alteração em andamento. Aguarde a resposta do WhatsApp.")
	case errors.Is(err, helpdesk.ErrEmptyEdit):
		httpx.WriteError(w, http.StatusUnprocessableEntity, "Escreva a mensagem.")
	case errors.Is(err, helpdesk.ErrTranscriptionDisabled):
		httpx.WriteError(w, http.StatusConflict, "A transcrição de áudio está desligada neste servidor.")
	case errors.As(err, &notTranscribable):
		httpx.WriteError(w, http.StatusUnprocessableEntity, notTranscribable.Reason)
	default:
		httpx.InternalError(h.logger, w, r, err)
	}
}

// closingError answers the errors of the closing form, shared by the
// closing, the transfer between sectors and the correction.
func (h *Handler) closingError(w http.ResponseWriter, r *http.Request, err error) {
	switch {
	case errors.Is(err, helpdesk.ErrIncompleteClosing):
		httpx.WriteError(w, http.StatusUnprocessableEntity, "Preencha o assunto, a resolução e ao menos um módulo.")
	case errors.Is(err, helpdesk.ErrInvalidOrganization):
		httpx.WriteError(w, http.StatusUnprocessableEntity, "Escolha um órgão cadastrado.")
	case errors.Is(err, helpdesk.ErrInvalidModules):
		httpx.WriteError(w, http.StatusUnprocessableEntity, "Escolha módulos ativos do setor do chamado.")
	case errors.Is(err, helpdesk.ErrInvalidPeriod):
		httpx.WriteError(w, http.StatusUnprocessableEntity, "O fim precisa ser depois do início e não pode estar no futuro.")
	default:
		h.ticketError(w, r, err)
	}
}

// withThousandsSeparator writes a number the way the texts of the app write it
// (10.000), so the refusal texts follow the limit of the rule instead of
// repeating the number.
func withThousandsSeparator(n int) string {
	digits := strconv.Itoa(n)
	var b strings.Builder
	for i, digit := range digits {
		if i > 0 && (len(digits)-i)%3 == 0 {
			b.WriteByte('.')
		}
		b.WriteRune(digit)
	}
	return b.String()
}
