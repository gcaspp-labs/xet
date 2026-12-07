package helpdeskhttp

import (
	"errors"
	"fmt"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/gcaspp-labs/xet/backend/internal/core/auth"
	"github.com/gcaspp-labs/xet/backend/internal/db"
	"github.com/gcaspp-labs/xet/backend/internal/features/helpdesk"
	"github.com/gcaspp-labs/xet/backend/internal/platform/httpx"
)

// mergeTargetLaunchResponse is the situation of the legacy launch of a merge
// destination, shown to whoever merges, attendants included (#682, spec #681).
type mergeTargetLaunchResponse struct {
	Status       string     `json:"status"`
	LegacyNumber *string    `json:"legacyNumber"`
	LaunchedAt   *time.Time `json:"launchedAt"`
	ErrorReason  *string    `json:"errorReason"`
}

// mergeTargetResponse is a closed attendance a new ticket may be merged into:
// enough to choose it without opening it.
type mergeTargetResponse struct {
	ID           int64                     `json:"id"`
	Protocol     string                    `json:"protocol"`
	ClosedAt     *time.Time                `json:"closedAt"`
	Subject      *string                   `json:"subject"`
	Resolution   *string                   `json:"resolution"`
	Modules      []string                  `json:"modules"`
	AssigneeName *string                   `json:"assigneeName"`
	Launch       mergeTargetLaunchResponse `json:"launch"`
}

// listMergeTargets lists the closed attendances the new ticket may be merged
// into (#682, spec #681): from the queue, whoever may cancel it; in progress,
// only the responsible.
func (h *Handler) listMergeTargets(w http.ResponseWriter, r *http.Request) {
	ticketID, ok := urlTicketID(w, r)
	if !ok {
		return
	}
	rows, err := h.service.MergeTargets(r.Context(), auth.CurrentUser(r.Context()), ticketID)
	if err != nil {
		h.mergeIntoClosedError(w, r, err)
		return
	}
	out := make([]mergeTargetResponse, len(rows))
	for i, row := range rows {
		out[i] = mergeTargetResponse{
			ID: row.ID, Protocol: row.Protocol, ClosedAt: row.ClosedAt, Subject: row.Subject,
			Resolution: row.Resolution, Modules: row.ModuleNames, AssigneeName: row.AssigneeName,
			Launch: mergeTargetLaunch(row),
		}
	}
	httpx.WriteJSON(w, http.StatusOK, out)
}

// mergeTargetLaunch turns the row into the situation the window shows: Lançado
// with number and date, A lançar, Erro with the reason, Enviando when the robot
// has it reserved now, or Sem lançamento.
func mergeTargetLaunch(row db.ListMergeTargetsRow) mergeTargetLaunchResponse {
	if !row.LaunchStatus.Valid {
		return mergeTargetLaunchResponse{Status: "none"}
	}
	if row.Sending {
		return mergeTargetLaunchResponse{Status: "sending"}
	}
	switch row.LaunchStatus.LegacyLaunchStatus {
	case db.LegacyLaunchStatusLaunched:
		return mergeTargetLaunchResponse{Status: "launched", LegacyNumber: row.LegacyNumber, LaunchedAt: row.LaunchedAt}
	case db.LegacyLaunchStatusFailed:
		return mergeTargetLaunchResponse{Status: "failed", ErrorReason: row.ErrorReason}
	default:
		return mergeTargetLaunchResponse{Status: "pending"}
	}
}

type mergeIntoClosedRequest struct {
	TargetTicketID int64  `json:"targetTicketId" validate:"required"`
	Via            string `json:"via" validate:"required,oneof=queue assigned"`
	// Resolution is the new text of the destination, or absent for a merge
	// without editing (#685, spec #681).
	Resolution *string `json:"resolution"`
}

// mergeIntoClosedResponse answers with the closed attendance that received the
// new ticket, which the screen opens in /atendimentos/<id>, and the merged one.
type mergeIntoClosedResponse struct {
	ID                   int64           `json:"id"`
	Protocol             string          `json:"protocol"`
	Status               db.TicketStatus `json:"status"`
	MergedTicketID       int64           `json:"mergedTicketId"`
	MergedTicketProtocol string          `json:"mergedTicketProtocol"`
}

