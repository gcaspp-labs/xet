package directory

import (
	"strings"
)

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
