package directory

import (
	"strings"
)

// searchPatterns builds the LIKE patterns of a search: the name pattern
// matches anywhere in the name; the phone and CNPJ patterns are set only
// when the query, without formatting, could be part of a phone or a CNPJ.
type searchPatterns struct {
	name, phone, cnpj string
}

func newSearchPatterns(query string) searchPatterns {
	query = strings.TrimSpace(query)
	if query == "" {
		return searchPatterns{}
	}
	p := searchPatterns{name: "%" + escapeLike(query) + "%"}
	if digits := phoneFormatting.Replace(query); isDigits(digits) {
		p.phone = "%" + digits + "%"
	}
	p.cnpj = cnpjSearchPattern(query)
	return p
}

// cnpjSearchPattern returns the LIKE pattern that matches the word as part of a
// CNPJ, or an empty string when the word cannot be one. A CNPJ fragment has at
// least one digit, so plain words do not match the letters of alphanumeric
// CNPJs.
func cnpjSearchPattern(word string) string {
	fragment := strings.ToUpper(cnpjFormatting.Replace(word))
	if !isCNPJFragment(fragment) {
		return ""
	}
	return "%" + fragment + "%"
}

func escapeLike(s string) string {
	return strings.NewReplacer(`\`, `\\`, `%`, `\%`, `_`, `\_`).Replace(s)
}

// organizationSearchPatterns holds the patterns of the organization search, one
// entry per word of the query, in order: the name pattern matches anywhere in
// the name of the organization or of its municipality; the CNPJ pattern is set
// only when the word, without formatting, could be part of a CNPJ. A word has
// to match in at least one of them, and the order of the words doesn't matter.
type organizationSearchPatterns struct {
	names, cnpjs []string
}

func newOrganizationSearchPatterns(query string) organizationSearchPatterns {
	words := strings.Fields(query)
	p := organizationSearchPatterns{names: make([]string, 0, len(words)), cnpjs: make([]string, 0, len(words))}
	for _, word := range words {
		p.names = append(p.names, "%"+escapeLike(word)+"%")
		p.cnpjs = append(p.cnpjs, cnpjSearchPattern(word))
	}
	return p
}

func isDigits(s string) bool {
	if s == "" {
		return false
	}
	for _, r := range s {
		if r < '0' || r > '9' {
			return false
		}
	}
	return true
}

func isCNPJFragment(s string) bool {
	hasDigit := false
	for _, r := range s {
		switch {
		case r >= '0' && r <= '9':
			hasDigit = true
		case r >= 'A' && r <= 'Z':
		default:
			return false
		}
	}
	return hasDigit
}
