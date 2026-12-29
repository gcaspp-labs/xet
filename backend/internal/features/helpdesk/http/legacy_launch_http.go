package helpdeskhttp

import (
	"errors"
	"net/http"
	"strconv"
	"time"

	"github.com/gcaspp-labs/xet/backend/internal/core/auth"
	"github.com/gcaspp-labs/xet/backend/internal/features/helpdesk"
	"github.com/gcaspp-labs/xet/backend/internal/platform/httpx"
)

const (
	msgLegacyLaunchSinceRequired = "Informe a data inicial."
	msgLegacyLaunchSinceInvalid  = "Data inicial inválida."
	msgLegacyLaunchPaused        = "O lançamento está pausado por falhas seguidas. Retome em Configurações › Sistema legado."
	msgLegacyLaunchNotRetryable  = "O lançamento não está com erro ou já está sendo tentado."
	msgLegacyLaunchNotFound      = "Lançamento não encontrado."
	msgLegacyLaunchNotLaunchable = "Este chamado não pode ser lançado no sistema legado."
	msgLegacyLaunchLaunched      = "Este chamado já foi lançado no sistema legado."
	msgLegacyLaunchNeedsRetry    = "O lançamento está com erro. Use Tentar de novo."
	msgLegacyLaunchWillRetry     = "O lançamento está com erro e será tentado de novo automaticamente. Se preferir, use Tentar de novo."
	msgLegacyLaunchInProgress    = "Este chamado está sendo lançado no sistema legado agora. Tente de novo em alguns minutos."
	msgLegacyLaunchManualRefused = "Só um atendimento Não enviado ou com Erro pode ser marcado como Lançado manualmente."
	msgLegacyLaunchNumberTaken   = "Este número do 4R já está em outro atendimento."
	msgLegacyLaunchNotManual     = "Este atendimento não está marcado como Lançado manualmente."
	msgLegacyLaunchManualSet     = "Este atendimento está marcado como Lançado manualmente. Desfaça a marcação para enviá-lo."
	msgLegacyLaunchFilterInvalid = "Filtro de usuário inválido."
	msgLegacyLaunchOutOfScope    = "Você não tem acesso a este usuário."
)

// legacyLaunchFilterUserID reads the optional filter by the user who closed the
// ticket, the one the screen offers to the supervisor and the administrator.
func legacyLaunchFilterUserID(w http.ResponseWriter, raw string) (*int64, bool) {
	if raw == "" {
		return nil, true
	}
	id, err := strconv.ParseInt(raw, 10, 64)
	if err != nil || id <= 0 {
		httpx.WriteError(w, http.StatusBadRequest, msgLegacyLaunchFilterInvalid)
		return nil, false
	}
	return &id, true
}

func (h *Handler) writeLegacyLaunchError(w http.ResponseWriter, r *http.Request, err error) {
	if errors.Is(err, helpdesk.ErrForbidden) {
		httpx.WriteError(w, http.StatusForbidden, msgLegacyLaunchOutOfScope)
		return
	}
	httpx.InternalError(h.logger, w, r, err)
}

// legacyLaunchMarkedBy builds the reference to who marked the launch, used by
// the listing and the detail screens.
func legacyLaunchMarkedBy(id *int64, name *string) *httpx.Ref {
	if id == nil || name == nil {
		return nil
	}
	return &httpx.Ref{ID: *id, Name: *name}
}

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
	Count int64  `json:"count"`
}

type legacyLaunchBatchResponse struct {
	Since   string `json:"since"`
	Created int64  `json:"created"`
}

func (h *Handler) legacyLaunchBatchPreview(w http.ResponseWriter, r *http.Request) {
	since, ok := legacyLaunchSince(w, r.URL.Query().Get("since"))
	if !ok {
		return
	}
	userID, ok := legacyLaunchFilterUserID(w, r.URL.Query().Get("userId"))
	if !ok {
		return
	}
	count, err := h.service.CountLegacyLaunchBatch(r.Context(), auth.CurrentUser(r.Context()), since, userID)
	if err != nil {
		h.writeLegacyLaunchError(w, r, err)
		return
	}
	httpx.WriteJSON(w, http.StatusOK, legacyLaunchBatchPreviewResponse{Since: since.Format(time.DateOnly), Count: count})
}

func (h *Handler) enqueueLegacyLaunchBatch(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Since  string `json:"since"`
		UserID *int64 `json:"userId"`
	}
	if !httpx.DecodeJSON(w, r, &body) {
		return
	}
	since, ok := legacyLaunchSince(w, body.Since)
	if !ok {
		return
	}
	if body.UserID != nil && *body.UserID <= 0 {
		httpx.WriteError(w, http.StatusBadRequest, msgLegacyLaunchFilterInvalid)
		return
	}
	created, err := h.service.EnqueueLegacyLaunchBatch(r.Context(), auth.CurrentUser(r.Context()), since, body.UserID)
	if err != nil {
		h.writeLegacyLaunchError(w, r, err)
		return
	}
	httpx.WriteJSON(w, http.StatusOK, legacyLaunchBatchResponse{Since: since.Format(time.DateOnly), Created: created})
}

