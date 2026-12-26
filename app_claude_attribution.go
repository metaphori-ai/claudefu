package main

import (
	"bytes"
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
)

// =============================================================================
// CLAUDE ATTRIBUTION SETTINGS (Bound to frontend)
// =============================================================================
//
// Claude Code's `attribution` setting controls the text appended to commits
// and PR descriptions. It is valid in any settings file; precedence is
// local > shared project > user. Each sub-key has THREE states that matter:
//
//	absent  → inherit from a lower-precedence file (or Claude Code's default)
//	""      → hide the attribution
//	"text"  → use this text
//
// so the fields are pointers: nil means "not set in this file".

// ClaudeAttribution is the `attribution` object of one settings file.
type ClaudeAttribution struct {
	Commit     *string `json:"commit"`
	PR         *string `json:"pr"`
	SessionURL *bool   `json:"sessionUrl"`
}

// ClaudeAttributionInfo is the attribution set at each scope the agent reads.
// Local is editable from the Permissions dialog; Project and Global are shown
// so the user can see what a local override replaces.
type ClaudeAttributionInfo struct {
	Local   ClaudeAttribution `json:"local"`   // {folder}/.claude/settings.local.json
	Project ClaudeAttribution `json:"project"` // {folder}/.claude/settings.json
	Global  ClaudeAttribution `json:"global"`  // ~/.claude/settings.json
}

// GetClaudeAttribution reads the attribution setting at local, project and user scope.
func (a *App) GetClaudeAttribution(folder string) (ClaudeAttributionInfo, error) {
	if folder == "" {
		return ClaudeAttributionInfo{}, fmt.Errorf("folder is required")
	}

	var info ClaudeAttributionInfo
	var err error
	if info.Local, err = readAttribution(filepath.Join(folder, ".claude", "settings.local.json")); err != nil {
		return info, err
	}
	// Project and user files are display-only: a problem there must not block
	// editing the local override.
	info.Project, _ = readAttribution(filepath.Join(folder, ".claude", "settings.json"))
	if home, homeErr := os.UserHomeDir(); homeErr == nil {
		info.Global, _ = readAttribution(filepath.Join(home, ".claude", "settings.json"))
	}
	return info, nil
}

// SaveClaudeAttribution writes the attribution override to
// {folder}/.claude/settings.local.json, preserving every other key. Fields
// left nil are omitted; when all three are nil the `attribution` key is
// removed so the agent inherits again.
func (a *App) SaveClaudeAttribution(folder string, attr ClaudeAttribution) error {
	if folder == "" {
		return fmt.Errorf("folder is required")
	}

	claudeDir := filepath.Join(folder, ".claude")
	settingsPath := filepath.Join(claudeDir, "settings.local.json")

	settings := make(map[string]any)
	data, err := os.ReadFile(settingsPath)
	switch {
	case err == nil:
		if err := json.Unmarshal(data, &settings); err != nil {
			return fmt.Errorf("failed to parse settings: %w", err)
		}
	case os.IsNotExist(err):
		if err := os.MkdirAll(claudeDir, 0755); err != nil {
			return fmt.Errorf("failed to create .claude directory: %w", err)
		}
	default:
		return fmt.Errorf("failed to read settings: %w", err)
	}

	attribution := make(map[string]any)
	if attr.Commit != nil {
		attribution["commit"] = *attr.Commit
	}
	if attr.PR != nil {
		attribution["pr"] = *attr.PR
	}
	if attr.SessionURL != nil {
		attribution["sessionUrl"] = *attr.SessionURL
	}
	if len(attribution) == 0 {
		delete(settings, "attribution")
	} else {
		settings["attribution"] = attribution
	}

	// Encoder with HTML escaping off: attribution text routinely holds
	// "Name <email>" and json.Marshal would write it as \u003c…\u003e.
	var buf bytes.Buffer
	enc := json.NewEncoder(&buf)
	enc.SetEscapeHTML(false)
	enc.SetIndent("", "  ")
	if err := enc.Encode(settings); err != nil {
		return fmt.Errorf("failed to marshal settings: %w", err)
	}
	if err := os.WriteFile(settingsPath, buf.Bytes(), 0644); err != nil {
		return fmt.Errorf("failed to write settings: %w", err)
	}
	return nil
}

// readAttribution reads the `attribution` key of one settings file. A missing
// file or missing key yields the zero value (everything inherited).
func readAttribution(path string) (ClaudeAttribution, error) {
	var attr ClaudeAttribution

	data, err := os.ReadFile(path)
	if err != nil {
		if os.IsNotExist(err) {
			return attr, nil
		}
		return attr, fmt.Errorf("failed to read settings: %w", err)
	}

	var settings map[string]any
	if err := json.Unmarshal(data, &settings); err != nil {
		return attr, fmt.Errorf("failed to parse settings: %w", err)
	}

	switch raw := settings["attribution"].(type) {
	case map[string]any:
		if s, ok := raw["commit"].(string); ok {
			attr.Commit = &s
		}
		if s, ok := raw["pr"].(string); ok {
			attr.PR = &s
		}
		if b, ok := raw["sessionUrl"].(bool); ok {
			attr.SessionURL = &b
		}
	case bool:
		// `"attribution": false` (Claude Code 2.1.281+) turns off all three.
		if !raw {
			empty, off := "", false
			attr.Commit, attr.PR, attr.SessionURL = &empty, &empty, &off
		}
	}
	return attr, nil
}
