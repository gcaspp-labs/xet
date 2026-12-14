package users

import (
	"errors"
	"fmt"
	"log/slog"
	"net/http"
	"slices"
	"strconv"
	"strings"

	"github.com/go-chi/chi/v5"

	"github.com/gcaspp-labs/xet/backend/internal/core/auth"
	"github.com/gcaspp-labs/xet/backend/internal/db"
	"github.com/gcaspp-labs/xet/backend/internal/platform/httpx"
	"github.com/gcaspp-labs/xet/backend/internal/platform/paging"
)

type Handler struct {
	logger  *slog.Logger
	service *Service
}

func NewHandler(logger *slog.Logger, service *Service) *Handler {
	return &Handler{logger: logger, service: service}
}

func (h *Handler) Routes(r chi.Router) {
	r.Put("/auth/me/password", h.changeOwnPassword)

	r.With(auth.RequireRole(db.UserRoleSupervisor, db.UserRoleAdmin)).
		Put("/users/{userID}/password", h.resetPassword)

	r.Group(func(r chi.Router) {
		r.Use(auth.RequireRole(db.UserRoleAdmin))
		r.Get("/users", h.listUsers)
		r.Post("/users", h.createUser)
		r.Put("/users/{userID}", h.updateUser)
	})
}

const msgWeakPassword = "A senha precisa ter no mínimo 8 caracteres, com letra maiúscula, letra minúscula, número e caractere especial."

type adminUserResponse struct {
	auth.UserResponse
	Nickname   string  `json:"nickname"`
	Active     bool    `json:"active"`
	LegacyUser *string `json:"legacyUser"`
}

func toAdminUserResponse(u db.User) adminUserResponse {
	return adminUserResponse{
		UserResponse: auth.UserResponse{ID: u.ID, Name: u.Name, Email: u.Email, Role: u.Role, SectorID: u.SectorID},
		Nickname:     u.Nickname,
		Active:       u.Active,
		LegacyUser:   u.LegacyUser,
	}
}

func (h *Handler) listUsers(w http.ResponseWriter, r *http.Request) {
	filter, ok := userListFilter(w, r)
	if !ok {
		return
	}
	page, ok := paging.Parse(r, UserSortColumns, UserPageSizes, UserDefaultPageSize, SortUserName, false)
	if !ok {
		httpx.WriteError(w, http.StatusBadRequest, "Filtro inválido.")
		return
	}
	users, total, page, err := h.service.SearchUsers(r.Context(), filter, page)
	if errors.Is(err, ErrInvalidFilter) {
		httpx.WriteError(w, http.StatusBadRequest, "Filtro inválido.")
		return
	}
	if err != nil {
		httpx.InternalError(h.logger, w, r, err)
		return
	}
	out := make([]adminUserResponse, len(users))
	for i, u := range users {
		out[i] = toAdminUserResponse(u)
	}
	httpx.WriteJSON(w, http.StatusOK, paging.NewPage(out, total, page))
}

// userListFilter reads the column filters: role, sectorId (or "none" for the
// users without sector) and status (active/inactive), each accepting repeated
// values or a comma separated list. q is the general search and name the
// Usuário column, both "contains" over the name, the nickname and the email.
func userListFilter(w http.ResponseWriter, r *http.Request) (Filter, bool) {
	query := r.URL.Query()
	roles, ok := userRoles(query["role"])
	if !ok {
		httpx.WriteError(w, http.StatusBadRequest, "Filtro inválido.")
		return Filter{}, false
	}
	sectorIDs, noSector, ok := userSectors(query["sectorId"])
	if !ok {
		httpx.WriteError(w, http.StatusBadRequest, "Filtro inválido.")
		return Filter{}, false
	}
	active, ok := userStatuses(query["status"])
	if !ok {
		httpx.WriteError(w, http.StatusBadRequest, "Filtro inválido.")
		return Filter{}, false
	}
	return Filter{
		Search: query.Get("q"), Name: query.Get("name"),
		Roles: roles, SectorIDs: sectorIDs, NoSector: noSector, Active: active,
	}, true
}

func userListValues(values []string) []string {
	out := make([]string, 0, len(values))
	for _, value := range values {
		for _, part := range strings.Split(value, ",") {
			if part = strings.TrimSpace(part); part != "" && !slices.Contains(out, part) {
				out = append(out, part)
			}
		}
	}
	return out
}