// mergeIntoClosed merges the new ticket into an already closed attendance of
// the same contact and sector (#682, spec #681).
func (h *Handler) mergeIntoClosed(w http.ResponseWriter, r *http.Request) {
	ticketID, ok := urlTicketID(w, r)
	if !ok {
		return
	}
	var req mergeIntoClosedRequest
	if !httpx.DecodeJSON(w, r, &req) {
		return
	}
	target, merged, err := h.service.MergeNewIntoClosed(
		r.Context(), auth.CurrentUser(r.Context()), ticketID, req.TargetTicketID, helpdesk.MergeVia(req.Via), req.Resolution,
	)
	if err != nil {
		h.mergeIntoClosedError(w, r, err)
		return
	}
	httpx.WriteJSON(w, http.StatusOK, mergeIntoClosedResponse{
		ID: target.ID, Protocol: target.Protocol, Status: target.Status,
		MergedTicketID: merged.ID, MergedTicketProtocol: merged.Protocol,
	})
}

// mergeIntoClosedError answers the errors of the two routes that merge a new
// ticket into a closed attendance, so both answer the same status and message
// for the same error (#689). The refusal for not being the assignee has its own
// text here — it is about merging, not answering — so it does not go through
// ticketError.
func (h *Handler) mergeIntoClosedError(w http.ResponseWriter, r *http.Request, err error) {
	switch {
	case errors.Is(err, helpdesk.ErrNotFound):
		httpx.WriteError(w, http.StatusNotFound, "Chamado não encontrado.")
	case errors.Is(err, helpdesk.ErrForbidden):
		httpx.WriteError(w, http.StatusForbidden, msgSectorForbidden)
	case errors.Is(err, helpdesk.ErrNotAssignee):
		httpx.WriteError(w, http.StatusForbidden, "Apenas o responsável pelo chamado pode mesclá-lo.")
	case errors.Is(err, helpdesk.ErrMergeNotQueued):
		httpx.WriteError(w, http.StatusConflict, "Este chamado não está mais na fila. Atualize a lista e tente novamente.")
	case errors.Is(err, helpdesk.ErrMergeNotInProgress):
		httpx.WriteError(w, http.StatusConflict, "Este chamado está na fila. Assuma o chamado antes de mesclar.")
	case errors.Is(err, helpdesk.ErrMergeTargetNotEligible):
		httpx.WriteError(w, http.StatusConflict, "Este atendimento não pode mais receber a mesclagem. Atualize a lista e escolha outro.")
	case errors.Is(err, helpdesk.ErrLegacyLaunchInProgress):
		httpx.WriteError(w, http.StatusConflict, "Este atendimento está sendo enviado ao sistema legado agora. Tente mesclar de novo em alguns minutos.")
	case errors.Is(err, helpdesk.ErrMergeViaInvalid):
		httpx.WriteError(w, http.StatusBadRequest, "Escolha de onde vem a mesclagem.")
	case errors.Is(err, helpdesk.ErrResolutionRequired):
		httpx.WriteError(w, http.StatusUnprocessableEntity, "Preencha a resolução.")
	case errors.Is(err, helpdesk.ErrResolutionTooLong):
		httpx.WriteError(w, http.StatusUnprocessableEntity, fmt.Sprintf(
			"A resolução pode ter no máximo %s caracteres.", withThousandsSeparator(helpdesk.MaxResolutionLength),
		))
	case errors.Is(err, helpdesk.ErrClosed):
		httpx.WriteError(w, http.StatusConflict, "Este chamado já foi encerrado.")
	case errors.Is(err, helpdesk.ErrPending):
		httpx.WriteError(w, http.StatusConflict, "Este chamado está pendente. Retome o chamado para continuar.")
	case errors.Is(err, helpdesk.ErrMergeStatusUnsupported):
		httpx.WriteError(w, http.StatusConflict, "Este chamado está numa situação que não permite mesclar.")
	default:
		httpx.InternalError(h.logger, w, r, err)
	}
}

// withThousandsSeparator writes a number the way the texts of the app write it
// (10.000), so the refusal text follows the limit of the rule instead of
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
