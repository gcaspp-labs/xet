package helpdesk

type Event struct {
	Type     string `json:"type"`
	SectorID int64  `json:"sectorId"`
	TicketID int64  `json:"ticketId,omitempty"`
}

func (e Event) Sector() int64 { return e.SectorID }

const (
	TypeTicket     = "ticket"
	TypeConnection = "connection"
)

func TicketChanged(sectorID, ticketID int64) Event {
	return Event{Type: TypeTicket, SectorID: sectorID, TicketID: ticketID}
}

func ConnectionChanged(sectorID int64) Event {
	return Event{Type: TypeConnection, SectorID: sectorID}
}
