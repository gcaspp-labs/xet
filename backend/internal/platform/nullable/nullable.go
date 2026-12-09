package nullable

import "strings"

func String(text string) *string {
	if text == "" {
		return nil
	}
	return &text
}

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
