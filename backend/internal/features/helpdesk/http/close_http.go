package helpdeskhttp

import (
	"errors"
	"net/http"
	"time"

	"github.com/gcaspp-labs/xet/backend/internal/core/auth"
	"github.com/gcaspp-labs/xet/backend/internal/features/helpdesk"
	"github.com/gcaspp-labs/xet/backend/internal/platform/httpx"
)

type formSubjectResponse struct {
	ID         int64              `json:"id"`
	Name       string             `json:"name"`
	ModuleID   int64              `json:"moduleId"`
	ModuleName string             `json:"moduleName"`
	Solutions  []solutionResponse `json:"solutions"`
}

type closingFormResponse struct {
	Modules          []httpx.Ref            `json:"modules"`
	Subjects         []formSubjectResponse  `json:"subjects"`
	Classifications  []httpx.Ref            `json:"classifications"`
	ContactModuleIDs []int64                `json:"contactModuleIds"`
	Organization     *httpx.OrganizationRef `json:"organization"`
	StartedAt        time.Time              `json:"startedAt"`
}

func (h *Handler) closingForm(w http.ResponseWriter, r *http.Request) {
	ticketID, ok := urlTicketID(w, r)
	if !ok {
		return
	}
	form, err := h.service.ClosingForm(r.Context(), auth.CurrentUser(r.Context()), ticketID)
	if err != nil {
		h.ticketError(w, r, err)
		return
	}
	httpx.WriteJSON(w, http.StatusOK, toClosingFormResponse(form))
}

func toClosingFormResponse(form helpdesk.ClosingForm) closingFormResponse {
	out := closingFormResponse{
		Modules:          make([]httpx.Ref, len(form.Modules)),
		Subjects:         make([]formSubjectResponse, 0, len(form.Subjects)),
		Classifications:  make([]httpx.Ref, len(form.Classifications)),
		ContactModuleIDs: append([]int64{}, form.ContactModuleIDs...),
		StartedAt:        form.StartedAt,
	}
	for i, m := range form.Modules {
		out.Modules[i] = httpx.Ref{ID: m.ID, Name: m.Name}
	}
	for i, c := range form.Classifications {
		out.Classifications[i] = httpx.Ref{ID: c.ID, Name: c.Name}
	}
	for _, s := range form.Subjects {
		if s.ModuleID != nil {
			out.Subjects = append(out.Subjects, formSubjectResponse{ID: s.ID, Name: s.Name, ModuleID: *s.ModuleID, ModuleName: s.ModuleName, Solutions: toSolutionResponses(s.Solutions)})
		}
	}
	if o := form.Organization; o != nil {
		out.Organization = &httpx.OrganizationRef{
			ID: o.Organization.ID, Name: o.Organization.Name,
			Municipality: httpx.Ref{ID: o.Organization.MunicipalityID, Name: o.MunicipalityName},
		}
	}
	return out
}

type closeRequest struct {
	Subject          string     `json:"subject" validate:"required"`
	Resolution       string     `json:"resolution" validate:"required"`
	ModuleIDs        []int64    `json:"moduleIds" validate:"required,min=1,max=100"`
	OrganizationID   int64      `json:"organizationId" validate:"required"`
	ClassificationID *int64     `json:"classificationId"`
	StartedAt        *time.Time `json:"startedAt"`
	EndedAt          *time.Time `json:"endedAt"`
	AddSubject       bool       `json:"addSubject"`
	SubjectModuleID  *int64     `json:"subjectModuleId"`
	SolutionModuleID *int64     `json:"solutionModuleId"`
	AddSolution      bool       `json:"addSolution"`
}

func (req closeRequest) closing() helpdesk.Closing {
	return helpdesk.Closing(req)
}

type closeResponse struct {
	ID        int64      `json:"id"`
	Status    string     `json:"status"`
	StartedAt time.Time  `json:"startedAt"`
	EndedAt   *time.Time `json:"endedAt"`
	ClosedAt  *time.Time `json:"closedAt"`
}

func (h *Handler) closeTicket(w http.ResponseWriter, r *http.Request) {
	ticketID, ok := urlTicketID(w, r)
	if !ok {
		return
	}
	var req closeRequest
	if !httpx.DecodeJSON(w, r, &req) {
		return
	}
	t, err := h.service.Close(r.Context(), auth.CurrentUser(r.Context()), ticketID, req.closing())
	switch {
	case err == nil:
		httpx.WriteJSON(w, http.StatusOK, closeResponse{ID: t.ID, Status: string(t.Status), StartedAt: t.StartedAt, EndedAt: t.EndedAt, ClosedAt: t.ClosedAt})
	case errors.Is(err, helpdesk.ErrNotAssignee):
		httpx.WriteError(w, http.StatusForbidden, "Apenas o responsável pelo chamado pode encerrá-lo.")
	case errors.Is(err, helpdesk.ErrNotInProgress):
		httpx.WriteError(w, http.StatusConflict, "Este chamado está na fila. Assuma o chamado antes de encerrar.")
	case errors.Is(err, helpdesk.ErrContactNotRegistered):
		httpx.WriteError(w, http.StatusUnprocessableEntity, "Cadastre o contato e vincule-o a um órgão antes de encerrar.")
	default:
		h.closingError(w, r, err)
	}
}

func (h *Handler) listTicketModules(w http.ResponseWriter, r *http.Request) {
	ticketID, ok := urlTicketID(w, r)
	if !ok {
		return
	}
	rows, err := h.service.Modules(r.Context(), auth.CurrentUser(r.Context()), ticketID)
	if err != nil {
		h.ticketError(w, r, err)
		return
	}
	out := make([]httpx.Ref, len(rows))
	for i, m := range rows {
		out[i] = httpx.Ref{ID: m.ID, Name: m.Name}
	}
	httpx.WriteJSON(w, http.StatusOK, out)
}
