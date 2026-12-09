package directory

import (
	"regexp"
	"strings"
)

var cnpjFormatting = strings.NewReplacer(" ", "", ".", "", "/", "", "-", "")

var cnpjPattern = regexp.MustCompile(`^[0-9A-Z]{12}[0-9]{2}$`)

func NormalizeCNPJ(raw string) (string, error) {
	cnpj := strings.ToUpper(cnpjFormatting.Replace(raw))
	if !cnpjPattern.MatchString(cnpj) || strings.Count(cnpj, cnpj[:1]) == len(cnpj) {
		return "", ErrInvalidCNPJ
	}
	if cnpjCheckDigit(cnpj[:12]) != cnpj[12] || cnpjCheckDigit(cnpj[:13]) != cnpj[13] {
		return "", ErrInvalidCNPJ
	}
	return cnpj, nil
}

func cnpjCheckDigit(prefix string) byte {
	sum, weight := 0, 2
	for i := len(prefix) - 1; i >= 0; i-- {
		sum += int(prefix[i]-'0') * weight
		weight++
		if weight > 9 {
			weight = 2
		}
	}
	rest := sum % 11
	if rest < 2 {
		return '0'
	}
	return byte('0' + 11 - rest)
}
