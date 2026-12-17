package helpdeskhttp

import (
	"errors"
	"net/http"
	"slices"
	"strconv"
	"strings"

	"github.com/gcaspp-labs/xet/backend/internal/core/auth"
	"github.com/gcaspp-labs/xet/backend/internal/features/helpdesk"
	"github.com/gcaspp-labs/xet/backend/internal/platform/httpx"
	"github.com/gcaspp-labs/xet/backend/internal/platform/paging"
)

type classificationResponse struct {
	ID                   int64   `json:"id"`
	SectorID             int64   `json:"sectorId"`
	SectorName           string  `json:"sectorName"`
	Name                 string  `json:"name"`
	LegacyClassification *string `json:"legacyClassification"`
	Active               bool    `json:"active"`
}

type activeClassificationResponse struct {
	ID       int64  `json:"id"`
	SectorID int64  `json:"sectorId"`
	Name     string `json:"name"`
}

func toClassificationResponse(c helpdesk.Classification) classificationResponse {
	return classificationResponse{
		ID: c.ID, SectorID: c.SectorID, SectorName: c.SectorName, Name: c.Name,
		LegacyClassification: c.LegacyClassification, Active: c.Active,
	}
}

type createClassificationRequest struct {
	SectorID             int64  `json:"sectorId"`
	Name                 string `json:"name" validate:"required"`
	LegacyClassification string `json:"legacyClassification"`
}

type updateClassificationRequest struct {
	Name                 string `json:"name" validate:"required"`
	LegacyClassification string `json:"legacyClassification"`
}

type activeClassificationRequest struct {
	Active *bool `json:"active" validate:"required"`
}

func classificationSectorValues(values []string) ([]int64, bool) {
	var out []int64
	for _, value := range values {
		for _, part := range strings.Split(value, ",") {
			switch part = strings.TrimSpace(part); part {
			case "", "all":
				continue
			}
			sectorID, err := strconv.ParseInt(part, 10, 64)
			if err != nil || sectorID <= 0 {
				return nil, false
			}
			if !slices.Contains(out, sectorID) {
				out = append(out, sectorID)
			}
		}
	}
	return out, true
}

func classificationStatuses(values []string) ([]bool, bool) {
	var out []bool
	active, inactive := false, false
	for _, value := range values {
		for _, part := range strings.Split(value, ",") {
			switch part = strings.TrimSpace(part); part {
			case "":
				continue
			case "active":
				active = true
			case "inactive":
				inactive = true
			default:
				return nil, false
			}
		}
	}
	if active {
		out = append(out, true)
	}
	if inactive {
		out = append(out, false)
	}
	return out, true
}

func classificationScope(actor auth.User, requested []int64) ([]int64, error) {
	scope, ok := actor.SectorScope()
	if !ok {
		return nil, helpdesk.ErrClassificationForbidden
	}
	if scope == nil {
		return requested, nil
	}
	own := *scope
	for _, sectorID := range requested {
		if sectorID != own {
			return nil, helpdesk.ErrClassificationForbidden
		}
	}
	return []int64{own}, nil
}

func classificationCreateSector(actor auth.User, requested int64) (int64, bool) {
	if requested != 0 {
		return requested, true
	}
	scope, ok := actor.SectorScope()
	if !ok || scope == nil {
		return 0, false
	}
	return *scope, true
}

func (h *Handler) listClassifications(w http.ResponseWriter, r *http.Request) {
	query := r.URL.Query()
	requested, ok := classificationSectorValues(query["sectorId"])
	if !ok {
		httpx.WriteError(w, http.StatusBadRequest, "Filtro inválido.")
		return
	}
	sectorIDs, err := classificationScope(auth.CurrentUser(r.Context()), requested)
	if err != nil {
		h.classificationError(w, r, err)
		return
	}
	active, ok := classificationStatuses(query["status"])
	if !ok {
		httpx.WriteError(w, http.StatusBadRequest, "Filtro inválido.")
		return
	}
	page, ok := paging.Parse(r, helpdesk.ClassificationSortColumns, paging.PageSizes,
		helpdesk.ClassificationDefaultPageSize, helpdesk.SortClassificationName, false)
	if !ok {
		httpx.WriteError(w, http.StatusBadRequest, "Filtro inválido.")
		return
	}
	filter := helpdesk.ClassificationFilter{
		Query: query.Get("q"), Name: query.Get("name"), Legacy: query.Get("legacyClassification"),
		SectorIDs: sectorIDs, Active: active,
	}
	classifications, total, page, err := h.service.SearchClassifications(r.Context(), filter, page)
	if err != nil {
		httpx.InternalError(h.logger, w, r, err)
		return
	}
	out := make([]classificationResponse, len(classifications))
	for i, c := range classifications {
		out[i] = toClassificationResponse(c)
	}
	httpx.WriteJSON(w, http.StatusOK, paging.NewPage(out, total, page))
}

func (h *Handler) listActiveClassifications(w http.ResponseWriter, r *http.Request) {
	sectorID, ok := httpx.URLID(w, r, "sectorID", "Setor não encontrado.")
	if !ok {
		return
	}
	classifications, err := h.service.ActiveClassifications(r.Context(), sectorID)
	if err != nil {
		httpx.InternalError(h.logger, w, r, err)
		return
	}
	out := make([]activeClassificationResponse, len(classifications))
	for i, c := range classifications {
		out[i] = activeClassificationResponse{ID: c.ID, SectorID: c.SectorID, Name: c.Name}
	}
	httpx.WriteJSON(w, http.StatusOK, out)
}

