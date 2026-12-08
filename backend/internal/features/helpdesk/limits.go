package helpdesk

//go:generate go run ../../../cmd/frontendlimits

// MaxTextLength is the longest text of a resolution or a solution, counted in
// characters as the field of the app counts: the resolution edited in the merge
// window (#685, spec #681), the resolution of the closing form and the solution
// of a subject (#699). It is the only source of the limit: the refusal texts and
// the fields of the screens are built from it, and MAX_TEXT_LENGTH of the
// frontend (frontend/src/lib/limits.ts) is generated from it by
// cmd/frontendlimits (go generate ./internal/features/helpdesk). The server
// refuses above it only on the merge window and on the subject solution; the
// closing form just limits the field, so a request that bypasses it is accepted
// with a longer resolution.
const MaxTextLength = 10000
