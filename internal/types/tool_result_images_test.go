package types

import (
	"encoding/json"
	"testing"
)

func toolResultBlock(t *testing.T, raw string) *ContentBlock {
	t.Helper()
	var m map[string]any
	if err := json.Unmarshal([]byte(raw), &m); err != nil {
		t.Fatal(err)
	}
	return extractContentBlock(m)
}

func TestToolResultImages(t *testing.T) {
	// Read on an image file: array content holding only an image block.
	b := toolResultBlock(t, `{"type":"tool_result","tool_use_id":"toolu_1","content":[
		{"type":"image","source":{"type":"base64","media_type":"image/png","data":"QUJD"}}]}`)
	if b == nil || len(b.Images) != 1 {
		t.Fatalf("want 1 image, got %+v", b)
	}
	if b.Images[0].MediaType != "image/png" || b.Images[0].Data != "QUJD" {
		t.Errorf("image source not preserved: %+v", b.Images[0])
	}
	if b.Content != "" {
		t.Errorf("content should stay text-only, got %q", b.Content)
	}

	// Mixed text + image keeps both.
	b = toolResultBlock(t, `{"type":"tool_result","tool_use_id":"toolu_2","content":[
		{"type":"text","text":"caption"},
		{"type":"image","source":{"type":"base64","media_type":"image/jpeg","data":"REVG"}}]}`)
	if b.Content != "caption" || len(b.Images) != 1 {
		t.Errorf("mixed result: content=%q images=%d", b.Content, len(b.Images))
	}

	// Plain string result has no images.
	b = toolResultBlock(t, `{"type":"tool_result","tool_use_id":"toolu_3","content":"hello"}`)
	if b.Content != "hello" || b.Images != nil {
		t.Errorf("string result: content=%q images=%v", b.Content, b.Images)
	}
}