func (h *Handler) createClassification(w http.ResponseWriter, r *http.Request) {
	actor := auth.CurrentUser(r.Context())
	var req createClassificationRequest
	if !httpx.DecodeJSON(w, r, &req) {
		return
	}
	sectorID, ok := classificationCreateSector(actor, req.SectorID)
	if !ok {
		httpx.WriteError(w, http.StatusUnprocessableEntity, "Informe o setor da classificação.")
		return
	}
	if !actor.CanAccessSector(sectorID) {
		h.classificationError(w, r, helpdesk.ErrClassificationForbidden)
		return
	}
	c, err := h.service.CreateClassification(r.Context(), actor.ID, sectorID, req.Name, req.LegacyClassification)
	if err != nil {
		h.classificationError(w, r, err)
		return
	}
	httpx.WriteJSON(w, http.StatusCreated, toClassificationResponse(c))
}

func (h *Handler) updateClassification(w http.ResponseWriter, r *http.Request) {
	id, ok := httpx.URLID(w, r, "classificationID", "Classificação não encontrada.")
	if !ok {
		return
	}
	actor := auth.CurrentUser(r.Context())
	var req updateClassificationRequest
	if !httpx.DecodeJSON(w, r, &req) {
		return
	}
	current, err := h.service.GetClassification(r.Context(), id)
	if err != nil {
		h.classificationError(w, r, err)
		return
	}
	if !actor.CanAccessSector(current.SectorID) {
		h.classificationError(w, r, helpdesk.ErrClassificationForbidden)
		return
	}
	c, err := h.service.UpdateClassification(r.Context(), actor.ID, id, req.Name, req.LegacyClassification)
	if err != nil {
		h.classificationError(w, r, err)
		return
	}
	httpx.WriteJSON(w, http.StatusOK, toClassificationResponse(c))
}

func (h *Handler) setClassificationActive(w http.ResponseWriter, r *http.Request) {
	id, ok := httpx.URLID(w, r, "classificationID", "Classificação não encontrada.")
	if !ok {
		return
	}
	actor := auth.CurrentUser(r.Context())
	var req activeClassificationRequest
	if !httpx.DecodeJSON(w, r, &req) {
		return
	}
	current, err := h.service.GetClassification(r.Context(), id)
	if err != nil {
		h.classificationError(w, r, err)
		return
	}
	if !actor.CanAccessSector(current.SectorID) {
		h.classificationError(w, r, helpdesk.ErrClassificationForbidden)
		return
	}
	c, err := h.service.SetClassificationActive(r.Context(), actor.ID, id, *req.Active)
	if err != nil {
		h.classificationError(w, r, err)
		return
	}
	httpx.WriteJSON(w, http.StatusOK, toClassificationResponse(c))
}

func (h *Handler) deleteClassification(w http.ResponseWriter, r *http.Request) {
	id, ok := httpx.URLID(w, r, "classificationID", "Classificação não encontrada.")
	if !ok {
		return
	}
	actor := auth.CurrentUser(r.Context())
	current, err := h.service.GetClassification(r.Context(), id)
	if err != nil {
		h.classificationError(w, r, err)
		return
	}
	if !actor.CanAccessSector(current.SectorID) {
		h.classificationError(w, r, helpdesk.ErrClassificationForbidden)
		return
	}
	if err := h.service.DeleteClassification(r.Context(), actor.ID, id); err != nil {
		h.classificationError(w, r, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func (h *Handler) classificationError(w http.ResponseWriter, r *http.Request, err error) {
	switch {
	case errors.Is(err, helpdesk.ErrInvalidClassification):
		httpx.WriteError(w, http.StatusUnprocessableEntity, "Informe o nome da classificação.")
	case errors.Is(err, helpdesk.ErrClassificationNameTaken):
		httpx.WriteError(w, http.StatusConflict, "Já existe uma classificação com este nome neste setor.")
	case errors.Is(err, helpdesk.ErrInvalidLegacyClassification):
		httpx.WriteError(w, http.StatusUnprocessableEntity, "O De-para no 4R não pode ficar em branco.")
	case errors.Is(err, helpdesk.ErrClassificationInUse):
		httpx.WriteError(w, http.StatusConflict, "Esta classificação está em uso por chamados. Desative-a em vez de apagar.")
	case errors.Is(err, helpdesk.ErrClassificationInHistory):
		httpx.WriteError(w, http.StatusConflict, "Esta classificação aparece no histórico de correções de chamados. Desative-a em vez de apagar.")
	case errors.Is(err, helpdesk.ErrClassificationNotFound):
		httpx.WriteError(w, http.StatusNotFound, "Classificação não encontrada.")
	case errors.Is(err, helpdesk.ErrClassificationForbidden):
		httpx.WriteError(w, http.StatusForbidden, "Você não tem acesso a este setor.")
	case errors.Is(err, helpdesk.ErrSectorNotFound):
		httpx.WriteError(w, http.StatusNotFound, "Setor não encontrado.")
	default:
		httpx.InternalError(h.logger, w, r, err)
	}
}
