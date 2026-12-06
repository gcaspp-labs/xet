// Package helpdeskhttp holds the routes and the HTTP responses of the service
// desk; it uses only what the helpdesk service exports.
package helpdeskhttp

import (
	"log/slog"

	"github.com/go-chi/chi/v5"

	"github.com/gcaspp-labs/xet/backend/internal/core/auth"
	"github.com/gcaspp-labs/xet/backend/internal/core/sectors"
	"github.com/gcaspp-labs/xet/backend/internal/db"
	"github.com/gcaspp-labs/xet/backend/internal/features/helpdesk"
	"github.com/gcaspp-labs/xet/backend/internal/features/helpdesk/messaging"
)

// Handler serves the routes of the service desk.
type Handler struct {
	logger   *slog.Logger
	service  *helpdesk.Service
	sectors  *sectors.Service
	provider messaging.Provider
}

func NewHandler(logger *slog.Logger, service *helpdesk.Service, sectorService *sectors.Service, provider messaging.Provider) *Handler {
	return &Handler{logger: logger, service: service, sectors: sectorService, provider: provider}
}

// Routes registers the routes of the service desk, behind the session middleware.
func (h *Handler) Routes(r chi.Router) {
	// Importar contatos da agenda do número do setor: todos os papéis do setor.
	r.With(auth.RequireSector("sectorID")).Get("/sectors/{sectorID}/saved-contacts", h.listSavedContacts)
	r.With(auth.RequireSector("sectorID")).Post("/sectors/{sectorID}/saved-contacts/import", h.importContacts)

	// Conexão do número: supervisor do próprio setor e administrador.
	r.Route("/sectors/{sectorID}/connection", func(r chi.Router) {
		r.Use(auth.RequireRole(db.UserRoleSupervisor, db.UserRoleAdmin), auth.RequireSector("sectorID"))
		r.Get("/", h.getConnection)
		r.Post("/", h.connect)
		r.Delete("/", h.disconnect)
		r.Get("/qr.png", h.connectionQR)
	})

	// Lançamento no legado: o lote, o andamento e o Tentar de novo. Só o
	// administrador escolhe a data inicial e acompanha o lote; o Tentar de novo
	// é também do supervisor do setor do chamado, que o serviço confere (#421).
	r.Route("/legacy-launch", func(r chi.Router) {
		r.With(auth.RequireRole(db.UserRoleAdmin)).Get("/batch", h.legacyLaunchBatchPreview)
		r.With(auth.RequireRole(db.UserRoleAdmin)).Post("/batch", h.enqueueLegacyLaunchBatch)
		r.With(auth.RequireRole(db.UserRoleAdmin)).Get("/status", h.legacyLaunchStatus)
		r.With(auth.RequireRole(db.UserRoleSupervisor, db.UserRoleAdmin)).Post("/{ticketID}/retry", h.retryLegacyLaunch)
	})
	// A chave do lançamento automático e o Retomar lançamentos: só o
	// administrador, como o resto da tela do legado.
	r.With(auth.RequireRole(db.UserRoleAdmin)).Get("/legacy-launch-settings", h.getLegacyLaunchSettings)
	r.With(auth.RequireRole(db.UserRoleAdmin)).Put("/legacy-launch-settings", h.updateLegacyLaunchSettings)

	// Assuntos e soluções: supervisor do próprio setor e administrador. O atendente lê as listas pelo formulário de encerramento.
	r.Route("/sectors/{sectorID}/subjects", func(r chi.Router) {
		r.Use(auth.RequireRole(db.UserRoleSupervisor, db.UserRoleAdmin), auth.RequireSector("sectorID"))
		r.Get("/", h.listSubjects)
		r.Post("/", h.createSubject)
		r.Put("/{subjectID}", h.updateSubject)
		r.Delete("/{subjectID}", h.deleteSubject)
		r.Post("/{subjectID}/solutions", h.createSolution)
		r.Put("/{subjectID}/solutions/{solutionID}", h.updateSolution)
		r.Delete("/{subjectID}/solutions/{solutionID}", h.deleteSolution)
	})

	// Painel: chamados abertos e carga de cada atendente, para todos os papéis do setor.
	r.With(auth.RequireSector("sectorID")).Get("/sectors/{sectorID}/tickets", h.listTickets)
	r.With(auth.RequireSector("sectorID")).Get("/sectors/{sectorID}/pending-tickets", h.listPendingTickets)
	r.With(auth.RequireSector("sectorID")).Get("/sectors/{sectorID}/workload", h.workload)
	// Atendimentos: histórico dos chamados encerrados. O serviço confere o setor pedido: o próprio, ou qualquer um para o administrador.
	r.Get("/closed-tickets", h.listClosedTickets)
	r.Get("/closed-tickets/filters", h.closedTicketFilterOptions)
	r.Get("/closed-tickets/subjects", h.listClosedTicketSubjects)
	// Dashboard: supervisor do próprio setor e administrador. O serviço confere o setor pedido nos filtros.
	r.Group(func(r chi.Router) {
		r.Use(auth.RequireRole(db.UserRoleSupervisor, db.UserRoleAdmin))
		r.Get("/dashboard", h.dashboard)
		r.Get("/dashboard/tickets", h.dashboardTickets)
		r.Get("/dashboard/pending", h.dashboardPending)
		r.With(auth.RequireSector("sectorID")).Get("/sectors/{sectorID}/dashboard/assignees", h.listDashboardAssignees)
	})
	// Iniciar conversa pelo número do setor, ou ir ao chamado aberto do contato.
	r.With(auth.RequireSector("sectorID")).Post("/sectors/{sectorID}/conversations", h.startConversation)
	r.With(auth.RequireSector("sectorID")).Get("/sectors/{sectorID}/contacts/{contactID}/open-ticket", h.openTicket)
	// Registrar atendimento por telefone, já encerrado: todos os papéis do setor; o administrador em qualquer setor ativo.
	r.With(auth.RequireSector("sectorID")).Get("/sectors/{sectorID}/phone-tickets/form", h.phoneForm)
	r.With(auth.RequireSector("sectorID")).Post("/sectors/{sectorID}/phone-tickets", h.registerPhoneTicket)
	// O serviço confere o setor do chamado e, para responder, o responsável.
	r.Post("/tickets/{ticketID}/assign", h.assignTicket)
	// Marcar como lido: só o responsável atual muda algo; para os demais responde sucesso sem mudar nada.
	r.Post("/tickets/{ticketID}/read", h.markRead)
	r.Post("/tickets/{ticketID}/transfer", h.transferTicket)
	r.Post("/tickets/{ticketID}/return", h.returnTicket)
	r.Post("/tickets/{ticketID}/pending", h.markPending)
	r.Post("/tickets/{ticketID}/resume", h.resumeTicket)
	r.Post("/tickets/{ticketID}/resume-pending", h.resumePending)
	r.Post("/tickets/{ticketID}/merge-into-pending", h.mergeIntoPending)
	// Mesclagem de um chamado novo num atendimento já encerrado (#682, spec #681).
	r.Get("/tickets/{ticketID}/merge-targets", h.listMergeTargets)
	r.Post("/tickets/{ticketID}/merge-into-closed", h.mergeIntoClosed)
	r.Get("/tickets/{ticketID}/assignments", h.listAssignments)
	r.Get("/tickets/{ticketID}/closing-form", h.closingForm)
	r.Post("/tickets/{ticketID}/close", h.closeTicket)
	r.Post("/tickets/{ticketID}/cancel", h.cancelTicket)
	r.Get("/tickets/{ticketID}/transfer-sectors", h.listTransferSectors)
	r.Post("/tickets/{ticketID}/sector-transfer", h.sectorTransfer)
	r.Get("/tickets/{ticketID}/modules", h.listTicketModules)
	r.Post("/tickets/{ticketID}/correct", h.correctTicket)
	r.Get("/tickets/{ticketID}/corrections", h.listCorrections)
	r.Get("/tickets/{ticketID}", h.getTicket)
	r.Get("/tickets/{ticketID}/messages", h.listMessages)
	r.Post("/tickets/{ticketID}/messages", h.sendMessage)
	r.Post("/tickets/{ticketID}/messages/contact", h.sendContact)
	r.Post("/messages/{messageID}/retry", h.retryMessage)
	// Transcrever um áudio recebido, ou tentar de novo: quem vê o chamado,
	// aberto ou encerrado. Só cria ou reabre o pedido na fila.
	r.Post("/messages/{messageID}/transcribe", h.transcribeMessage)
	// Reação do setor: só o responsável, com o chamado aberto. O mesmo emoji remove.
	r.Put("/messages/{messageID}/reaction", h.reactToMessage)
	// Editar e excluir mensagem enviada pelo XET: só o responsável, com o chamado aberto.
	r.Post("/messages/{messageID}/edit", h.editMessage)
	r.Post("/messages/{messageID}/delete", h.deleteMessage)
	// Versões e exclusão de uma mensagem, só leitura: quem vê o chamado (aberto ou encerrado).
	r.Get("/messages/{messageID}/changes", h.listMessageChanges)
	r.Get("/media/{mediaID}", h.getMedia)
	// Histórico: chamados dos setores do usuário (todos, para o administrador).
	r.Get("/contacts/{contactID}/tickets", h.contactHistory)
	r.Get("/organizations/{organizationID}/tickets", h.organizationHistory)
	// Edição de contato: pelo serviço de chamados, porque o cadastro completa o órgão dos chamados abertos.
	r.Put("/contacts/{contactID}", h.updateContact)
	r.Put("/contacts/{contactID}/name", h.setContactName)
	// Foto do contato, miniatura e foto completa: o cadastro é único para
	// todos os setores, então qualquer usuário logado vê a foto (spec #482).
	r.Get("/contacts/{contactID}/photo/thumbnail", h.getContactPhotoThumbnail)
	r.Get("/contacts/{contactID}/photo", h.getContactPhoto)
}
