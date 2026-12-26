package main

import (
	"encoding/json"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func strPtr(s string) *string { return &s }

func TestClaudeAttributionRoundTrip(t *testing.T) {
	folder := t.TempDir()
	settingsPath := filepath.Join(folder, ".claude", "settings.local.json")
	if err := os.MkdirAll(filepath.Dir(settingsPath), 0755); err != nil {
		t.Fatal(err)
	}
	// Existing unrelated content must survive every save.
	if err := os.WriteFile(settingsPath, []byte(`{"permissions":{"allow":["Read"]},"env":{"A":"1"}}`), 0644); err != nil {
		t.Fatal(err)
	}

	a := &App{}

	// Custom commit text, hidden PR text, sessionUrl left to inherit.
	commit := "Authored by Someone <someone@example.com>"
	if err := a.SaveClaudeAttribution(folder, ClaudeAttribution{Commit: &commit, PR: strPtr("")}); err != nil {
		t.Fatal(err)
	}

	raw, _ := os.ReadFile(settingsPath)
	if !strings.Contains(string(raw), "<someone@example.com>") {
		t.Errorf("angle brackets should be written literally, got: %s", raw)
	}

	var settings map[string]any
	if err := json.Unmarshal(raw, &settings); err != nil {
		t.Fatalf("file is not valid JSON: %v", err)
	}
	if _, ok := settings["permissions"]; !ok {
		t.Error("permissions key was lost")
	}
	if _, ok := settings["env"]; !ok {
		t.Error("env key was lost")
	}
	attrMap := settings["attribution"].(map[string]any)
	if _, ok := attrMap["sessionUrl"]; ok {
		t.Error("inherited sessionUrl must be omitted, not written")
	}

	info, err := a.GetClaudeAttribution(folder)
	if err != nil {
		t.Fatal(err)
	}
	if info.Local.Commit == nil || *info.Local.Commit != commit {
		t.Errorf("commit not round-tripped: %v", info.Local.Commit)
	}
	if info.Local.PR == nil || *info.Local.PR != "" {
		t.Errorf("empty-string PR (hide) must stay distinct from unset: %v", info.Local.PR)
	}
	if info.Local.SessionURL != nil {
		t.Errorf("sessionUrl should be unset, got %v", *info.Local.SessionURL)
	}

	// Clearing every field removes the key so the agent inherits again.
	if err := a.SaveClaudeAttribution(folder, ClaudeAttribution{}); err != nil {
		t.Fatal(err)
	}
	raw, _ = os.ReadFile(settingsPath)
	settings = nil
	_ = json.Unmarshal(raw, &settings)
	if _, ok := settings["attribution"]; ok {
		t.Error("attribution key should be removed when nothing is overridden")
	}
	if _, ok := settings["permissions"]; !ok {
		t.Error("permissions key was lost on clear")
	}
}

func TestReadAttributionFalseForm(t *testing.T) {
	path := filepath.Join(t.TempDir(), "settings.json")
	if err := os.WriteFile(path, []byte(`{"attribution": false}`), 0644); err != nil {
		t.Fatal(err)
	}
	attr, err := readAttribution(path)
	if err != nil {
		t.Fatal(err)
	}
	if attr.Commit == nil || *attr.Commit != "" || attr.PR == nil || *attr.PR != "" ||
		attr.SessionURL == nil || *attr.SessionURL {
		t.Errorf("false form should read as all three off: %+v", attr)
	}

	// Missing file → everything inherited, no error.
	attr, err = readAttribution(filepath.Join(t.TempDir(), "nope.json"))
	if err != nil || attr.Commit != nil || attr.PR != nil || attr.SessionURL != nil {
		t.Errorf("missing file: attr=%+v err=%v", attr, err)
	}
}
