package auth

import (
	"context"
	"errors"
	"log/slog"
	"net"
	"net/http"
	"net/netip"
	"strconv"
	"strings"
	"time"

	"github.com/go-chi/chi/v5"

	"github.com/gcaspp-labs/xet/backend/internal/db"
	"github.com/gcaspp-labs/xet/backend/internal/platform/httpx"
)

type Handler struct {
	logger       *slog.Logger
	service      *Service
	secureCookie bool
	trustProxy   bool
}

func NewHandler(logger *slog.Logger, service *Service, secureCookie, trustProxy bool) *Handler {
	return &Handler{logger: logger, service: service, secureCookie: secureCookie, trustProxy: trustProxy}
}

func (h *Handler) Routes(r chi.Router) {
	r.Post("/auth/login", h.login)
	r.Post("/auth/logout", h.logout)
	r.With(h.RequireUser).Get("/auth/me", h.me)
}

const SessionCookie = "xet_session"

type userKey struct{}

func CurrentUser(ctx context.Context) User {
	u, _ := ctx.Value(userKey{}).(User)
	return u
}

type UserResponse struct {
	ID       int64       `json:"id"`
	Name     string      `json:"name"`
	Nickname string      `json:"nickname"`
	Email    string      `json:"email"`
	Role     db.UserRole `json:"role"`
	SectorID *int64      `json:"sectorId"`
}

func toUserResponse(u User) UserResponse {
	return UserResponse(u)
}

func (h *Handler) setSessionCookie(w http.ResponseWriter, token string, expiresAt time.Time) {
	http.SetCookie(w, &http.Cookie{
		Name:     SessionCookie,
		Value:    token,
		Path:     "/",
		Expires:  expiresAt,
		MaxAge:   int(time.Until(expiresAt).Seconds()),
		HttpOnly: true,
		Secure:   h.secureCookie,
		SameSite: http.SameSiteLaxMode,
	})
}

func (h *Handler) clearSessionCookie(w http.ResponseWriter) {
	http.SetCookie(w, &http.Cookie{
		Name:     SessionCookie,
		Value:    "",
		Path:     "/",
		MaxAge:   -1,
		HttpOnly: true,
		Secure:   h.secureCookie,
		SameSite: http.SameSiteLaxMode,
	})
}

func SessionToken(r *http.Request) string {
	c, err := r.Cookie(SessionCookie)
	if err != nil {
		return ""
	}
	return c.Value
}

type loginRequest struct {
	Email    string `json:"email" validate:"required,email"`
	Password string `json:"password" validate:"required"`
}

func (h *Handler) login(w http.ResponseWriter, r *http.Request) {
	var req loginRequest
	if !httpx.DecodeJSON(w, r, &req) {
		return
	}
	token, user, expiresAt, err := h.service.Login(r.Context(), req.Email, req.Password, h.clientIP(r))
	if errors.Is(err, ErrInvalidCredentials) {
		httpx.WriteError(w, http.StatusUnauthorized, "E-mail ou senha incorretos.")
		return
	}
	if errors.Is(err, ErrLoginLocked) {
		httpx.WriteError(w, http.StatusTooManyRequests, "Login bloqueado por excesso de tentativas. Aguarde até 15 minutos e tente novamente.")
		return
	}
	if errors.Is(err, ErrLoginBusy) {
		httpx.WriteError(w, http.StatusTooManyRequests, "Muitos acessos ao mesmo tempo. Tente de novo em instantes.")
		return
	}
	if err != nil {
		httpx.InternalError(h.logger, w, r, err)
		return
	}
	h.setSessionCookie(w, token, expiresAt)
	httpx.WriteJSON(w, http.StatusOK, toUserResponse(user))
}

func (h *Handler) clientIP(r *http.Request) string {
	if h.trustProxy {
		forwarded := strings.Join(r.Header.Values("X-Forwarded-For"), ",")
		last := forwarded[strings.LastIndex(forwarded, ",")+1:]
		if addr, err := netip.ParseAddr(strings.TrimSpace(last)); err == nil {
			return addr.Unmap().String()
		}
	}
	host, _, err := net.SplitHostPort(r.RemoteAddr)
	if err != nil {
		return r.RemoteAddr
	}
	return host
}

func (h *Handler) logout(w http.ResponseWriter, r *http.Request) {
	if err := h.service.Logout(r.Context(), SessionToken(r)); err != nil {
		httpx.InternalError(h.logger, w, r, err)
		return
	}
	h.clearSessionCookie(w)
	w.WriteHeader(http.StatusNoContent)
}

func (h *Handler) me(w http.ResponseWriter, r *http.Request) {
	httpx.WriteJSON(w, http.StatusOK, toUserResponse(CurrentUser(r.Context())))
}

func (h *Handler) RequireUser(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		token := SessionToken(r)
		user, expiresAt, err := h.service.Authenticate(r.Context(), token)
		if errors.Is(err, ErrInvalidSession) {
			h.clearSessionCookie(w)
			httpx.WriteError(w, http.StatusUnauthorized, "Entre com seu e-mail e senha para continuar.")
			return
		}
		if err != nil {
			httpx.InternalError(h.logger, w, r, err)
			return
		}
		h.setSessionCookie(w, token, expiresAt)
		next.ServeHTTP(w, r.WithContext(context.WithValue(r.Context(), userKey{}, user)))
	})
}

func RequireRole(roles ...db.UserRole) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			if !CurrentUser(r.Context()).HasRole(roles...) {
				httpx.WriteError(w, http.StatusForbidden, "Você não tem permissão para esta ação.")
				return
			}
			next.ServeHTTP(w, r)
		})
	}
}

func RequireSector(param string) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			sectorID, err := strconv.ParseInt(chi.URLParam(r, param), 10, 64)
			if err != nil || !CurrentUser(r.Context()).CanAccessSector(sectorID) {
				httpx.WriteError(w, http.StatusForbidden, "Você não tem acesso a este setor.")
				return
			}
			next.ServeHTTP(w, r)
		})
	}
}
