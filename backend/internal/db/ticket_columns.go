package db

func AsTicket(row Ticket, err error) (Ticket, error) {
	return row, err
}

func AsTickets(rows []Ticket, err error) ([]Ticket, error) {
	return rows, err
}
