// Package nullable is the rule every module shares for an optional text: an
// empty text is an absent field, not an empty string.
package nullable

// String turns an empty text into a null field: the response carries null
// instead of "", and the database stores NULL instead of the empty string.
func String(text string) *string {
	if text == "" {
		return nil
	}
	return &text
}
