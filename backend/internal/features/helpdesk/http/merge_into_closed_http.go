package helpdeskhttp

import (
	"errors"
	"fmt"
	"net/http"
	"time"

	"github.com/gcaspp-labs/xet/backend/internal/core/auth"
	"github.com/gcaspp-labs/xet/backend/internal/db"
	"github.com/gcaspp-labs/xet/backend/internal/features/helpdesk"
	"github.com/gcaspp-labs/xet/backend/internal/platform/httpx"
)

type mergeTargetLaunchResponse struct {
	Status       string     `json:"status"`
	LegacyNumber *string    `json:"legacyNumber"`
	LaunchedAt   *time.Time `json:"launchedAt"`
	ErrorReason  *string    `json:"errorReason"`
}

type mergeTargetResponse struct {
	ID            int64                     `json:"id"`
	Protocol      string                    `json:"protocol"`
	Kind          string                    `json:"kind"`
	SortAt        time.Time                 `json:"sortAt"`
	ClosedAt      *time.Time                `json:"closedAt"`
	PendingAt     *time.Time                `json:"pendingAt"`
	Reason        *string                   `json:"reason"`
	PendingByName *string                   `json:"pendingByName"`
	Subject       *string                   `json:"subject"`
	Resolution    *string                   `json:"resolution"`
	Modules       []string                  `json:"modules"`
	AssigneeName  *string                   `json:"assigneeName"`
	Launch        mergeTargetLaunchResponse `json:"launch"`
}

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
		target := mergeTargetResponse{
			ID: row.ID, Protocol: row.Protocol, Kind: row.Kind, SortAt: row.SortAt,
			ClosedAt: row.ClosedAt, Subject: row.Subject,
			Resolution: row.Resolution, Modules: row.ModuleNames, AssigneeName: row.AssigneeName,
			Launch: mergeTargetLaunch(row),
		}
		if row.Kind == "pending" {
			target.PendingAt = row.PendingAt
			target.Reason = row.PendingReason
			target.PendingByName = row.PendingByName
		}
		out[i] = target
	}
	httpx.WriteJSON(w, http.StatusOK, out)
}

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
	case db.LegacyLaunchStatusManual:
		return mergeTargetLaunchResponse{Status: "manual", LegacyNumber: row.LegacyNumber}
	case db.LegacyLaunchStatusFailed:
		return mergeTargetLaunchResponse{Status: "failed", ErrorReason: row.ErrorReason}
	default:
		return mergeTargetLaunchResponse{Status: "pending"}
	}
}

type mergeIntoClosedRequest struct {
	TargetTicketID int64   `json:"targetTicketId" validate:"required"`
	TargetKind     string  `json:"targetKind" validate:"omitempty,oneof=closed pending"`
	Via            string  `json:"via" validate:"required,oneof=queue assigned"`
	Resolution     *string `json:"resolution"`
}

type mergeIntoClosedResponse struct {
	ID                   int64           `json:"id"`
	Protocol             string          `json:"protocol"`
	Status               db.TicketStatus `json:"status"`
	MergedTicketID       int64           `json:"mergedTicketId"`
	MergedTicketProtocol string          `json:"mergedTicketProtocol"`
}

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
		r.Context(), auth.CurrentUser(r.Context()), ticketID, req.TargetTicketID, helpdesk.MergeVia(req.Via), req.Resolution, req.TargetKind,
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
			"A resolução pode ter no máximo %s caracteres.", withThousandsSeparator(helpdesk.MaxTextLength),
		))
	case errors.Is(err, helpdesk.ErrResolutionNotAllowed):
		httpx.WriteError(w, http.StatusUnprocessableEntity, "Este chamado pendente não tem resolução para editar.")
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
