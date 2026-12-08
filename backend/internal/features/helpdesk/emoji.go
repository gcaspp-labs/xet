package helpdesk

import (
	_ "embed"
	"fmt"
	"strconv"
	"strings"
	"sync"
	"unicode/utf8"
)

const maxEmojiBytes = 64

//go:embed emoji_catalog.txt
var emojiCatalogFile string

var emojiCatalog = sync.OnceValue(func() map[string]struct{} {
	set := map[string]struct{}{}
	for _, line := range strings.Split(emojiCatalogFile, "\n") {
		line = strings.TrimSpace(line)
		if line == "" || strings.HasPrefix(line, "#") {
			continue
		}
		var emoji strings.Builder
		for _, hex := range strings.Fields(line) {
			code, err := strconv.ParseInt(hex, 16, 32)
			if err != nil {
				panic(fmt.Sprintf("emoji_catalog.txt: bad code point %q: %v", hex, err))
			}
			emoji.WriteRune(rune(code))
		}
		set[emoji.String()] = struct{}{}
	}
	return set
})

func isSingleEmoji(s string) bool {
	if s == "" || len(s) > maxEmojiBytes || !utf8.ValidString(s) {
		return false
	}
	_, ok := emojiCatalog()[s]
	return ok
}
