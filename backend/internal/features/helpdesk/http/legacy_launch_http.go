package helpdeskhttp

import (
	"errors"
	"net/http"
	"time"

	"github.com/gcaspp-labs/xet/backend/internal/core/auth"
	"github.com/gcaspp-labs/xet/backend/internal/features/helpdesk"
	"github.com/gcaspp-labs/xet/backend/internal/platform/httpx"
)

// The messages of the legacy launch screen, in the vocabulary of the screen:
// Lançado, Erro, A lançar.
const (
	msgLegacyLaunchSinceRequired = "Informe a data inicial."
	msgLegacyLaunchSinceInvalid  = "Data inicial inválida."
	msgLegacyLaunchPaused        = "O lançamento está pausado por falhas seguidas. Retome em Configurações › Sistema legado."
	msgLegacyLaunchNotRetryable  = "O lançamento não está com erro ou já está sendo tentado."
	msgLegacyLaunchNotFound      = "Lançamento não encontrado."
)

// legacyLaunchSince reads the since of the batch: the start of the chosen day,
// on the office clock.
func legacyLaunchSince(w http.ResponseWriter, raw string) (time.Time, bool) {
	if raw == "" {
		httpx.WriteError(w, http.StatusBadRequest, msgLegacyLaunchSinceRequired)
		return time.Time{}, false
	}
	since, err := helpdesk.ParseDashboardDay(raw)
	if err != nil {
		httpx.WriteError(w, http.StatusBadRequest, msgLegacyLaunchSinceInvalid)
		return time.Time{}, false
	}
	return since, true
}

type legacyLaunchBatchPreviewResponse struct {
	Since string `json:"since"`
	// Count is how many tickets the batch from the chosen day would enqueue.
	Count int64 `json:"count"`
}

type legacyLaunchBatchResponse struct {
	Since string `json:"since"`
	// Created is how many launches the confirmed batch created.
	Created int64 `json:"created"`
}

// legacyLaunchBatchPreview answers how many tickets the batch from the chosen
// day would enqueue, for the administrator to confirm.
func (h *Handler) legacyLaunchBatchPreview(w http.ResponseWriter, r *http.Request) {
	since, ok := legacyLaunchSince(w, r.URL.Query().Get("since"))
	if !ok {
		return
	}
	count, err := h.service.CountLegacyLaunchBatch(r.Context(), since)
	if err != nil {
		httpx.InternalError(h.logger, w, r, err)
		return
	}
	httpx.WriteJSON(w, http.StatusOK, legacyLaunchBatchPreviewResponse{Since: since.Format(time.DateOnly), Count: count})
}

// enqueueLegacyLaunchBatch creates the pending launches from the chosen day and
// wakes the robot after the commit.
func (h *Handler) enqueueLegacyLaunchBatch(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Since string `json:"since"`
	}
	if !httpx.DecodeJSON(w, r, &body) {
		return
	}
	since, ok := legacyLaunchSince(w, body.Since)
	if !ok {
		return
	}
	created, err := h.service.EnqueueLegacyLaunchBatch(r.Context(), since)
	if err != nil {
		httpx.InternalError(h.logger, w, r, err)
		return
	}
	httpx.WriteJSON(w, http.StatusOK, legacyLaunchBatchResponse{Since: since.Format(time.DateOnly), Created: created})
}

type legacyLaunchErrorResponse struct {
	TicketID     int64  `json:"ticketId"`
	Protocol     string `json:"protocol"`
	Contact      string `json:"contact"`
	Organization string `json:"organization"`
	Reason       string `json:"reason"`
	// Kind is the error type. mapping_missing means the de-para is missing and
	// the launch never reached the robot ("—" in the attempts column);
	// unavailable and unknown_result still come back on their own.
	Kind        string `json:"kind"`
	Attempts    int32  `json:"attempts"`
	MaxAttempts int32  `json:"maxAttempts"`
}

type legacyLaunchPauseResponse struct {
	Reason string    `json:"reason"`
	At     time.Time `json:"at"`
}

type legacyLaunchStatusResponse struct {
	Launched     int64 `json:"launched"`
	Failed       int64 `json:"failed"`
	Pending      int64 `json:"pending"`
	WaitingRetry int64 `json:"waitingRetry"`
	// WaitingRetryAttempt is the attempt number shown in the "Xª de 5" legend:
	// the farthest along among the launches still waiting for an automatic
	// retry. Launches that already spent the last attempt do not count.
	WaitingRetryAttempt int32                       `json:"waitingRetryAttempt"`
	Errors              []legacyLaunchErrorResponse `json:"errors"`
	Paused              *legacyLaunchPauseResponse  `json:"paused"`
}

