package paging

import (
	"net/http"
	"slices"
	"strconv"
)

const PageSize = 20

// PageSizes are the sizes a list route may offer to the client.
var PageSizes = []int{10, 20, 50, 100}

type Request struct {
	Page       int
	PageSize   int
	Sort       string
	Descending bool
}

func Parse(r *http.Request, allowedSorts []string, allowedPageSizes []int, defaultPageSize int, defaultSort string, defaultDescending bool) (Request, bool) {
	if defaultPageSize <= 0 {
		defaultPageSize = PageSize
	}
	q := r.URL.Query()
	req := Request{Page: 1, PageSize: defaultPageSize, Sort: defaultSort, Descending: defaultDescending}
	if page, err := strconv.Atoi(q.Get("page")); err == nil && page > 1 {
		req.Page = page
	}
	if raw := q.Get("pageSize"); raw != "" && len(allowedPageSizes) > 0 {
		size, err := strconv.Atoi(raw)
		if err != nil || !slices.Contains(allowedPageSizes, size) {
			return req, false
		}
		req.PageSize = size
	}
	sort := q.Get("sort")
	if sort == "" || slices.Contains(allowedSorts, sort) {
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
	return req, true
}

// ParseDefault is for list routes that don't let the client choose the page size.
func ParseDefault(r *http.Request, allowedSorts []string, defaultSort string, defaultDescending bool) Request {
	req, _ := Parse(r, allowedSorts, nil, PageSize, defaultSort, defaultDescending)
	return req
}

func (p Request) Size() int {
	if p.PageSize > 0 {
		return p.PageSize
	}
	return PageSize
}

func (p Request) Clamp(total int64) Request {
	last := max(1, int((total+int64(p.Size())-1)/int64(p.Size())))
	p.Page = min(p.Page, last)
	return p
}

func (p Request) Offset() int32 {
	return int32((p.Page - 1) * p.Size()) //nolint:gosec // the page is clamped to the items of a table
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
	return Page[T]{Items: items, Total: total, Page: req.Page, PageSize: req.Size()}
}
