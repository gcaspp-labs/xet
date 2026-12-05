package helpdeskhttp

import (
	"crypto/subtle"
	"encoding/json"
	"errors"
	"log/slog"
	"net/http"
	"strings"

	"github.com/go-chi/chi/v5"
	"github.com/jackc/pgx/v5/pgtype"

	"github.com/gcaspp-labs/xet/backend/internal/db"
	"github.com/gcaspp-labs/xet/backend/internal/features/helpdesk"
	"github.com/gcaspp-labs/xet/backend/internal/platform/httpx"
)

// InternalHandler serves the API between the XET and the legacy robot. It
// lives outside the user session and is authenticated only by the service
// token; the routes are not mounted without a token.
type InternalHandler struct {
	logger  *slog.Logger
	service *helpdesk.Service
	token   string
}

func NewInternalHandler(logger *slog.Logger, service *helpdesk.Service, token string) *InternalHandler {
	return &InternalHandler{logger: logger, service: service, token: token}
}

// Routes registers the internal API. The token middleware is mandatory: these
// routes are never public.
func (h *InternalHandler) Routes(r chi.Router) {
	r.Use(h.requireToken)
	r.Post("/next", h.next)
	r.Post("/results", h.results)
}

func (h *InternalHandler) requireToken(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if !validLegacyRobotToken(r.Header.Get("Authorization"), h.token) {
			httpx.WriteError(w, http.StatusUnauthorized, "Não autorizado.")
			return
		}
		next.ServeHTTP(w, r)
	})
}

// validLegacyRobotToken compares the bearer token in constant time. An empty
// configured token is never valid.
func validLegacyRobotToken(header, token string) bool {
	if token == "" {
		return false
	}
	const prefix = "bearer "
	if len(header) < len(prefix) || !strings.EqualFold(header[:len(prefix)], prefix) {
		return false
	}
	given := header[len(prefix):]
	if len(given) != len(token) {
		return false
	}
	return subtle.ConstantTimeCompare([]byte(given), []byte(token)) == 1
}

// nextLegacyLaunchResponse is the neutral launch with the claim the robot must
// send back in the result (contract of #411).
type nextLegacyLaunchResponse struct {
	ClaimID string `json:"claimId"`
	helpdesk.LaunchData
}

func (h *InternalHandler) next(w http.ResponseWriter, r *http.Request) {
	reservation, err := h.service.NextLegacyLaunch(r.Context())
	if err != nil {
		httpx.InternalError(h.logger, w, r, err)
		return
	}
	if reservation == nil {
		w.WriteHeader(http.StatusNoContent)
		return
	}
	httpx.WriteJSON(w, http.StatusOK, nextLegacyLaunchResponse{
		ClaimID:    reservation.ClaimID.String(),
		LaunchData: reservation.Data,
	})
}

func (h *InternalHandler) results(w http.ResponseWriter, r *http.Request) {
	var body struct {
		ClaimID      string `json:"claimId"`
		Outcome      string `json:"outcome"`
		LegacyNumber string `json:"legacyNumber"`
		ErrorKind    string `json:"errorKind"`
		ErrorReason  string `json:"errorReason"`
	}
	r.Body = http.MaxBytesReader(w, r.Body, 1<<20)
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		httpx.WriteError(w, http.StatusBadRequest, "Requisição inválida.")
		return
	}
	var claimID pgtype.UUID
	if err := claimID.Scan(body.ClaimID); err != nil || !claimID.Valid {
		httpx.WriteError(w, http.StatusBadRequest, "claimId inválido.")
		return
	}
	result := helpdesk.LegacyLaunchResult{ClaimID: claimID}
	switch body.Outcome {
	case "launched":
		result.Launched = true
		result.LegacyNumber = body.LegacyNumber
	case "failed":
		result.ErrorKind = db.LegacyLaunchError(body.ErrorKind)
		result.ErrorReason = body.ErrorReason
	default:
		httpx.WriteError(w, http.StatusUnprocessableEntity, "Resultado inválido.")
		return
	}

	var invalid *helpdesk.InvalidLegacyLaunchResultError
	switch err := h.service.RecordLegacyLaunchResult(r.Context(), result); {
	case errors.Is(err, helpdesk.ErrLegacyLaunchResultRejected):
		httpx.WriteError(w, http.StatusConflict, "Reserva não encontrada ou já respondida.")
	case errors.As(err, &invalid):
		httpx.WriteError(w, http.StatusUnprocessableEntity, invalid.Reason)
	case err != nil:
		httpx.InternalError(h.logger, w, r, err)
	default:
		w.WriteHeader(http.StatusNoContent)
	}
}
