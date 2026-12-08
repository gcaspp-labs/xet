// Gerado a partir de helpdesk.MaxTextLength, em backend/internal/features/helpdesk/limits.go:
// não edite à mão. Para mudar o limite, mude a constante de lá e rode, de backend/:
//
//   go generate ./internal/features/helpdesk
//
// O teste TestFrontendLimitsFollowTheBackend e o job Código gerado do CI falham
// quando este arquivo diverge da constante.
export const MAX_TEXT_LENGTH = 10000
