package audit

import (
	"encoding/json"
	"fmt"
)

type Change struct {
	From any `json:"from"`
	To   any `json:"to"`
}

type Changes map[string]Change

func (c Changes) Set(field string, from, to any) {
	from, to = deref(from), deref(to)
	if from == to {
		return
	}
	c[field] = Change{From: from, To: to}
}

func (c Changes) Empty() bool {
	return len(c) == 0
}

func (c Changes) JSON() ([]byte, error) {
	b, err := json.Marshal(c)
	if err != nil {
		return nil, fmt.Errorf("encode audit changes: %w", err)
	}
	return b, nil
}

func deref(v any) any {
	switch p := v.(type) {
	case *int64:
		if p == nil {
			return nil
		}
		return *p
	case *string:
		if p == nil {
			return nil
		}
		return *p
	default:
		return v
	}
}
