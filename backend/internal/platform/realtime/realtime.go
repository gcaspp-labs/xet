package realtime

import "sync"

const queueSize = 64

type Event interface {
	Sector() int64
}

type Subscriber struct {
	canAccess func(sectorID int64) bool
	events    chan Event
	dropped   chan struct{}
}

func (s *Subscriber) Events() <-chan Event { return s.events }

func (s *Subscriber) Dropped() <-chan struct{} { return s.dropped }

type Hub struct {
	mu          sync.Mutex
	subscribers map[*Subscriber]struct{}
}

func NewHub() *Hub {
	return &Hub{subscribers: map[*Subscriber]struct{}{}}
}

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
