// Limite do texto da resolução e da solução, em caracteres: a resolução editada na
// mesclagem, a resolução do encerramento e a solução de um assunto. É o mesmo de
// helpdesk.MaxTextLength, em backend/internal/features/helpdesk/limits.go: de lá saem as
// recusas 422 do servidor, e daqui o corte dos campos. Mudou um, mude o outro.
export const MAX_TEXT_LENGTH = 10000