func userRoles(values []string) ([]db.UserRole, bool) {
	out := make([]db.UserRole, 0, len(values))
	for _, value := range userListValues(values) {
		role := db.UserRole(value)
		if !role.Valid() {
			return nil, false
		}
		out = append(out, role)
	}
	return out, true
}

func userSectors(values []string) ([]int64, bool, bool) {
	var ids []int64
	noSector := false
	for _, value := range userListValues(values) {
		if value == "none" {
			noSector = true
			continue
		}
		id, err := strconv.ParseInt(value, 10, 64)
		if err != nil || id <= 0 {
			return nil, false, false
		}
		ids = append(ids, id)
	}
	return ids, noSector, true
}

func userStatuses(values []string) ([]bool, bool) {
	var out []bool
	active, inactive := false, false
	for _, value := range userListValues(values) {
		switch value {
		case "active":
			active = true
		case "inactive":
			inactive = true
		default:
			return nil, false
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

type createUserRequest struct {
	Name       string      `json:"name" validate:"required"`
	Nickname   string      `json:"nickname"`
	Email      string      `json:"email" validate:"required,email"`
	Role       db.UserRole `json:"role" validate:"required,oneof=agent supervisor admin"`
	SectorID   *int64      `json:"sectorId"`
	Password   string      `json:"password" validate:"required"`
	LegacyUser string      `json:"legacyUser"`
}

func (h *Handler) createUser(w http.ResponseWriter, r *http.Request) {
	var req createUserRequest
	if !httpx.DecodeJSON(w, r, &req) {
		return
	}
	u, err := h.service.CreateUser(r.Context(), auth.CurrentUser(r.Context()), UserInput{
		Name: req.Name, Nickname: req.Nickname, Email: req.Email, Role: req.Role, SectorID: req.SectorID, Active: true,
		LegacyUser: req.LegacyUser,
	}, req.Password)
	if err != nil {
		h.userError(w, r, err)
		return
	}
	httpx.WriteJSON(w, http.StatusCreated, toAdminUserResponse(u))
}

type updateUserRequest struct {
	Name       string      `json:"name" validate:"required"`
	Nickname   string      `json:"nickname"`
	Email      string      `json:"email" validate:"required,email"`
	Role       db.UserRole `json:"role" validate:"required,oneof=agent supervisor admin"`
	SectorID   *int64      `json:"sectorId"`
	Active     *bool       `json:"active" validate:"required"`
	LegacyUser string      `json:"legacyUser"`
}

func (h *Handler) updateUser(w http.ResponseWriter, r *http.Request) {
	id, ok := httpx.URLID(w, r, "userID", "Usuário não encontrado.")
	if !ok {
		return
	}
	var req updateUserRequest
	if !httpx.DecodeJSON(w, r, &req) {
		return
	}
	u, err := h.service.UpdateUser(r.Context(), auth.CurrentUser(r.Context()), id, UserInput{
		Name: req.Name, Nickname: req.Nickname, Email: req.Email, Role: req.Role, SectorID: req.SectorID, Active: *req.Active,
		LegacyUser: req.LegacyUser,
	})
	if err != nil {
		h.userError(w, r, err)
		return
	}
	httpx.WriteJSON(w, http.StatusOK, toAdminUserResponse(u))
}

func (h *Handler) userError(w http.ResponseWriter, r *http.Request, err error) {
	var hasTickets *UserHasTicketsError
	switch {
	case errors.As(err, &hasTickets):
		tickets := fmt.Sprintf("%d chamados", hasTickets.Count)
		if hasTickets.Count == 1 {
			tickets = "1 chamado"
		}
		httpx.WriteError(w, http.StatusConflict, fmt.Sprintf("O usuário tem %s em atendimento. Transfira antes de desativar ou trocar de setor.", tickets))
	case errors.Is(err, ErrWeakPassword):
		httpx.WriteError(w, http.StatusUnprocessableEntity, msgWeakPassword)
	case errors.Is(err, ErrCommonPassword):
		httpx.WriteError(w, http.StatusUnprocessableEntity, "Senha muito comum. Escolha outra, mais difícil de adivinhar.")
	case errors.Is(err, ErrPasswordTooLong):
		httpx.WriteError(w, http.StatusUnprocessableEntity, "A senha pode ter no máximo 72 caracteres.")
	case errors.Is(err, ErrInvalidUser):
		httpx.WriteError(w, http.StatusUnprocessableEntity, "Preencha todos os campos corretamente.")
	case errors.Is(err, ErrSectorRequired):
		httpx.WriteError(w, http.StatusUnprocessableEntity, "Informe o setor do usuário. Só o administrador fica sem setor.")
	case errors.Is(err, ErrSectorNotFound):
		httpx.WriteError(w, http.StatusUnprocessableEntity, "Setor não encontrado.")
	case errors.Is(err, ErrEmailTaken):
		httpx.WriteError(w, http.StatusConflict, "Já existe um usuário com este e-mail.")
	case errors.Is(err, ErrNicknameTaken):
		httpx.WriteError(w, http.StatusConflict, "Já existe um usuário com este apelido.")
	case errors.Is(err, ErrSelfLockout):
		httpx.WriteError(w, http.StatusUnprocessableEntity, "Você não pode desativar a própria conta nem alterar o próprio papel.")
	case errors.Is(err, ErrInvalidLegacy):
		httpx.WriteError(w, http.StatusUnprocessableEntity, "O Usuário no legado não pode ficar em branco.")
	case errors.Is(err, ErrUserNotFound):
		httpx.WriteError(w, http.StatusNotFound, "Usuário não encontrado.")
	case errors.Is(err, ErrForbidden):
		httpx.WriteError(w, http.StatusForbidden, "Você não tem permissão para esta ação.")
	default:
		httpx.InternalError(h.logger, w, r, err)
	}
}

type resetPasswordRequest struct {
	Password string `json:"password" validate:"required"`
}

func (h *Handler) resetPassword(w http.ResponseWriter, r *http.Request) {
	targetID, err := strconv.ParseInt(chi.URLParam(r, "userID"), 10, 64)
	if err != nil {
		httpx.WriteError(w, http.StatusNotFound, "Usuário não encontrado.")
		return
	}
	var req resetPasswordRequest
	if !httpx.DecodeJSON(w, r, &req) {
		return
	}

	err = h.service.ResetPassword(r.Context(), auth.CurrentUser(r.Context()), targetID, req.Password)
	switch {
	case err == nil:
		w.WriteHeader(http.StatusNoContent)
	case errors.Is(err, ErrWeakPassword):
		httpx.WriteError(w, http.StatusUnprocessableEntity, msgWeakPassword)
	case errors.Is(err, ErrCommonPassword):
		httpx.WriteError(w, http.StatusUnprocessableEntity, "Senha muito comum. Escolha outra, mais difícil de adivinhar.")
	case errors.Is(err, ErrPasswordTooLong):
		httpx.WriteError(w, http.StatusUnprocessableEntity, "A senha pode ter no máximo 72 caracteres.")
	case errors.Is(err, ErrUserNotFound):
		httpx.WriteError(w, http.StatusNotFound, "Usuário não encontrado.")
	case errors.Is(err, ErrForbidden):
		httpx.WriteError(w, http.StatusForbidden, "Você não tem permissão para redefinir a senha deste usuário.")
	default:
		httpx.InternalError(h.logger, w, r, err)
	}
}

type changeOwnPasswordRequest struct {
	CurrentPassword string `json:"current_password" validate:"required"`
	NewPassword     string `json:"new_password" validate:"required"`
}

func (h *Handler) changeOwnPassword(w http.ResponseWriter, r *http.Request) {
	var req changeOwnPasswordRequest
	if !httpx.DecodeJSON(w, r, &req) {
		return
	}

	err := h.service.ChangeOwnPassword(r.Context(), auth.CurrentUser(r.Context()), auth.SessionToken(r), req.CurrentPassword, req.NewPassword)
	switch {
	case err == nil:
		w.WriteHeader(http.StatusNoContent)
	case errors.Is(err, ErrWrongPassword):
		httpx.WriteError(w, http.StatusUnprocessableEntity, "Senha atual incorreta.")
	case errors.Is(err, ErrSamePassword):
		httpx.WriteError(w, http.StatusUnprocessableEntity, "A nova senha precisa ser diferente da atual.")
	case errors.Is(err, ErrWeakPassword):
		httpx.WriteError(w, http.StatusUnprocessableEntity, msgWeakPassword)
	case errors.Is(err, ErrCommonPassword):
		httpx.WriteError(w, http.StatusUnprocessableEntity, "Senha muito comum. Escolha outra, mais difícil de adivinhar.")
	case errors.Is(err, ErrPasswordTooLong):
		httpx.WriteError(w, http.StatusUnprocessableEntity, "A senha pode ter no máximo 72 caracteres.")
	default:
		httpx.InternalError(h.logger, w, r, err)
	}
}
