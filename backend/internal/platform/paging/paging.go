package paging

import (
	"net/http"
	"slices"
	"strconv"
)

const PageSize = 20

type Request struct {
	Page       int
	Sort       string
	Descending bool
}

func Parse(r *http.Request, allowed []string, defaultSort string, defaultDescending bool) Request {
	q := r.URL.Query()
	req := Request{Page: 1, Sort: defaultSort, Descending: defaultDescending}
	if page, err := strconv.Atoi(q.Get("page")); err == nil && page > 1 {
		req.Page = page
	}
	sort := q.Get("sort")
	if sort == "" || slices.Contains(allowed, sort) {
		if sort != "" {
			req.Sort = sort
		}
		switch q.Get("direction") {
		case "asc":
			req.Descending = false
		case "desc":
			req.Descending = true
		}
	}
	return req
}

func (p Request) Clamp(total int64) Request {
	last := max(1, int((total+PageSize-1)/PageSize))
	p.Page = min(p.Page, last)
	return p
}

func (p Request) Offset() int32 {
	return int32((p.Page - 1) * PageSize) //nolint:gosec // the page is clamped to the items of a table
}

type Page[T any] struct {
	Items    []T   `json:"items"`
	Total    int64 `json:"total"`
	Page     int   `json:"page"`
	PageSize int   `json:"pageSize"`
}

func NewPage[T any](items []T, total int64, req Request) Page[T] {
	if items == nil {
		items = []T{}
	}
	return Page[T]{Items: items, Total: total, Page: req.Page, PageSize: PageSize}
}
