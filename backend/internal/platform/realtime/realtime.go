// Package realtime delivers notices of changes to the open panels. Events
// only say what changed; the panel reloads the data through the API, which
// keeps the permission checks in one place.
//
// The platform does not know the events: the feature that publishes one
// defines its type and JSON, and the hub only routes it to the subscribers of
// the sector.
package realtime

import "sync"

// Queue size of each subscriber; a subscriber that falls this far behind is
// dropped and reloads everything when it reconnects.
const queueSize = 64

// Event is a notice about a sector, published after the transaction commits.
// The feature that publishes it defines the fields and the JSON the panel
// receives.
type Event interface {
	// Sector returns the sector the notice belongs to, the one the subscribers
	// are filtered by.
	Sector() int64
}

// Subscriber receives the events of the sectors it can access.
type Subscriber struct {
	canAccess func(sectorID int64) bool
	events    chan Event
	dropped   chan struct{}
}

// Events delivers the events in the order they were published.
func (s *Subscriber) Events() <-chan Event { return s.events }

// Dropped is closed when the subscriber fell behind and lost events.
func (s *Subscriber) Dropped() <-chan struct{} { return s.dropped }

// Hub holds the subscribers of the open connections.
type Hub struct {
	mu          sync.Mutex
	subscribers map[*Subscriber]struct{}
}

func NewHub() *Hub {
	return &Hub{subscribers: map[*Subscriber]struct{}{}}
}

// Subscribe registers a subscriber filtered by canAccess, which reports the
// sectors the user may see.
func (h *Hub) Subscribe(canAccess func(sectorID int64) bool) *Subscriber {
	s := &Subscriber{canAccess: canAccess, events: make(chan Event, queueSize), dropped: make(chan struct{})}
	h.mu.Lock()
	h.subscribers[s] = struct{}{}
	h.mu.Unlock()
	return s
}

func (h *Hub) Unsubscribe(s *Subscriber) {
	h.mu.Lock()
	delete(h.subscribers, s)
	h.mu.Unlock()
}

// Publish sends the event to the subscribers that can access its sector,
// without blocking: a subscriber with a full queue is dropped.
func (h *Hub) Publish(ev Event) {
	h.mu.Lock()
	defer h.mu.Unlock()
	for s := range h.subscribers {
		if !s.canAccess(ev.Sector()) {
			continue
		}
		select {
		case s.events <- ev:
		default:
			delete(h.subscribers, s)
			close(s.dropped)
		}
	}
}
