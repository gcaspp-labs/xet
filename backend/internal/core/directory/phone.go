package directory

import (
	"cmp"
	"context"
	"fmt"
	"regexp"
	"slices"
	"strings"

	"github.com/gcaspp-labs/xet/backend/internal/db"
)

var phonePattern = regexp.MustCompile(`^[0-9]{10,15}$`)

func ValidPhone(phone string) bool {
	return phonePattern.MatchString(phone)
}

var phoneFormatting = strings.NewReplacer(" ", "", "(", "", ")", "", "-", "", "+", "", ".", "")

func PhoneVariants(phone string) []string {
	variants := []string{phone}
	if len(phone) < 5 || phone[:2] != "55" {
		return variants
	}
	switch {
	case len(phone) == 13 && phone[4] == '9':
		variants = append(variants, phone[:4]+phone[5:])
	case len(phone) == 12 && phone[4] >= '6':
		variants = append(variants, phone[:4]+"9"+phone[4:])
	}
	return variants
}

func LockPhone(ctx context.Context, q *db.Queries, phone string) error {
	if err := q.LockContactPhone(ctx, PhoneKey(phone)); err != nil {
		return fmt.Errorf("lock phone: %w", err)
	}
	return nil
}

func PhoneKey(phone string) string {
	return slices.MinFunc(PhoneVariants(phone), func(a, b string) int { return cmp.Compare(len(a), len(b)) })
}
