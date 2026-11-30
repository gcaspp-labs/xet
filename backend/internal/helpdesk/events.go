package helpdesk

// Event is a notice of a change in a sector, published to the open panels
// after the transaction commits. The platform package realtime only knows the
// sector and delivers it; the panel reloads the data through the API
// (docs/architecture.md, Tempo real).
type Event struct {
	Type     string `json:"type"`
	SectorID int64  `json:"sectorId"`
	TicketID int64  `json:"ticketId,omitempty"`
}

// Sector reports the sector the event belongs to, the one the subscribers of
// the realtime hub are filtered by.
func (e Event) Sector() int64 { return e.SectorID }

const (
	TypeTicket     = "ticket"
	TypeConnection = "connection"
)

// TicketChanged reports a ticket created, with a new message, assigned or
// transferred.
func TicketChanged(sectorID, ticketID int64) Event {
	return Event{Type: TypeTicket, SectorID: sectorID, TicketID: ticketID}
}

// ConnectionChanged reports a new connection status of the sector number.
func ConnectionChanged(sectorID int64) Event {
	return Event{Type: TypeConnection, SectorID: sectorID}
}
