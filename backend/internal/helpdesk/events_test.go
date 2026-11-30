package helpdesk_test

import (
	"encoding/json"
	"testing"

	"github.com/gcaspp-labs/xet/backend/internal/helpdesk"
)

// TestEventJSON fixes the JSON the panel receives on the WebSocket. The event
// types are defined by the feature, but the protocol stays the same
// (docs/architecture.md, Tempo real): the same fields and the same "type"
// values as before the move to internal/platform.
func TestEventJSON(t *testing.T) {
	tests := []struct {
		name  string
		event helpdesk.Event
		want  string
	}{
		{"chamado", helpdesk.TicketChanged(1, 10), `{"type":"ticket","sectorId":1,"ticketId":10}`},
		{"conexão", helpdesk.ConnectionChanged(1), `{"type":"connection","sectorId":1}`},
	}
	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			got, err := json.Marshal(test.event)
			if err != nil {
				t.Fatal(err)
			}
			if string(got) != test.want {
				t.Errorf("evento = %s; quer %s", got, test.want)
			}
		})
	}
}