type legacyLaunchErrorResponse struct {
	TicketID     int64  `json:"ticketId"`
	Protocol     string `json:"protocol"`
	Contact      string `json:"contact"`
	Organization string `json:"organization"`
	ClosedBy     string `json:"closedBy"`
	Reason       string `json:"reason"`
	Kind         string `json:"kind"`
	Attempts     int32  `json:"attempts"`
	MaxAttempts  int32  `json:"maxAttempts"`
}

type legacyLaunchPauseResponse struct {
	Reason   string     `json:"reason"`
	At       time.Time  `json:"at"`
	ResumeAt *time.Time `json:"resumeAt"`
}

type legacyLaunchStatusResponse struct {
	Launched            int64                       `json:"launched"`
	Failed              int64                       `json:"failed"`
	Pending             int64                       `json:"pending"`
	WaitingRetry        int64                       `json:"waitingRetry"`
	WaitingRetryAttempt int32                       `json:"waitingRetryAttempt"`
	Errors              []legacyLaunchErrorResponse `json:"errors"`
	Paused              *legacyLaunchPauseResponse  `json:"paused"`
}

type legacyLaunchFilterUserResponse struct {
	ID     int64  `json:"id"`
	Name   string `json:"name"`
	Active bool   `json:"active"`
}

func (h *Handler) legacyLaunchFilterUsers(w http.ResponseWriter, r *http.Request) {
	users, err := h.service.LegacyLaunchFilterUsers(r.Context(), auth.CurrentUser(r.Context()))
	if err != nil {
		h.writeLegacyLaunchError(w, r, err)
		return
	}
	out := make([]legacyLaunchFilterUserResponse, len(users))
	for i, u := range users {
		out[i] = legacyLaunchFilterUserResponse{ID: u.ID, Name: u.Name, Active: u.Active}
	}
	httpx.WriteJSON(w, http.StatusOK, out)
}

func (h *Handler) legacyLaunchStatus(w http.ResponseWriter, r *http.Request) {
	userID, ok := legacyLaunchFilterUserID(w, r.URL.Query().Get("userId"))
	if !ok {
		return
	}
	overview, err := h.service.LegacyLaunchOverview(r.Context(), auth.CurrentUser(r.Context()), userID)
	if err != nil {
		h.writeLegacyLaunchError(w, r, err)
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
			ClosedBy:     item.ClosedBy,
			Reason:       item.Reason,
			Kind:         item.Kind,
			Attempts:     item.Attempts,
			MaxAttempts:  item.MaxAttempts,
		})
	}
	if overview.Paused != nil {
		out.Paused = &legacyLaunchPauseResponse{
			Reason:   overview.Paused.Reason,
			At:       overview.Paused.At,
			ResumeAt: overview.Paused.ResumeAt,
		}
	}
	httpx.WriteJSON(w, http.StatusOK, out)
}

func (h *Handler) enqueueLegacyLaunch(w http.ResponseWriter, r *http.Request) {
	ticketID, ok := urlTicketID(w, r)
	if !ok {
		return
	}
	switch err := h.service.EnqueueLegacyLaunchTicket(r.Context(), auth.CurrentUser(r.Context()), ticketID); {
	case err == nil:
		w.WriteHeader(http.StatusNoContent)
	case errors.Is(err, helpdesk.ErrNotFound):
		httpx.WriteError(w, http.StatusNotFound, "Chamado não encontrado.")
	case errors.Is(err, helpdesk.ErrForbidden):
		httpx.WriteError(w, http.StatusForbidden, msgSectorForbidden)
	case errors.Is(err, helpdesk.ErrLegacyLaunchNotLaunchable):
		httpx.WriteError(w, http.StatusConflict, msgLegacyLaunchNotLaunchable)
	case errors.Is(err, helpdesk.ErrLegacyLaunchAlreadyLaunched):
		httpx.WriteError(w, http.StatusConflict, msgLegacyLaunchLaunched)
	case errors.Is(err, helpdesk.ErrLegacyLaunchNeedsRetry):
		httpx.WriteError(w, http.StatusConflict, msgLegacyLaunchNeedsRetry)
	case errors.Is(err, helpdesk.ErrLegacyLaunchWillRetry):
		httpx.WriteError(w, http.StatusConflict, msgLegacyLaunchWillRetry)
	case errors.Is(err, helpdesk.ErrLegacyLaunchInProgress):
		httpx.WriteError(w, http.StatusConflict, msgLegacyLaunchInProgress)
	case errors.Is(err, helpdesk.ErrLegacyLaunchManualSet):
		httpx.WriteError(w, http.StatusConflict, msgLegacyLaunchManualSet)
	default:
		httpx.InternalError(h.logger, w, r, err)
	}
}

