// Gerado a partir de helpdesk.MaxTextLength, em backend/internal/features/helpdesk/limits.go:
// não edite à mão. Para mudar o limite, mude a constante de lá e rode, de backend/:
//
//   go test ./internal/features/helpdesk -run TestFrontendLimitsFollowTheBackend -update-frontend-limits
//
// O mesmo teste falha quando este arquivo diverge da constante.
export const MAX_TEXT_LENGTH = 10000
