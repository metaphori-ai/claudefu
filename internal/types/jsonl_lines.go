package types

import (
	"bufio"
	"io"
	"strings"
)

// ForEachJSONLLine calls fn for every line of r (line terminator stripped),
// including empty lines and a final unterminated line.
//
// Unlike bufio.Scanner it has NO maximum line length. Session JSONL lines are
// unbounded in practice: Claude Code 2.1.321 writes "api-request-shape" events
// that carry the whole request (9.7MB observed), and a Scanner with a fixed cap
// fails the entire read with "token too long" the moment one line exceeds it.
func ForEachJSONLLine(r io.Reader, fn func(line string)) error {
	br := bufio.NewReaderSize(r, 256*1024)
	for {
		line, err := br.ReadString('\n')
		if len(line) > 0 {
			fn(strings.TrimRight(line, "\r\n"))
		}
		if err == io.EOF {
			return nil
		}
		if err != nil {
			return err
		}
	}
}
