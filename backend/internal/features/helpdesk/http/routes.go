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

type Handler struct {
	logger   *slog.Logger
	service  *helpdesk.Service
	sectors  *sectors.Service
	provider messaging.Provider
}

func NewHandler(logger *slog.Logger, service *helpdesk.Service, sectorService *sectors.Service, provider messaging.Provider) *Handler {
	return &Handler{logger: logger, service: service, sectors: sectorService, provider: provider}
}

func (h *Handler) Routes(r chi.Router) {
	r.With(auth.RequireSector("sectorID")).Get("/sectors/{sectorID}/saved-contacts", h.listSavedContacts)
	r.With(auth.RequireSector("sectorID")).Post("/sectors/{sectorID}/saved-contacts/import", h.importContacts)

	r.Route("/sectors/{sectorID}/connection", func(r chi.Router) {
		r.Use(auth.RequireRole(db.UserRoleSupervisor, db.UserRoleAdmin), auth.RequireSector("sectorID"))
		r.Get("/", h.getConnection)
		r.Post("/", h.connect)
		r.Delete("/", h.disconnect)
		r.Get("/qr.png", h.connectionQR)
	})

	r.Route("/legacy-launch", func(r chi.Router) {
		r.Get("/batch", h.legacyLaunchBatchPreview)
		r.Post("/batch", h.enqueueLegacyLaunchBatch)
		r.Get("/status", h.legacyLaunchStatus)
		r.Get("/failed-count", h.failedLegacyLaunchCount)
		r.With(auth.RequireRole(db.UserRoleSupervisor, db.UserRoleAdmin)).Get("/users", h.legacyLaunchFilterUsers)
		r.Post("/{ticketID}/retry", h.retryLegacyLaunch)
		r.With(auth.RequireRole(db.UserRoleSupervisor, db.UserRoleAdmin)).Post("/{ticketID}/enqueue", h.enqueueLegacyLaunch)
		r.Post("/{ticketID}/manual", h.markLegacyLaunchManual)
		r.Delete("/{ticketID}/manual", h.unmarkLegacyLaunchManual)
	})
	r.With(auth.RequireRole(db.UserRoleAdmin)).Get("/legacy-launch-settings", h.getLegacyLaunchSettings)
	r.With(auth.RequireRole(db.UserRoleAdmin)).Put("/legacy-launch-settings", h.updateLegacyLaunchSettings)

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

	r.Route("/classifications", func(r chi.Router) {
		r.Use(auth.RequireRole(db.UserRoleSupervisor, db.UserRoleAdmin))
		r.Get("/", h.listClassifications)
		r.Post("/", h.createClassification)
		r.Put("/{classificationID}", h.updateClassification)
		r.Put("/{classificationID}/active", h.setClassificationActive)
		r.Delete("/{classificationID}", h.deleteClassification)
	})
	r.With(auth.RequireSector("sectorID")).Get("/sectors/{sectorID}/active-classifications", h.listActiveClassifications)

	r.With(auth.RequireSector("sectorID")).Get("/sectors/{sectorID}/tickets", h.listTickets)
	r.With(auth.RequireSector("sectorID")).Get("/sectors/{sectorID}/pending-tickets", h.listPendingTickets)
	r.Get("/tickets/queue", h.listQueueTicketsAllSectors)
	r.Get("/tickets/pending", h.listPendingTicketsAllSectors)
	r.With(auth.RequireSector("sectorID")).Get("/sectors/{sectorID}/workload", h.workload)
	r.Get("/closed-tickets", h.listClosedTickets)
	r.Get("/closed-tickets/filters", h.closedTicketFilterOptions)
	r.Get("/closed-tickets/subjects", h.listClosedTicketSubjects)
	r.Get("/closed-tickets/classifications", h.listClosedTicketClassifications)
	r.Group(func(r chi.Router) {
		r.Use(auth.RequireRole(db.UserRoleAgent, db.UserRoleSupervisor, db.UserRoleAdmin))
		r.Get("/dashboard/tickets", h.dashboardTickets)
		r.Get("/dashboard/pending", h.dashboardPending)
	})
	r.Group(func(r chi.Router) {
		r.Use(auth.RequireRole(db.UserRoleSupervisor, db.UserRoleAdmin))
		r.Get("/dashboard", h.dashboard)
		r.Get("/dashboard/graphs", h.dashboardGraphs)
		r.With(auth.RequireSector("sectorID")).Get("/sectors/{sectorID}/dashboard/assignees", h.listDashboardAssignees)
	})
	r.With(auth.RequireSector("sectorID")).Post("/sectors/{sectorID}/conversations", h.startConversation)
	r.With(auth.RequireSector("sectorID")).Get("/sectors/{sectorID}/contacts/{contactID}/open-ticket", h.openTicket)
	r.With(auth.RequireSector("sectorID")).Get("/sectors/{sectorID}/phone-tickets/form", h.phoneForm)
	r.With(auth.RequireSector("sectorID")).Post("/sectors/{sectorID}/phone-tickets", h.registerPhoneTicket)
	r.Post("/tickets/{ticketID}/assign", h.assignTicket)
	r.Post("/tickets/{ticketID}/read", h.markRead)
	r.Post("/tickets/{ticketID}/transfer", h.transferTicket)
	r.Post("/tickets/{ticketID}/return", h.returnTicket)
	r.Post("/tickets/{ticketID}/pending", h.markPending)
	r.Post("/tickets/{ticketID}/resume", h.resumeTicket)
	r.Post("/tickets/{ticketID}/resume-pending", h.resumePending)
	r.Post("/tickets/{ticketID}/merge-into-pending", h.mergeIntoPending)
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
	r.Post("/messages/{messageID}/transcribe", h.transcribeMessage)
	r.Put("/messages/{messageID}/reaction", h.reactToMessage)
	r.Post("/messages/{messageID}/edit", h.editMessage)
	r.Post("/messages/{messageID}/delete", h.deleteMessage)
	r.Get("/messages/{messageID}/changes", h.listMessageChanges)
	r.Get("/media/{mediaID}", h.getMedia)
	r.Get("/contacts/{contactID}/tickets", h.contactHistory)
	r.Get("/organizations/{organizationID}/tickets", h.organizationHistory)
	r.Put("/contacts/{contactID}", h.updateContact)
	r.Put("/contacts/{contactID}/name", h.setContactName)
	r.Get("/contacts/{contactID}/photo/thumbnail", h.getContactPhotoThumbnail)
	r.Get("/contacts/{contactID}/photo", h.getContactPhoto)
}