// legacyLaunchStatus returns the progress of the launches and the errors with
// the reason and the protocol, for the administrator to follow the batch.
func (h *Handler) legacyLaunchStatus(w http.ResponseWriter, r *http.Request) {
	overview, err := h.service.LegacyLaunchOverview(r.Context())
	if err != nil {
		httpx.InternalError(h.logger, w, r, err)
		return
	}
	out := legacyLaunchStatusResponse{
		Launched:            overview.Launched,
		Failed:              overview.Failed,
		Pending:             overview.Pending,
		WaitingRetry:        overview.WaitingRetry,
		WaitingRetryAttempt: overview.WaitingRetryAttempt,
		Errors:              make([]legacyLaunchErrorResponse, 0, len(overview.Errors)),
	}
	for _, item := range overview.Errors {
		out.Errors = append(out.Errors, legacyLaunchErrorResponse{
			TicketID:     item.TicketID,
			Protocol:     item.Protocol,
			Contact:      item.Contact,
			Organization: item.Organization,
			Reason:       item.Reason,
			Kind:         item.Kind,
			Attempts:     item.Attempts,
			MaxAttempts:  item.MaxAttempts,
		})
	}
	if overview.Paused != nil {
		out.Paused = &legacyLaunchPauseResponse{Reason: overview.Paused.Reason, At: overview.Paused.At}
	}
	httpx.WriteJSON(w, http.StatusOK, out)
}

// retryLegacyLaunch is the Tentar de novo of one launch with an error, refused
// while the queue is paused. The supervisor of the ticket's sector and the
// administrator may try again; the rest of the user gets 403 (#421).
func (h *Handler) retryLegacyLaunch(w http.ResponseWriter, r *http.Request) {
	ticketID, ok := urlTicketID(w, r)
	if !ok {
		return
	}
	switch err := h.service.RetryLegacyLaunch(r.Context(), auth.CurrentUser(r.Context()), ticketID); {
	case err == nil:
		w.WriteHeader(http.StatusNoContent)
	case errors.Is(err, helpdesk.ErrNotFound):
		httpx.WriteError(w, http.StatusNotFound, msgLegacyLaunchNotFound)
	case errors.Is(err, helpdesk.ErrForbidden):
		httpx.WriteError(w, http.StatusForbidden, "Você não tem acesso a este setor.")
	case errors.Is(err, helpdesk.ErrLegacyLaunchNotFound):
		httpx.WriteError(w, http.StatusNotFound, msgLegacyLaunchNotFound)
	case errors.Is(err, helpdesk.ErrLegacyLaunchPaused):
		httpx.WriteError(w, http.StatusConflict, msgLegacyLaunchPaused)
	case errors.Is(err, helpdesk.ErrLegacyLaunchNotRetryable):
		httpx.WriteError(w, http.StatusConflict, msgLegacyLaunchNotRetryable)
	default:
		httpx.InternalError(h.logger, w, r, err)
	}
}

// legacyLaunchSettingsResponse is the state of the automatic launch: the key,
// the pause and why it happened. The key and the pause are separate.
type legacyLaunchSettingsResponse struct {
	AutomaticEnabled    bool    `json:"automaticEnabled"`
	Paused              bool    `json:"paused"`
	PausedReason        *string `json:"pausedReason"`
	ConsecutiveFailures int32   `json:"consecutiveFailures"`
}

func legacyLaunchSettingsResponseOf(settings helpdesk.LegacyLaunchSettings) legacyLaunchSettingsResponse {
	out := legacyLaunchSettingsResponse{
		AutomaticEnabled:    settings.AutomaticEnabled,
		Paused:              settings.Paused,
		ConsecutiveFailures: settings.ConsecutiveFailures,
	}
	if settings.Paused {
		reason := settings.PausedReason
		out.PausedReason = &reason
	}
	return out
}

// getLegacyLaunchSettings shows the key of the automatic launch and the
// current pause, for the top of the screen.
func (h *Handler) getLegacyLaunchSettings(w http.ResponseWriter, r *http.Request) {
	settings, err := h.service.LegacyLaunchSettings(r.Context())
	if err != nil {
		httpx.InternalError(h.logger, w, r, err)
		return
	}
	httpx.WriteJSON(w, http.StatusOK, legacyLaunchSettingsResponseOf(settings))
}

// updateLegacyLaunchSettings turns the automatic launch on or off and, with
// resume, clears the pause and the followed failures. The key is saved without
// a deploy, and changing it never resumes the queue.
func (h *Handler) updateLegacyLaunchSettings(w http.ResponseWriter, r *http.Request) {
	var body struct {
		AutomaticEnabled *bool `json:"automaticEnabled"`
		Resume           bool  `json:"resume"`
	}
	if !httpx.DecodeJSON(w, r, &body) {
		return
	}
	settings, err := h.service.UpdateLegacyLaunchSettings(r.Context(), helpdesk.LegacyLaunchSettingsUpdate{
		AutomaticEnabled: body.AutomaticEnabled,
		Resume:           body.Resume,
	})
	if err != nil {
		httpx.InternalError(h.logger, w, r, err)
		return
	}
	httpx.WriteJSON(w, http.StatusOK, legacyLaunchSettingsResponseOf(settings))
}