func (h *Handler) markLegacyLaunchManual(w http.ResponseWriter, r *http.Request) {
	ticketID, ok := urlTicketID(w, r)
	if !ok {
		return
	}
	var body struct {
		LegacyNumber *string `json:"legacyNumber"`
	}
	if r.ContentLength != 0 && !httpx.DecodeJSON(w, r, &body) {
		return
	}
	switch err := h.service.MarkLegacyLaunchManual(r.Context(), auth.CurrentUser(r.Context()), ticketID, body.LegacyNumber); {
	case err == nil:
		w.WriteHeader(http.StatusNoContent)
	case errors.Is(err, helpdesk.ErrNotFound):
		httpx.WriteError(w, http.StatusNotFound, "Chamado não encontrado.")
	case errors.Is(err, helpdesk.ErrForbidden):
		httpx.WriteError(w, http.StatusForbidden, msgSectorForbidden)
	case errors.Is(err, helpdesk.ErrLegacyLaunchNotLaunchable):
		httpx.WriteError(w, http.StatusConflict, msgLegacyLaunchNotLaunchable)
	case errors.Is(err, helpdesk.ErrLegacyLaunchInProgress):
		httpx.WriteError(w, http.StatusConflict, msgLegacyLaunchInProgress)
	case errors.Is(err, helpdesk.ErrLegacyLaunchManualRefused):
		httpx.WriteError(w, http.StatusConflict, msgLegacyLaunchManualRefused)
	case errors.Is(err, helpdesk.ErrLegacyLaunchManualSet):
		httpx.WriteError(w, http.StatusConflict, msgLegacyLaunchManualSet)
	case errors.Is(err, helpdesk.ErrLegacyLaunchNumberTaken):
		httpx.WriteError(w, http.StatusConflict, msgLegacyLaunchNumberTaken)
	default:
		httpx.InternalError(h.logger, w, r, err)
	}
}

func (h *Handler) unmarkLegacyLaunchManual(w http.ResponseWriter, r *http.Request) {
	ticketID, ok := urlTicketID(w, r)
	if !ok {
		return
	}
	switch err := h.service.UnmarkLegacyLaunchManual(r.Context(), auth.CurrentUser(r.Context()), ticketID); {
	case err == nil:
		w.WriteHeader(http.StatusNoContent)
	case errors.Is(err, helpdesk.ErrNotFound):
		httpx.WriteError(w, http.StatusNotFound, "Chamado não encontrado.")
	case errors.Is(err, helpdesk.ErrForbidden):
		httpx.WriteError(w, http.StatusForbidden, msgSectorForbidden)
	case errors.Is(err, helpdesk.ErrLegacyLaunchNotManual):
		httpx.WriteError(w, http.StatusConflict, msgLegacyLaunchNotManual)
	default:
		httpx.InternalError(h.logger, w, r, err)
	}
}

type legacyLaunchFailedCountResponse struct {
	Failed int64 `json:"failed"`
}

func (h *Handler) failedLegacyLaunchCount(w http.ResponseWriter, r *http.Request) {
	failed, err := h.service.CountFailedLegacyLaunchesForCloser(r.Context(), auth.CurrentUser(r.Context()))
	if err != nil {
		httpx.InternalError(h.logger, w, r, err)
		return
	}
	httpx.WriteJSON(w, http.StatusOK, legacyLaunchFailedCountResponse{Failed: failed})
}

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
		httpx.WriteError(w, http.StatusForbidden, msgSectorForbidden)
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

type legacyLaunchSettingsResponse struct {
	AutomaticEnabled    bool       `json:"automaticEnabled"`
	Paused              bool       `json:"paused"`
	PausedReason        *string    `json:"pausedReason"`
	PausedResumeAt      *time.Time `json:"pausedResumeAt"`
	ConsecutiveFailures int32      `json:"consecutiveFailures"`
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
		out.PausedResumeAt = settings.PausedResumeAt
	}
	return out
}

func (h *Handler) getLegacyLaunchSettings(w http.ResponseWriter, r *http.Request) {
	settings, err := h.service.LegacyLaunchSettings(r.Context())
	if err != nil {
		httpx.InternalError(h.logger, w, r, err)
		return
	}
	httpx.WriteJSON(w, http.StatusOK, legacyLaunchSettingsResponseOf(settings))
}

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
