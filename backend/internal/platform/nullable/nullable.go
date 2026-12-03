// Package nullable is the rule every module shares for an optional text: an
// empty text is an absent field, not an empty string.
package nullable

import "strings"

// String turns an empty text into a null field: the response carries null
// instead of "", and the database stores NULL instead of the empty string.
func String(text string) *string {
	if text == "" {
		return nil
	}
	return &text
}

// Trimmed applies the rule shared by the optional legacy (de-para) texts: the
// text is trimmed, an empty text is absent (null), and a text with only
// whitespace is refused with blank. The caller passes the error of its field;
// the database repeats the rule in a check constraint.
func Trimmed(text string, blank error) (*string, error) {
	if text == "" {
		return nil, nil
	}
	text = strings.TrimSpace(text)
	if text == "" {
		return nil, blank
	}
	return &text, nil
}
