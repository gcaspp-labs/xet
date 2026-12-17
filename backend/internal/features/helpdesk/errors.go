package helpdesk

import "errors"

var (
	ErrNotFound        = errors.New("ticket not found")
	ErrForbidden       = errors.New("ticket of a sector the user cannot access")
	ErrAlreadyAssigned = errors.New("ticket already assigned to another user")
	ErrClosed          = errors.New("ticket closed")
	ErrPending         = errors.New("ticket pending")
	ErrNotPending      = errors.New("ticket not pending")
	ErrPendingMismatch = errors.New("pending ticket of another contact or sector")
	ErrResumeRaced     = errors.New("ticket that won the resume is no longer open")
)

type OpenTicketError struct {
	Protocol     string
	AssigneeName *string
}

func (e *OpenTicketError) Error() string {
	if e.AssigneeName != nil {
		return "contact has the open ticket " + e.Protocol + " with " + *e.AssigneeName
	}
	return "contact has the open ticket " + e.Protocol + " in the queue"
}

func (e *OpenTicketError) Message() string {
	if e.AssigneeName != nil {
		return "Este contato tem o chamado " + e.Protocol + " aberto com " + *e.AssigneeName +
			". Encerre esse chamado ou use Retomar chamado a partir dele."
	}
	return "Este contato tem o chamado " + e.Protocol + " na fila. Encerre esse chamado ou use Retomar chamado a partir dele."
}

var (
	ErrNotAssignee     = errors.New("user is not the assignee of the ticket")
	ErrRequestReused   = errors.New("client request id used by another message")
	ErrMessageNotFound = errors.New("message not found")
	ErrNotFailed       = errors.New("message has not failed")
	ErrMediaNotFound   = errors.New("media file not found")
	ErrPhotoNotFound   = errors.New("contact photo not found")
	ErrInvalidAudio    = errors.New("recorded audio could not be converted")
	ErrNotQuotable     = errors.New("message cannot be quoted")
)

var (
	ErrSectorNotFound      = errors.New("sector not found")
	ErrUnknownContact      = errors.New("contact not found")
	ErrContactWithoutPhone = errors.New("contact without phone")
	ErrContactNotSendable  = errors.New("contact cannot be sent as a card")
)

var (
	ErrCannotTransfer = errors.New("user may not transfer the ticket")
	ErrNotInProgress  = errors.New("ticket not in progress")
	ErrInvalidTarget  = errors.New("transfer target is not an active user of the sector")
)

var (
	ErrInvalidSector = errors.New("transfer target is not another active sector")
	ErrOpenInSector  = errors.New("contact already has an open ticket in the target sector")
)

var (
	ErrContactNotRegistered = errors.New("contact of the ticket is not registered")
	ErrInvalidOrganization  = errors.New("organization not found")
	ErrInvalidModules       = errors.New("modules are not active modules of the sector")
	ErrInvalidPeriod        = errors.New("end before start or in the future")
	ErrIncompleteClosing    = errors.New("subject, resolution or modules missing")
)

var (
	ErrNotClosed              = errors.New("ticket not closed")
	ErrCannotCorrect          = errors.New("user may not correct the ticket")
	ErrReasonRequired         = errors.New("reason missing")
	ErrNoChanges              = errors.New("correction changes nothing")
	ErrCancelled              = errors.New("ticket cancelled")
	ErrTransferred            = errors.New("ticket transferred to another sector")
	ErrPhoneNotMergeable      = errors.New("phone ticket is not merged into a pending one")
	ErrPendingAfterClosed     = errors.New("pending ticket started after the closed one ended")
	ErrMerged                 = errors.New("ticket merged into another")
	ErrLegacyLaunchInProgress = errors.New("ticket is being launched to the legacy system")
	ErrMergeNotQueued         = errors.New("ticket is not in the queue to merge")
	ErrMergeNotInProgress     = errors.New("ticket is not in progress to merge")
	ErrMergeTargetNotEligible = errors.New("ticket cannot receive the merge")
	ErrMergeViaInvalid        = errors.New("unknown merge origin")
	ErrMergeStatusUnsupported = errors.New("ticket status does not allow merging")
	ErrResolutionRequired     = errors.New("resolution missing")
	ErrResolutionTooLong      = errors.New("resolution over the limit")
	ErrResolutionNotAllowed   = errors.New("pending ticket has no resolution to edit")
)

var (
	ErrInvalidSubject   = errors.New("subject name missing")
	ErrSubjectTooLong   = errors.New("subject name over the limit")
	ErrSubjectNameTaken = errors.New("subject name already in use in the sector")
	ErrSubjectNotFound  = errors.New("subject not found")

	ErrInvalidSolution  = errors.New("solution text missing")
	ErrSolutionTooLong  = errors.New("solution text over the limit")
	ErrSolutionTaken    = errors.New("solution already on the list of the subject")
	ErrSolutionNotFound = errors.New("solution not found")
)

var ErrCannotCancel = errors.New("user may not cancel the ticket")

var ErrCannotReturn = errors.New("user may not return the ticket to the queue")

var errNotQueued = errors.New("ticket not queued")

var errDuplicate = errors.New("message already recorded")

var errOpenTicket = errors.New("contact has an open ticket in the sector")

var ErrInvalidDashboardFilter = errors.New("dashboard filter outside the sector or without one")

var (
	ErrInvalidClassification        = errors.New("classification name missing")
	ErrClassificationNameTaken      = errors.New("classification name already in use in the sector")
	ErrClassificationNotFound       = errors.New("classification not found")
	ErrClassificationForbidden      = errors.New("classification of a sector the user cannot access")
	ErrInvalidLegacyClassification  = errors.New("legacy classification is blank")
	ErrClassificationInUse          = errors.New("classification used by tickets")
	ErrClassificationInHistory      = errors.New("classification used in ticket corrections")
	ErrInvalidClosingClassification = errors.New("closing classification is not active in the ticket sector")
)
