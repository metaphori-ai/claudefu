# Changelog

All notable changes to ClaudeFu will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.5.82] - 2026-12-27

### Added
- **Agent finder (CMD-F)** (`frontend/src/components/AgentFinderDialog.tsx`, `frontend/src/utils/fuzzyMatch.ts`, `frontend/src/hooks/useKeyboardShortcuts.ts`, `frontend/src/App.tsx`) — a dialog for jumping to any agent in workspaces with more agents than CMD-1..9 can reach. Typing filters by letters matched in order, case-insensitive: `ja` finds `yojana`, `ta-` lists every `ta-*` agent, `bff` finds `ss-bff` and `ta-bff`. Results rank prefix matches first, then contiguous substrings (earlier position first), then scattered-letter matches (tighter span first); ties keep sidebar order. Matched letters are highlighted. The first nine results are numbered and a bare digit 1–9 closes the dialog and selects that agent; Enter selects the highlighted row, ↑/↓ move, Esc closes. With nothing typed the list is every agent in sidebar order, so 1–9 agree with CMD-1..9. Because bare digits select, a digit cannot be typed into the search.

## [0.5.81] - 2026-12-26

### Added
- **Attribution tab in the Permissions dialog** (`app_claude_attribution.go`, `frontend/src/components/permissions/AttributionTabContent.tsx`, `frontend/src/components/PermissionsDialog.tsx`) — a fourth tab, after Experimental, that edits Claude Code's `attribution` setting in the agent's `.claude/settings.local.json`, overriding project and global settings for that agent. Commit and Pull request each offer Inherit / Custom / Hidden; Session link offers Inherit / Include / Omit. The three states are kept distinct end to end (Go pointer fields, `undefined` vs `''` in the tab): Inherit writes nothing, Hidden writes `""`, and with all three on Inherit the `attribution` key is removed. Inherit shows the value that applies instead — project `.claude/settings.json`, then `~/.claude/settings.json`, then Claude Code's default — and Custom starts from that text. New bound methods `GetClaudeAttribution(folder)` (local, project and global scopes) and `SaveClaudeAttribution(folder, attr)`; saves preserve every other key and write `Name <email>` with literal angle brackets. `"attribution": false` (Claude Code 2.1.281+) is read as all three off. Save on the Attribution tab writes only attribution; on other tabs it saves permissions, then any pending attribution edit.
- **Tests** (`app_claude_attribution_test.go`) — round trip preserving unrelated keys, empty string kept distinct from unset, key removal when nothing is overridden, the `false` form, and a missing file.

## [0.5.80] - 2026-12-24

### Fixed
- **Image results from Read show in the tool detail pane** (`internal/types/types.go`, `internal/types/convert.go`, `frontend/src/components/ToolDetailPane.tsx`) — reading an image file stores the tool result as an `image` block rather than text. `extractToolResultContent` kept only text items, so the image was dropped in Go and the Result section showed `(empty)`. Tool-result content blocks now carry an `images` list (`[]ImageSource`) next to the text `content`, which stays text-only so the permission-failure check, subagent-ID match and line counts are unaffected. The pane renders each image scaled to fit, never wider than the pane and never taller than 70% of the window; text still shows when present and `(empty)` only when there is neither. Image data now reaches the webview where it was previously discarded, so sessions with many screenshot reads hold more memory.

### Changed
- **Tool chip says `Image` for image results** (`frontend/src/components/ToolCallBlock.tsx`) — was `Done`.

### Added
- **Tests** (`internal/types/tool_result_images_test.go`) — image-only, text-plus-image, and plain string tool results.

## [0.5.79] - 2026-12-22

### Added
- **Claude Opus 5.6 and Claude Sonnet 5.6 in the model picker** (`frontend/src/components/chat/modelCatalog.ts`) — added `claude-opus-5-6` ($4/$20) and `claude-sonnet-5-6` ($2/$10), both released 2026-12-21, at the top of their blocks. Each is a single `contextOneMillion: true` entry with no `[1m]` row: 1M context natively, 128K output, always-on adaptive thinking, full five-level effort incl. `xhigh`, effort default `medium` (Sonnet 5.5's API default was `high`, so an auto-effort session on `sonnet` now runs shallower). Both require Claude Code 2.1.354+. Added first in `ENV_OPUS_MODEL_OPTIONS` / `ENV_SONNET_MODEL_OPTIONS`. Opus 5.5 and Sonnet 5.5 relabeled as previous generation. No backend change — model strings pass to `--model` verbatim.

### Changed
- **Aliases track Claude Code 2.1.354** — `opus`, `best`, `opus[1m]` and Empty/Default now describe Opus 5.6; `sonnet` and `sonnet[1m]` describe Sonnet 5.6. `haiku` (Haiku 5.5) and `fable` (Fable 5.2) are unchanged.
- **`opusplan` is 1M with full effort** — the alias now resolves to Opus 5.6 for plan mode and Sonnet 5.6 for execution, both 1M-native with five effort levels, so `opusplan` and `opusplan[1m]` moved from `EFFORT_46` to `EFFORT_FULL` and `opusplan` gained `contextOneMillion: true`. The `ctx` chip previously sized `opusplan` at 200K and the EffortSelector hid `xhigh`.

## [0.5.78] - 2026-12-04

### Fixed
- **Sessions with a very long JSONL line load again** (`internal/types/jsonl_lines.go`, `internal/workspace/workspace.go`) — opening a session failed with `Failed to load conversation: bufio.Scanner: token too long` when any single line exceeded the scanner's 8MB cap. Claude Code 2.1.321 writes `api-request-shape` metadata events that carry the whole request; one observed line was 9.7MB. New `types.ForEachJSONLLine` reads lines with no length cap and replaces every capped scanner over session files: the conversation loader, the session preview/counter (which ignored the error and silently under-counted turns and messages), the watcher's initial load and live delta read (`internal/watcher/watcher.go` — an oversized line dropped every later message in that batch), the subagent reader (`internal/watcher/subagent.go`, was capped at 1MB), and the two tool-use lookups used by plan review (`internal/workspace/jsonl_patch.go`).
- **Endless session-name fetch loop pinned the webview at ~136% CPU** (`frontend/src/context/WorkspaceContext.tsx`) — a Sidebar effect re-fetches session names while the selected session has no custom name, and depends on `sessionNames`. The reducer stored a new Map on every fetch, re-triggering the effect: fetch, set state, re-render the whole app, repeat. Each pass re-rendered the full transcript, so typing lagged more the longer the session. `SET_ALL_SESSION_NAMES` now returns the existing state when the names are unchanged. Measured in `wails dev`: webview ~136% → 1–3% CPU, Go backend ~17% → under 1%.

### Changed
- **Transcript rows no longer re-render on unrelated updates** (`frontend/src/components/chat/MessageRow.tsx`, `MessageList.tsx`, `ChatView.tsx`, new `frontend/src/hooks/useStableCallback.ts`) — `MessageRow` and `MessageList` are memoized; a row re-renders only when its own message, its own tool results/pending question, or its flags change. Handlers passed to the list keep a stable identity. `MessageRow`'s `onDeleteTurn` prop is replaced by `canDelete` + `onDeleteFromMessage`.
- **Message cache capped at 8 sessions** (`frontend/src/context/MessagesContext.tsx`) — previously every session ever opened stayed in memory with its full transcript and kept growing from background events. The least recently loaded sessions are evicted and reload from disk when revisited.
- **Fewer no-op renders** — `SET_UNREAD_TOTAL` returns the existing state when the value is unchanged (`SessionContext.tsx`); scroll debug info updates only while the Ctrl+D overlay is open (`useScrollManagement.ts`); the prompt textarea adjusts its height once per keystroke instead of twice (`InputArea.tsx`).

## [0.5.77] - 2026-11-13

### Fixed
- **An org-blocked OAuth key no longer fails every new session** (`internal/oauthkeys/manager.go`, `app_claude.go`) — a key whose organization has disabled Claude Code returns `403 "Your organization has disabled Claude subscription access for Claude Code"`. That is neither a 429 nor a 5xx, so the send loop broke out without benching the key or rotating; because the pool sorts by nearest weekly reset, the blocked key was picked first for every new session until it was unchecked by hand. Diagnosed from the rotation log: the 403 came from a key that was *in* rotation (the picker never selected a disabled key) — the subscription is live, the org admin setting blocks Claude Code specifically, so the key still read "available". `ParseLimitInfo` now recognises this as a new `access` limit type, matched on the message text and **not** on bare status 403, so an unrelated 403 (permission error, proxy block) can never bench a key. The key is benched in the weekly slot until its next configured weekly reset (survives session windows, re-probed weekly) and rotation moves to the next candidate. Unlike a 429, the prompt was never accepted, so the failed JSONL entry is pruned and the **original message and attachments** are re-sent on the next key rather than the auto-continue prompt. A pinned key is still benched and logged but never auto-rotated. The app-layer limit log line now leads with the real status (was hardcoded `429`).
- **Toast and Settings badge for the access block** (`frontend/src/components/GlobalSettingsDialog.tsx`) — the rotation toast says the key is blocked by its organization and points to Settings → OAuth Keys; the OAuth Keys tab shows a red `403 {until}` badge in place of the weekly `W` badge, clearable with ✕. The all-limited summary labels it `org-blocked (403)`.

### Changed
- **Key picker lists only enabled keys** (`frontend/src/components/chat/KeySelector.tsx`) — keys with Rotate unchecked in Settings are no longer offered in the dropdown (previously shown with a `manual` tag and selectable, which made it easy to pin a cancelled account). The selector hides entirely when no key is enabled. One exception: the currently pinned key stays listed, tagged `disabled`, even if it was unchecked afterwards, so the trigger label resolves and the pin stays visible and undoable.

### Added
- **Tests** (`internal/oauthkeys/manager_test.go`) — the org-disabled message parses as `access` with no reset clock; a bare 403 is not a limit; an access bench lands in the weekly slot only, at roughly the next weekly reset; `SelectNextAfterLimit` and a brand-new session both skip the blocked key.

## [0.5.76] - 2026-11-09

### Added
- **Claude Fable 5.2 in the model picker** (`frontend/src/components/chat/modelCatalog.ts`) — added `claude-fable-5-2` (released 2026-11-09) at the top of the Fable block: `family: 'fable'`, full five-level effort incl. `xhigh`, always-on adaptive thinking, 1M context on every plan with no `[1m]` suffix (single `contextOneMillion: true` entry, the Fable shape). Successor to Fable 5.1 at a **lower** price — $8/$40 vs $10/$50, cache reads $0.20 — with fast mode available at $16/$80. Claude Code runs it at effort default **`medium`** (Fable 5.1 defaulted to `high`), so an `auto`-effort session runs shallower than the same session on 5.1; Anthropic's guidance is to start at `high` and raise to `xhigh` only where a gain is measured. Fable 5.1 relabeled as previous generation. Picked up automatically by ModelSelector, EffortSelector, the ctx-window chip, and `ENV_ANY_MODEL_OPTIONS`.
- **`fable` alias row** — Claude Code 2.1.321+ ships a native `fable` alias that resolves to Fable 5.2 (Fable 5 on Claude apps gateway sessions). Added to the Aliases group with 1M context and full effort; the catalog comment that said "no `fable` alias" is gone. `best` still tracks `opus` (Opus 5.5), not Fable. No backend change — model strings pass to `--model` verbatim; the 429 limit parser already matches "Fable limit".

## [0.5.75] - 2026-10-08

### Added
- **Claude Haiku 5.5 in the model picker** (`frontend/src/components/chat/modelCatalog.ts`) — added `claude-haiku-5-5` (released 2026-10-07) at the top of the Haiku block: `family: 'haiku'`, full five-level effort incl. `xhigh` (default `medium`), adaptive thinking on by default, 1M context + 128K output, $0.10/$0.50 up to 100K prompt tokens. Per the Claude Code model-config docs, Haiku 5.5 runs the 1M window on every plan with no `[1m]` suffix, so it is a single `contextOneMillion: true` entry with no `[1m]` row (the Fable shape). No dated snapshot ID exists. Added first in `ENV_HAIKU_MODEL_OPTIONS`.
- **Claude Sonnet 5.5 in the model picker** — added `claude-sonnet-5-5` (successor to Sonnet 5 at the same $2/$10; 1M native, 128K output, full five-level effort, default `high`). Same single-entry shape as Haiku 5.5: Claude Code docs state Sonnet 5.5 and Sonnet 5 "always run with the 1M context window. There is no 200K variant, no `[1m]` suffix to select, and no usage credits required on any plan." Added first in `ENV_SONNET_MODEL_OPTIONS`.

### Changed
- **`haiku` alias now has effort + 1M** — Claude Code resolves `haiku` to Haiku 5.5 on the Anthropic API, so the alias row moved from `EFFORT_NONE`/200K to `EFFORT_FULL`/1M; the EffortSelector now renders for it. `sonnet` alias tooltip names Sonnet 5.5; `opus`, `best`, and Empty/Default are marked 1M (all resolve to Opus 5.5).
- **Context-window truth for 1M-native models** — the Opus 5.5/5/4.8/4.7 and Sonnet 5 bare IDs were flagged 200K on the (now incorrect) assumption that Claude Code gated 1M behind `[1m]`; the current docs say Opus 4.7+ and Sonnet 5+ run 1M on every plan without the suffix. Bare IDs now carry `contextOneMillion: true`, which stops the `ctx` chip from reporting a 200K window and firing false `!! exceeds` warnings on these models. The existing `[1m]` rows are **kept** (labeled "Legacy — identical to …") so agent defaults saved with the suffix still resolve to a labeled entry in ModelSelector; Claude Code still accepts the suffix on any full model name. `extraUsage` dropped from `sonnet[1m]` and Sonnet 5 `[1m]` (no usage credits on Sonnet 5+; Sonnet 4.6 `[1m]` keeps its `$` badge). Only Opus 4.6 / Sonnet 4.6 remain plan-gated behind `[1m]`.
- **`getContextWindow` unknown-ID rule** — an unknown ID ending in `[1m]` now resolves to 1M instead of falling through to 200K.
- `EffortSelector.tsx` doc comment no longer claims Haiku has no effort selector. No backend change — model strings pass to `--model` verbatim.

## [0.5.74] - 2026-09-26

### Added
- **`incl` segment in the context chip — CLAUDE.md @-include floor + pending re-injection** (`internal/workspace/jsonl_includes.go`, `app_session.go`, `frontend/src/components/chat/InputArea.tsx`, `ChatView.tsx`) — a new bound method `GetPendingIncludeInjection(agentID, sessionID)` reads the session JSONL, reconstructs the Claude Code CLI's frozen copy of every @-included file (the initial `instructions` attachment, superseded per-file by each later `changed:true` attachment, reset by the post-compaction full set), and diffs each against disk using the CLI's own whitespace-trim normalization. The chip shows `incl 597k` (the floor re-sent after every compaction), a dim `×N` when superseded copies still sit in context, and an orange `+285k pending (3 files)` with a per-file tooltip when includes changed on disk. The `ctx` segment's "left" now subtracts the pending injection (`… left after pending`) and turns red with `!! Yk left − Zk pending — will auto-compact on send` when the send will trip compaction. Refreshed on response completion, session switch, and window focus. Token estimates use the measured 2.35 bytes/token density of SVML/TDA includes.
- **Why this exists** — since Claude Code ~2.1.258 (first seen 2026-09-08 in this fleet's JSONLs) the CLI persists the include set once and replays it byte-identical on every `--resume` for prompt-cache stability, and when an included file's content changes it APPENDS the changed files in full on the next spawn; the old copy is never removed. Measured across sessions from 2.1.260 through 2.1.283: every injection grows context by exactly injected_bytes/2.35 tokens (one 65 KB file edited ten times was appended ten times). Before 2.1.258 the includes were re-read fresh into message one on every spawn — one copy, but a near-total cache bust per send. ClaudeFu spawns a fresh `claude --resume` per message, so every send is a `session_start` diff; the `ctx` chip derives from the last assistant usage and could not see the injection coming. A 551 KB PLAN TDA edited mid-session was costing ~235K tokens per edit and triggering compaction at what the chip showed as "233K left".
- **Tests** (`internal/workspace/jsonl_includes_test.go`, `jsonl_includes_real_test.go`) — unavailable session, unchanged floor, single edited file, baseline advancement + superseded accounting, post-compaction reset, missing file, trailing-newline/CRLF/trailing-space normalization; plus an opt-in real-session check (`CLAUDEFU_REAL_SESSION=<jsonl>` or `/tmp/claudefu_real_session.txt`) verified against a live ta-pramana session (23 files, 597K floor, 0 pending after the 17:01 rebuild).

## [0.5.73] - 2026-09-25

### Added
- **Claude in Chrome toggle in the control row** (`frontend/src/components/chat/ControlButtonsRow.tsx`, `ChatView.tsx`, `InputArea.tsx`) — a ring-glyph toggle right of the OAuth key selector, styled like the New Session / Planning Mode toggles (orange when ON, `aria-pressed`), plus a "Chrome" segment in the input status chip. Session-scoped and off on every ChatView mount, so your global Claude setting (Chrome disabled) stays the default; flip it on for the sends where you want the browser. Not to be confused with the legacy MCP `BrowserAgent` tool (the old localhost:9320 bridge) — this is Anthropic's Claude in Chrome extension.
- **`--chrome` + auto-allow on every spawn for the session** (`internal/providers/claudecode.go`, `app_claude.go`, `app.go`, `app_inbox.go`) — `App.SendMessage` gains a `chromeSpec` param (`"on"` | `"off"` | `""` inherit) mirroring the OAuth key spec; `App.resolveChrome` records it in an in-memory per-session map so the resume paths (AnswerQuestion, inbox inject, queue auto-submit, `/context` and `/compact`) keep the browser tools mid-turn instead of silently dropping them. The crux is permissions: `--print` has no interactive prompt, so `--chrome` alone loads the tools and then stalls on "The Chrome extension tools keep requiring permission" (observed in a real session). When on, ClaudeFu also appends the server-wide `mcp__claude-in-chrome` pattern to `--allowedTools`, covering `navigate`, `read_page`, `javascript_tool`, `read_console_messages`, `tabs_*`, and anything the extension adds later. Verified with a print-mode smoke test: tool called, zero permission denials. When off, nothing is passed (never `--no-chrome`), so the CLI's own default rules.

## [0.5.72] - 2026-09-25

### Fixed
- **Image prompts silently dropped on Claude Code 2.1.280+** (`internal/types/jsonl.go`, `classifier.go`) — newer CLIs write `imagePasteIds` as an array of **numbers** (`[1]`, `[3,4]`); ClaudeFu's `UserEvent.ImagePasteIDs` was `[]string`, so `json.Unmarshal` rejected the *entire* user record and every call site (`watcher` delta reads, initial load, turn counting, session preview) skipped it without a log line. Symptoms: the optimistic pending row spun forever (its confirmed twin never arrived from the watcher) while Claude's reply still streamed in; the attached image never rendered; Cmd-R "lost" the whole prompt because the on-disk record failed to parse again. Nothing was ever deleted from the JSONL. The field is now `[]json.RawMessage`, which accepts both the legacy string and the new numeric shape (ClaudeFu never reads the values). Verified against a real 2.1.281 session: 2,801 lines, 0 classify failures, 13 image blocks surfaced.
- **Schema drift is no longer silent** — `logParseFailure` prints `[JSONL:DROP] {user|assistant} event uuid=… cli=… : {err}` whenever a conversation-bearing record fails the typed unmarshal. Unknown record types (`attachment`, `last-prompt`, `mode`, `cost-state`, `atis-latch` — all metadata the newer CLI writes) stay quiet and convert to nil as before.

### Added
- **Tests** (`internal/types/classifier_test.go`, `realsession_test.go`) — real-shaped 2.1.281 image prompt (numeric IDs), legacy string-ID prompt, the 2.1.274+ `isMeta`/`turnCompanion` "[Image: source: …]" echo (must stay hidden), the new metadata record types, a regression pin for the exact `[]string` failure, and an env-gated `CLAUDEFU_JSONL=<session.jsonl> go test ./internal/types -run RealSession` that feeds any real session through the parser after a Claude Code upgrade.

## [0.5.71] - 2026-09-22

### Added
- **Claude Opus 5.5 in the model picker** (`frontend/src/components/chat/modelCatalog.ts`) — added `claude-opus-5-5` (released 2026-09-22) and `claude-opus-5-5[1m]` at the top of the Opus block: `family: 'opus'`, full five-level effort incl. `xhigh`, adaptive thinking always on, 1M context. Kept the 200K/`[1m]` split (unlike Fable) because Claude Code still gates 1M behind the suffix, matching Opus 5/4.8/4.7. Priced $4/$20 — below Opus 5's $5/$25 — and the first Opus to default effort to **`medium`** rather than `high`, so an `auto`-effort session runs shallower than the same session on Opus 5 (pick `high`/`xhigh` explicitly for prior depth). Also added both IDs to the hardcoded `ENV_OPUS_MODEL_OPTIONS` (`ANTHROPIC_DEFAULT_OPUS_MODEL` dropdown — the one list that isn't auto-derived); `ENV_ANY_MODEL_OPTIONS`, the ModelSelector "Specific Versions" list, EffortSelector levels, and the ctx-window chip all pick it up from the catalog automatically. `best` alias tooltip now names Opus 5.5; Opus 5 description relabeled as previous generation. No backend change — model strings pass to `--model` verbatim.

## [0.5.70] - 2026-09-03

### Added
- **OAuth rotation decision log** (`internal/oauthkeys/log.go`, `manager.go`, `app_claude.go`) — `~/.claudefu/oauth-rotation-{hostname}.log`, an append-only audit trail of every pool decision. Follows the `env-vars-{hostname}.json` precedent: it lives in the synced config root so every machine's decisions are visible everywhere, but the hostname in the filename means exactly one writer per file — append-only with a single writer can never produce a Syncthing conflict. Tokens are never written. Each resolve logs the decision *and its reason* (`STICKY(auto|pinned)`, `AUTO-PICK` with the full candidate order plus who's benched and until when, `sticky X is LIMITED → re-select`, `PINNED`, `NONE(reason)`); each 429 logs the agent slug, short session ID, key, mode, parsed reset clock, and the raw CLI text; each rotation logs `FROM → TO (n/cap)`; benches, manual clears, cap-reached, and all-limited are logged too. Motivated by a screenshot of the same key "rotating" three times in one minute — which the state file showed was three *concurrent sessions* each legitimately in flight on that key when it limited (`lastUsedAt` strictly before `lastLimitAt` proved the benched key was never re-selected). The log makes that distinction readable directly: concurrent sessions show distinct `session=` values; a real re-selection bug would show one session resolving to a benched key.

### Changed
- **Rotation toasts name the agent** — title is now `OAuth key rotated · {slug}`, so several sessions rotating off the same key at once are distinguishable instead of reading as one session flapping.

## [0.5.69] - 2026-09-01

### Added
- **Exponential-backoff retry on server errors, with JSONL pruning so retries never duplicate the prompt** (`app_claude.go`, `internal/workspace/jsonl_patch.go`) — a 529 Overloaded (or 500/502/503/504/408) used to surface as a dialog you had to dismiss and re-type after. Now `App.SendMessage` retries automatically: **2, 4, 8, 16, 32, 64, 128, 256s, then every 256s indefinitely until you hit Stop** — an outage that lasts an hour just costs a poll every ~4 minutes and the turn resumes where it left off. The crux is the JSONL: Claude CLI writes the user message to the session file *before* the API call, so a naive retry would append the same prompt again on every attempt (N copies in context on eventual success). Each retry first **prunes** the entry the failed attempt wrote (`FindLastUserMessage` → `DeleteFromMessage` → `watcher.ReloadSession`), restoring the file to its pre-send state, then re-sends the original message **and attachments** through the same stdin path — so a retry is indistinguishable from a fresh send. The prune only touches an entry it can prove is ours: its timestamp must be after the send started (the CLI rewrites resume context with *old* timestamps, so a historical turn can never pass), falling back to an exact-text match when the timestamp is unusable; anything else is left alone, because a failure that never reached the write has nothing to prune and the retry is already safe. Composes with the v0.5.66 OAuth rotation as a nested inner loop — a 529 retries on the *same* key (server problem, not account), a 429 during a retry escalates to rotation; `response_complete` still fires exactly once after the final outcome.
- **Stop works during the backoff sleep** — `CancelSession` now also closes a per-session retry-cancel channel, so the wait aborts immediately even though no claude process exists at that moment (SIGINT alone would have had nothing to hit); the session is marked cancelled via the new `ClaudeCodeService.MarkCancelled` so the normal cancelled `response_complete` path runs. Timers are stopped on cancel (no leaked 256s goroutines).
- **Inline retry indicator instead of a dialog** (`frontend/src/components/chat/RetryIndicator.tsx`, `ControlButtonsRow.tsx`) — a compact orange chip in the control row's spacer area (right-aligned, just left of the @/permissions/CLAUDE.md icons): `Retry #3 · 14s` with a live per-second countdown while waiting, `Retry #4…` pulsing during the attempt; tooltip says to hit Stop to cancel. Driven by a new `retry:status` event (`waiting` | `retrying` | `cleared`) → `useWailsEvents` → per-agent `retryState` in `SessionContext` → ChatView → ControlButtonsRow, so it survives agent switching like the responding state does. No popup anywhere in the retry path; the api-error dialog only appears for non-retryable errors.
- **Tests** (`internal/workspace/jsonl_retry_test.go`) — `FindLastUserMessage` against string and block content (first text block wins past a leading image block; `<claudefu-file>` blocks ignored), RFC3339Nano timestamp parsing, missing-timestamp → zero time, no-user → nil, and a prune round-trip proving only the failed entry is removed and the prior turn survives.

## [0.5.68] - 2026-09-01

### Added
- **Claude Fable 5.1 in the model picker** (`frontend/src/components/chat/modelCatalog.ts`) — added `claude-fable-5-1` (released 2026-09-01) to `MODEL_CATALOG` at the top of the Fable block: `family: 'fable'`, full five-level effort incl. `xhigh` (default `high`), `contextOneMillion` with no 200K/`[1m]` split (1M is native, matching the Fable 5 pattern), always-on adaptive thinking. Same $10/$50 pricing as Fable 5 with cache reads at a quarter of the cost ($0.25/MTok) — noted in the tooltip since cache economics are why the OAuth rotation's Auto mode rides one key per session. Because the catalog is the single source of truth, the entry flows automatically into the ModelSelector "Specific Versions" list, the EffortSelector level set, InputArea's ctx-window chip, and the auto-derived `ENV_ANY_MODEL_OPTIONS` (`ANTHROPIC_MODEL` / `CLAUDE_CODE_SUBAGENT_MODEL` dropdowns). The existing `claude-fable-5` entry was relabeled "Fable" → "Fable 5" to disambiguate. Model strings pass to `--model` verbatim, so no backend change; the 429 limit parser already matches "Fable limit" messages case-insensitively, so 5.1 limits classify unchanged. (User-config side, outside the repo: all 25 `AGENT_MODEL: claude-fable-5` values in `~/.claudefu/agents.json` were migrated to `claude-fable-5-1` in the same pass.)

## [0.5.67] - 2026-08-25

### Changed
- **OAuth pool now covers every claude spawn — the legacy `CLAUDE_CODE_OAUTH_TOKEN` env var is no longer needed once keys are in the pool** (`internal/providers/claudecode.go`, `internal/oauthkeys/manager.go`, `app.go`, `app_claude.go`) — v0.5.66 left MCP `AgentQuery`/`SelfQuery` and slash-command spawns on the legacy service env. All spawn paths converge on `buildEnvironment()`, so one hook closes the gap: the service now consults an OAuth token provider (`SetOAuthTokenProvider` → `oauthkeys.Manager.DefaultKey`) and injects the pool's best available rotation key **after** custom env vars (the managed pool overrides a stale manually-set token during migration) and **before** per-spawn overrides (the rotation/sticky key still wins). `DefaultKey` is read-only against the canonical auto sort — no stickiness or usage recording — and therefore deterministic: repeated MCP spawns ride the same account until limit state changes, which gives their CLAUDE.md-context loads prompt-cache continuity for free. Slash commands go one better: `App.RunSlashCommand` resolves the **session's sticky key** and passes it per-spawn, so `/compact` — which re-reads the entire conversation — runs on the account whose cache already holds it. `NewSession` needed nothing (it's the instant JSONL write from v0.3.21; no claude spawn, no auth). Provider paths don't parse 429s themselves; a key benched by the chat flow is simply skipped on the next provider consult. Empty pool / no rotation keys → provider returns empty and pre-pool behavior is untouched end to end.

## [0.5.66] - 2026-08-25

### Added
- **OAuth key pool with automatic rotation on 429 usage limits** (`internal/oauthkeys/manager.go`, `app_oauthkeys.go`, `app_claude.go`) — replaces manually pasting `CLAUDE_CODE_OAUTH_TOKEN` into env vars every time a subscription account hits a limit. A pool of long-lived Claude Code OAuth tokens (one per subscription account) lives in `~/.claudefu/oauth-keys.json` (synced, 0600, written only from the Settings UI); volatile per-key limit state lives in `~/.claudefu/local/oauth-key-state.json` (machine-local — it's written on every 429, exactly the write pattern that made the inbox `.db` sync a disaster in v0.5.63, so it is deliberately not a sync surface; each machine learns limits via its own 429 and self-heals). On a limit, the error's **own reset clock** is parsed — `resets 3:20pm (America/Los_Angeles)` resolves to the next occurrence in that timezone **+2 min buffer** — the key is benched, the next key is selected, and the turn resumes by sending the configurable auto-continue prompt (default: *"Anthropic api flapped, continue."* — the original message is already in the JSONL, so continue picks it up). Session, weekly, and model-tier ("Fable limit") limits are tracked as **separate states**: a weekly hit benches the key until its hand-set weekly reset regardless of session windows. Guards: rotation cap = pool size (a misparse can never loop), unparseable clocks fall back to a 30-min cooldown (weekly → the key's configured weekly reset), `response_complete` fires once after the final attempt so queue auto-submit can't race mid-rotation, and cancellation parses as a non-limit so the normal cancel path is untouched.
- **Cache-greedy Auto selection** — deliberately the *opposite* of ta-bench's round-robin TokenService (which starts a fresh session per benchmark question and has no cache to protect): ClaudeFu rides **one key per session until it limits**, preserving the 1h prompt cache, and rotates only on 429. When picking fresh, keys sort by **nearest weekly reset** (use-it-or-lose-it: quota refreshing Tuesday is perishable by Tuesday), then nearest known session reset. Per-session stickiness is an in-memory `map[sessionID]{keyID, pinned}`; queued sends (QueueWatcher), question-answer resumes, and inbox injects pass the "inherit" spec so they ride the session's current key. When every rotation key is benched, the api-error dialog gains a per-key reset table with the soonest-available key called out, and Auto's resolver falls back to the soonest-available key anyway (the +2 min buffer is conservative; a stale limit self-heals on the next 429).
- **KeySelector in the input composer** (`frontend/src/components/chat/KeySelector.tsx`, `ControlButtonsRow.tsx`, `ChatView.tsx`) — sits right of the Effort dropdown, hidden until the pool has keys. `Auto (rotation)` is the default; picking a key **pins** it (orange ● + border, matching the model/effort override convention) — pinned keys are always used, never auto-rotated; when one runs out you swap to Auto or another key yourself. Limited keys render dimmed with reset times in the tooltip; out-of-rotation keys show a "manual" tag but stay selectable. Switching back to Auto sends an explicit `auto` spec that un-pins while keeping the same key riding (cache continuity); the pool list refreshes on dropdown open so limit badges are current.
- **Global Settings → OAuth Keys tab** (`frontend/src/components/GlobalSettingsDialog.tsx`) — the pool manager, mirroring the ta-bench token table: Label | Token (masked preview, paste-to-replace — the full secret never round-trips to the frontend) | Rotate ✓ (pool membership and rotation membership are independent, so a key can be out of rotation yet still pinnable) | Limited badges (`S` session / `W` weekly with local reset times + ✕ manual clear) | Weekly Reset (day + time, hand-set, machine-local clock) | delete. Plus `+ add token`, the auto-continue prompt field, pool/rotation counts, and **Import from env vars**: scans this machine's LocalEnvVars for `sk-ant-oat…` values and creates keys with weekly resets parsed from the `NAME--Tu-2AM` label convention (`CLAUDE_CODE_OAUTH_TOKEN` itself skipped as the manually-rotated duplicate; dedup by token value) — the whole existing pool imports in one click.
- **Per-spawn env override plumbing** (`internal/providers/claudecode.go`) — `buildEnvironmentWith(extra)` merges the rotation-selected `CLAUDE_CODE_OAUTH_TOKEN` **last**, per spawn, without mutating service state — concurrent sessions on different keys can't cross-contaminate, and the v0.5.53 `zsh -f` guarantee (injected env is authoritative over shell config) applies unchanged. `SendMessage`/`sendViaStdin` gained an `extraEnv` parameter; `NewSession`, slash commands, and MCP `AgentQuery` spawns intentionally stay on the legacy service env (LocalEnvVars token or keychain login) for now.
- **Unit tests** (`internal/oauthkeys/manager_test.go`) — reset-clock parsing (timezone resolution, today/tomorrow rollover, weekday form, 12am/12pm), limit-type classification, `NAME--Tu-2AM` label parsing, weekly-first auto sort, per-session stickiness, pinned semantics (works even when limited; unknown ID falls back to legacy), and config/state persistence round-trip.

### Changed
- **`SendMessage` bound method signature** gained an `oauthKey` parameter: `"auto"` = explicit Auto (demotes a pinned sticky), `""` = inherit the session's riding key, key ID = pinned. Frontend callers updated (ChatView sends `selectedOauthKey || 'auto'`; QueueWatcher sends `""`); an empty pool preserves the exact pre-0.5.66 behavior end to end.
- **`claude:api-error` dialog** can now carry appended context beyond the CLI's own result — used for the all-keys-limited per-key reset table (`emitResponseCompleteWithInfo`).

## [0.5.65] - 2026-07-31

### Fixed
- **Workspace repeated N times in the workspace menu, every copy highlighted** (`internal/workspace/workspace.go`, `migrations.go`) — `GetAllWorkspaces` filtered directory entries on the `.json` suffix alone, but a Syncthing conflict copy is named `{base}.sync-conflict-{date}-{device}.json` and so passed the filter. Because each copy retains the **same** inner `"id"`, every one surfaced as another workspace sharing that ID: one row per file, and — since the dropdown highlights where `id === currentWorkspaceId` — all of them rendering highlighted at once (observed as TrueArchitect ×4, from one real file plus three conflict copies). Scans now go through a shared `isCanonicalWorkspaceFile()` guard that rejects conflict copies and dotfiles, and `GetAllWorkspaces` additionally enforces the filename↔id invariant every writer already upholds (`SaveWorkspace`/`GetWorkspace`/`DeleteWorkspace` all address `{id}.json`) — which, because filenames are unique per directory, also guarantees ID uniqueness in the returned list and catches `.tmp` leftovers and hand-made backups. The same guard was applied to `migratePopulateWorkspaceRegistry`, which was the more dangerous of the two sites: it derives the workspace ID **from the filename**, so a conflict copy would have registered a phantom workspace keyed by the entire `ws-x.sync-conflict-…` string.
- **Root cause of those workspace conflicts: a no-op write on every app open** (`internal/workspace/workspace.go`) — `loadCurrentWorkspace()` calls `SaveWorkspace` unconditionally on every startup and every workspace switch, to persist whatever the schema upgrade and registry reconciliation produced. Those only change anything on the rare launch where a migration applies, so the common case rewrote identical bytes — and the atomic tmp+rename replaces the file with a new inode and fresh mtime, which Syncthing records as a modification on each machine independently. Two machines that merely *opened* the app while unable to reach each other (a laptop leaving the home network) then reconnect with divergent change records for a file whose contents never differed, and Syncthing forks a conflict copy. `SaveWorkspace` now compares the marshalled bytes against the existing file and returns early when they match, removing the redundant write and with it the conflict opportunity. Compares content rather than mtime/size, since content equality is the only thing that makes skipping safe; a read error (missing file, first save) falls through to the write. Atomic rename is retained for torn-write safety — the fix is at "should we write at all," not "how do we write."

### Added
- **Regression tests for both fixes** (`internal/workspace/workspace_sync_test.go`) — asserts a no-op `SaveWorkspace` leaves mtime untouched while a real change still persists, and that `GetAllWorkspaces` returns exactly one entry when two conflict copies and a name/id-mismatched stray sit beside the canonical file.

## [0.5.64] - 2026-07-24

### Added
- **Opus 5 in the model picker and env-var dropdowns** (`frontend/src/components/chat/modelCatalog.ts`) — added `claude-opus-5` and `claude-opus-5[1m]` to `MODEL_CATALOG` (top of the Opus block, `family: 'opus'`, full five-level effort incl. `xhigh`, the `[1m]` variant flagged 1M context). Because the catalog is the single source of truth, the entries flow automatically into the input-composer ModelSelector ("Specific Versions"), the EffortSelector's level set, and the auto-derived `ENV_ANY_MODEL_OPTIONS` (used by `ANTHROPIC_MODEL` / `CLAUDE_CODE_SUBAGENT_MODEL`). Also added both IDs to the hardcoded `ENV_OPUS_MODEL_OPTIONS` (the `ANTHROPIC_DEFAULT_OPUS_MODEL` dropdown, which is not auto-derived), and refreshed the `best` alias tooltip to name Opus 5 as the current most-capable model. Model strings pass to `--model` verbatim, so no backend change was needed.

## [0.5.63] - 2026-07-15

### Fixed
- **Inbox messages silently lost, and read messages reverting to unread across machines** — root cause was `~/.claudefu/inbox/agents/*.db` still being Syncthing-synced alongside the spool. SQLite files are binary blobs Syncthing cannot merge: when two machines wrote their inbox DB between syncs, Syncthing picked a winner and dropped the loser into a `.sync-conflict-*.db` copy, silently discarding that side's inserts **and** its `read=1` updates (conflict recovery only re-inserts missing *messages*, it never reconciles the `read` flag). Evidence on a 3-machine setup: an active `.syncthing.*.db.tmp` transfer plus dozens of `.sync-conflict-*.db.recovered` files still accruing daily. The spool (v0.5.51) already mirrors **every** send, so the DB sync was pure liability — it is now retired from the sync set, making each machine's per-agent DB machine-local and the spool the sole cross-machine transport. Existing machines heal by deleting `~/.claudefu/local/spool-seen-*.json` and reopening (the startup scan re-imports the retained spool idempotently).
- **`AgentMessage` silently dropped messages to agents outside the sender's active workspace** (`internal/mcpserver/handlers.go`) — delivery had two paths: in-workspace (local DB + spool mirror) and cross-workspace (spool-only, gated on `AGENT_CROSS_WORKSPACE=true`). If the target was a valid, known agent but that flag was unset, the message went to `notFound` and **no spool file was written at all** — permanently lost, with only a "not found" in the result. The two paths are now unified: any target resolvable to a registry slug is delivered (active-workspace agent preferred, else global registry lookup), always as local copy + spool mirror. `AGENT_CROSS_WORKSPACE` no longer gates delivery — it only affects which agents are advertised in the tool descriptions.

### Added
- **Read state now propagates across machines** (`internal/mcpserver/spool.go`, `server.go`, `app_inbox.go`) — previously reading a message on one machine never reached the others (spool files carry `read:false` permanently), so badges stayed lit everywhere else. Marking read (single, mark-all, or via inject) now drops a uuid-keyed marker into a parallel `~/.claudefu/inbox/spool-read/{agentId}/` tree, which every machine imports and applies as `read=1`. Because a marker's content is identical no matter which machine writes it, Syncthing never conflicts on it — the same property that makes the message spool safe. Reuses the spool's watcher, debounce, per-machine seen index, own-write skip, and TTL sweep. Ordering-safe: if a marker arrives before its message, the `UPDATE` hits 0 rows and the marker is left un-seen so a later scan re-applies it.
- **Refresh button on the Inbox dialog** (`frontend/src/components/InboxDialog.tsx`, `Sidebar.tsx`, `app_inbox.go`) — triggers the same spool pass that runs at startup (import pending messages, then apply pending read markers) without restarting the app, then re-fetches the open agent's messages. New bound method `RescanInboxSpool()` → `SpoolManager.Rescan()`. Safe to hammer: both passes are idempotent (seen index + `INSERT OR IGNORE` + own-write skip), so a repeat click costs only a directory walk. Badges for other agents update too, since each fresh import emits its own `mcp:inbox` event.
- **`AgentMessage`/`AgentBroadcast` tool detail pane now renders the sent message** (`frontend/src/components/ToolDetailPane.tsx`, `ChatView.tsx`, `chat/MessageRow.tsx`, `chat/MessageList.tsx`) — a **Message** section below RESULT renders the body exactly the way the Inbox renders a received message (`markdown-content` + `ReactMarkdown`/`remarkGfm`, same `0.7rem`/`1.25` type, scrolls at `500px` like RESULT). Its **Copy** button reproduces the Inbox inject format verbatim — `[Message from {from_agent} at {timestamp}]\n{message}\n---\n` — copying the **raw markdown** source, never the rendered output. The owning message's timestamp is threaded from `MessageRow` → `ChatView` → the pane, since `ContentBlock` carries none.

## [0.5.62] - 2026-07-14

### Changed
- **Re-release of v0.5.61 — no functional changes.** The v0.5.61 build failed to sign on a second machine (missing Apple credentials in that environment), and untagging/re-tagging is disruptive in the dist pipeline. A patch bump is the clean path: same code as v0.5.61 (pbcopy UTF-8 locale fix + inbox Insert/Append split), rebuilt and re-released under a fresh tag.

## [0.5.61] - 2026-07-13

### Fixed
- **Copy → paste corrupted non-ASCII characters (em/en dashes, smart quotes → mojibake like `—` → `‚Äö√Ñ√Æ`)** (`main.go`) — a real bug the v0.5.60 clipboard reroute exposed. Wails **v2**'s `ClipboardSetText` shells out to `pbcopy`, which decodes its stdin using the **process locale** (`LC_CTYPE`/`LANG`). A `.app` launched from Finder/Dock inherits **no** locale (unlike a terminal, which sources your shell profile), so `pbcopy` fell back to a legacy encoding (Mac Roman) and mangled our UTF-8 bytes. Routing all copies through `ClipboardSetText` (v0.5.60) made every copy hit that path. Fix: seed `LC_CTYPE=UTF-8` at process start **only when no locale is set**, so `pbcopy` — and every locale-sensitive child (including spawned `claude`) — treats UTF-8 correctly, without overriding a real user locale. (Wails **v3**'s `Clipboard.SetText` doesn't shell out to `pbcopy`, so ta-sadhana never hit this.)

### Changed
- **Inbox "Inject into Prompt" split into "Insert" and "Append"** (`frontend/src/components/InboxDialog.tsx`, `Sidebar.tsx`, `ChatView.tsx`) — the single button always prepended and then closed the dialog, so collecting several messages into one prompt was impossible.
  - **Insert** (outline button) — prepends the message at the **start** of the prompt, then closes the dialog.
  - **Append** (filled button) — adds the message to the **end** of the prompt and **keeps the inbox open**, so you can click through multiple messages and collect them into one prompt.
  - The mode threads through both the same-agent DOM event (`claudefu:inject-into-prompt`) and the cross-agent `localStorage` handoff (`claudefu:pendingInject`); a cross-agent send switches the view, so it always lands as a single insert on arrival.

## [0.5.60] - 2026-07-13

### Fixed
- **Copy buttons intermittently dead in the WKWebView (silent clipboard failures)** (`frontend/src/main.tsx`) — on macOS both Wails v2 and v3 render in Apple's WKWebView, where `navigator.clipboard.writeText()` only succeeds with document focus AND live transient user activation from the click. WKWebView drops that state easily (any `await` before the write consumes the activation; native menu clicks, window focus changes, and DevTools also kill it), after which `writeText` rejects with a **silent** `NotAllowedError` — copy buttons look fine but do nothing, and a reload doesn't fix it. A one-time patch at webview boot (before first render) reroutes `navigator.clipboard.writeText` through Go/NSPasteboard (`ClipboardSetText` → `window.runtime.ClipboardSetText`), which has no focus/activation gate. Every copy button — including ones inside third-party components — transparently reroutes; only `writeText` is overridden (paste handlers, `clipboard.read()`, and rich `clipboard.write()` are untouched). Guarded so a plain-browser `vite dev` (no Wails runtime) falls back to native behavior instead of throwing.
- **New agent unreachable by `AgentMessage`/`AgentQuery`/`AgentBroadcast` until workspace reload** (`internal/mcpserver/server.go`, `app_agent.go`) — the MCP tool *descriptions* that tell a spawned `claude` which agent slugs it may target were frozen at MCP-server `Start()`, while the delivery handler read live state. So a freshly-added agent was invisible to the model (it guessed an abbreviated slug → "No valid agents found"), even though the handler *could* have delivered to it. Reload masked it only because switching/reloading a workspace restarts the MCP server. New `MCPService.RefreshAgentTools()` re-registers the three roster-bearing tools with the current MCP-enabled + cross-workspace roster; it's called from `AddAgent`, `RemoveAgent`, and `UpdateAgent`. mcp-go's `AddTool` upserts by name and fires `notifications/tools/list_changed`, and every message spawns a fresh `claude --print` that re-fetches `tools/list` — so the next send sees the current roster, **without** a full server restart (avoiding the "No such tool" spawn-race window).

### Changed
- **`MetaserverQuery` tool docs now list the `print` log level** (`internal/mcpserver/tools.go`, `internal/defaults/default_tool_instructions.json`) — metaserver v0.1.2 classifies plain stdout printf output (no JSON/logfmt level) as `level=print`, but the tool's `levels` param advertised only `debug,info,warn,error,fatal`. An agent queried that exact "all levels" CSV, got zero of a service's stdout lines, and wrongly concluded stdout capture was broken. Both the schema-level `levels` param description (always fresh from code) and the main description's empty-results guidance now include `print` and note to include it (or omit `levels` entirely) when hunting raw startup banners / printf output. Doc-only — `/api/logs` already accepts `levels=print`.

## [0.5.59] - 2026-07-11

### Added
- **Backlog items are now referenceable by UUID** — previously a UUID was never displayed or copyable, so referring an agent to a specific item meant "list all and find the one I mean." Two changes close that loop:
  - **Copy-UUID button in the Backlog pane** (`frontend/src/components/backlog/BacklogItemRow.tsx`) — a clipboard-icon button (the standard one, with green-checkmark feedback) joins the per-row hover actions (Copy / Cycle / Add Subtask / Delete) and copies the item's UUID.
  - **`BacklogList` MCP tool gained an optional `id` param** (`internal/mcpserver/tools.go`, `handlers.go`) — pass `id=<uuid>` to fetch that single item with **full context** (short-circuits and neutralizes the status/type/tag filters). Still agent-scoped via the required `from_agent`; returns a clear "not found in this agent's backlog" when the UUID isn't theirs. Fills the gap where the store had `GetItem(id)` but no MCP surface exposed retrieval-by-UUID.

### Fixed
- **MCP `RequestToolPermission` grant was a no-op stub** (`app_mcp.go`, `app_permissions.go`) — approving a permission request (Grant Once or Grant Permanently) emitted a "granted and added to allow list" result to the agent but never wrote anything. The blocked tool call would retry and fail again. `AnswerPermissionRequest` now applies the grant to disk **before** unblocking the MCP handler, so the in-flight tool call sees it on retry (Claude re-reads `settings.local.json` on every intra-turn tool-execution loop — no re-spawn needed):
  - **Grant Once** → appends the pattern to the agent's `settings.local.json` allow list only (effective immediately; not tracked durably, lapses on the next spawn's re-sync).
  - **Grant Permanently** → adds the pattern to the agent's ClaudeFu permission set (target set inferred from the command via `GetSetByCommand`; `custom` fallback), persisting `claudefu.permissions.json` and auto-syncing `settings.local.json`. Durable, visible in the Permissions UI, re-applied on every future spawn.

## [0.5.58] - 2026-07-11

### Changed
- **`claude-builtin` permission set modernized to current Claude Code CLI tool names** (`internal/permissions/sets.go`) — the catalog had drifted from the CLI's actual tool surface (verified against the authoritative tools-reference):
  - `Task` → **`Agent`** (subagent tool renamed in Claude Code 2.1.90+)
  - `TodoWrite` → **`TaskCreate`/`TaskGet`/`TaskList`/`TaskUpdate`/`TaskStop`** (TodoWrite disabled by default in CC v2.1.142, replaced by the task-list quartet)
  - dropped **`KillShell`** and **`TaskOutput`** (removed / deprecated upstream — superseded by `TaskStop` and `Read`-on-output-file)
  - added **`WaitForMcpServers`** (Common, ON by default), **`LSP`** (Common, off by default), **`EnterWorktree`/`ExitWorktree`/`Workflow`** (Permissive, off by default)
  - `DefaultGlobalPermissions` switched from whole-tier enablement to an explicit enabled subset so the opt-in tools ship unchecked (`internal/permissions/manager.go`); `AddPermissionWizard.tsx` core-tools classifier updated to match.

### Fixed
- **`AgentQuery`/`SelfQuery` subprocesses could recursively spawn subagents** (`internal/mcpserver/handlers.go`) — both stateless query spawns passed `--disallowed-tools "Task"` to block subagent spawning (which triggers `tool_use ids must be unique` concurrent-API conflicts). After the CLI renamed the subagent tool `Task`→`Agent`, disallowing only `"Task"` had silently become a no-op. Now denies `"Task,Agent"` (both, for CLI-version independence).
- **ClaudeFu MCP tools intermittently invisible to spawned agents** — the injected `--mcp-config` now sets **`"alwaysLoad": true`** on the claudefu server (`internal/providers/claudecode.go`), exempting it from MCP tool-search deferral. Tools load upfront and stay visible without a `ToolSearch` step, and spawn startup blocks until the server connects (≤5s). Belt-and-suspenders with a global `ENABLE_TOOL_SEARCH=false`, and correct even if tool search is later re-enabled.

### Added
- **`WaitForMcpServers` enabled by default + one-time existing-config migration** — with tool search disabled, `WaitForMcpServers` is Claude Code's MCP-connection latency guard (it replaces the wait `ToolSearch` otherwise performs). Now in the default template, and **migration 12** (`modernize-global-builtin-tools`, `internal/workspace/migrations.go`) modernizes the existing `global.permissions.json` on next launch — applies the tool renames on-disk and seeds `WaitForMcpServers` so it shows enabled when the Permissions window opens.
- **Load-time built-in tool rename migration** (`internal/permissions/manager.go`) — `MigrateRenamedBuiltinTools` runs on every global + agent permission load, rewriting saved `Task`/`TodoWrite`/`KillShell`/`TaskOutput` to their current equivalents so existing agents keep subagent + task auto-approval without a manual re-check. Covered by unit + file-round-trip tests.

## [0.5.57] - 2026-07-07

### Fixed
- **`fmt.Errorf` format bug in `FindToolUseInSubagents`** (`internal/workspace/jsonl_patch.go`) — the "no tool_use block found for %s in any recent subagent" error had a `%s` directive but no argument, so a failed subagent tool-use scan produced the misleading literal `%!s(MISSING)` instead of naming the tool. Now passes `toolName`. Caught by `go vet`; surfaces in the ExitPlanMode plan-review JSONL-patching path.

## [0.5.56] - 2026-07-07

### Fixed
- **Agent registry blank-folder collision sink (the `agents.json` corruption)** — `AgentRegistry.GetOrCreateID(folder)` keyed entries by folder path and would happily mint a `""`-keyed entry when a folder momentarily resolved to empty. Because the map is folder-keyed, every agent that blanked its folder collapsed onto that *one* shared UUID — mixing distinct agents' identities and per-agent inbox/backlog databases, and rendering duplicate rows in the sidebar. A single corrupt sink (`"": {id, slug: <uuid-prefix>}`) had absorbed idio-metaphori-ai plus several tools-workspace agents. Root-cause guards in `internal/workspace/registry.go`:
  - `GetOrCreateID`, `RegisterID`, and `SyncAgentIDsFromRegistry` now **refuse a blank folder** — the sink can never be created at the source.
  - `loadLocked` **drops any blank-folder entry on read** — self-healing: an already-corrupt `agents.json` is repaired on the next startup, on every machine.
  - `marshalSorted` skips blank keys defensively — a blank entry can never be *written* even if one appears in memory.
- **Duplicate agent IDs in a workspace** — `SaveWorkspace` now dedups agent IDs and drops blanks (`internal/workspace/workspace.go`). A workspace referencing the same agent ID more than once is always the collapsed-to-one-UUID artifact; it can no longer be persisted.

### Added
- **Rolling backups for `agents.json`** — every registry write first snapshots the pre-write file to `~/.claudefu/backups/agents/agents-{epochMillis}-{hostname}.json` (`internal/workspace/registry.go`). The epoch-ms + hostname naming is collision-free across machines (the same conflict-free scheme the spool directory uses), so the pool is safe to replicate and gives fleet-wide forensics — *which machine, which millisecond* introduced a bad write. Change-detected (no churn on no-op saves); each machine prunes only its own hostname's snapshots (keep last 20), so deletions are of unique-named files and never race replication.
- **Atomic writes** for `agents.json` and workspace JSON — `tmp` + `rename` so a torn/partial write can't corrupt either file.
- **Claude Sonnet 5 in the model catalog** (`frontend/src/components/chat/modelCatalog.ts`) — added `claude-sonnet-5` (200K default) and `claude-sonnet-5[1m]` (1M, extra-usage badge) with the full five-level effort profile (first Sonnet with `xhigh`); the `sonnet` / `sonnet[1m]` aliases now resolve to Sonnet 5 and expose `xhigh`; both variants added to the Sonnet env-var dropdown. Sonnet 5 is 1M-native but Claude Code still gates 1M behind the `[1m]` suffix, so the entry mirrors the Opus 200K/`[1m]` split.

## [0.5.55] - 2026-06-27

### Changed
- **MCP transport switched from deprecated SSE to streamable-HTTP** — Fixes the transient `No such tool available: mcp__claudefu__*` errors. Spawned `claude --print` processes intermittently failed to complete the MCP handshake over the SSE transport: the v0.5.54 lifecycle logging showed a `session connected` with NO following `tools/list served`, meaning the CLI opened the SSE event stream but never finished `initialize`→`tools/list` before the model acted — so its tool registry was empty and the `mcp__claudefu__*` call failed CLI-side and never reached the server (hence no server error to log). Per the official Claude Code MCP docs, the SSE transport is deprecated in favor of streamable-HTTP, where the handshake folds into a single endpoint with no separate stream to race.
  - `internal/mcpserver/server.go`: `server.NewSSEServer(...)` (endpoint `/sse`) → `server.NewStreamableHTTPServer(mcpServer)` (endpoint `/mcp`), mounted as the `http.Server` handler. All error/lifecycle hooks + the tool middleware attach to the `MCPServer` and are transport-agnostic, so they carry over unchanged.
  - `internal/providers/claudecode.go`: the `--mcp-config` handed to every spawn changed from `{"claudefu":{"type":"sse","url":".../sse"}}` to `{"claudefu":{"type":"http","url":".../mcp"}}`.
  - `MCPSettingsPane.tsx`: the displayed example config updated to the `type: http` / `/mcp` form.
  - Verified end-to-end: a streamable-HTTP smoke test using mcp-go's own client completed `initialize` → `tools/list` → `tools/call` against the server configured exactly as prod (same hooks/middleware).

## [0.5.54] - 2026-06-27

### Added
- **Comprehensive MCP error + lifecycle logging** — Previously an MCP failure could be completely silent: a tool handler returning `mcp.NewToolResultError(...)` without also printing left the agent with an error and the logs empty, and protocol/transport/connection-level failures never surfaced at all. New `internal/mcpserver/logging.go` adds, via mcp-go middleware + hooks (transport-agnostic — attaches to the `MCPServer`, not the SSE/HTTP transport):
  - **`WithToolHandlerMiddleware(toolLoggingMiddleware)`** — one chokepoint that logs every tool-handler failure mode with the tool name: a returned transport `error`, an error-result (`IsError`), or a **panic** (with stack — and converts it to a clean error-result so the request goroutine doesn't die silently and the agent gets a retryable response). Registered as the only tool middleware so its `recover()` is innermost and captures the real stack.
  - **`WithHooks(newLoggingHooks())`** — connection-lifecycle breadcrumbs: `[MCP] session connected/disconnected`, `[MCP] tools/list served: N tools`, `[MCP] → call tool=X`, plus `[MCP:ERROR] protocol …` for errors that never reach a handler.
  - **`Restart()` breadcrumb** — `[MCP] Restarting MCP server — SSE briefly unavailable; spawns in this window may see 'No such tool available'`, bracketing the teardown window so such failures can be correlated to a restart.
  - Diagnostic value proven immediately: the **absence** of a `tools/list served` line on a failing `mcp__claudefu__*` call pinpoints that the spawned `claude --print` process never completed its MCP handshake (so the tool call failed CLI-side and never reached the server) — vs. a restart-window race. This is the groundwork for the v0.5.55 SSE→streamable-HTTP transport switch.

## [0.5.53] - 2026-06-26

### Fixed
- **`~/.zshenv` silently overrode ClaudeFu's injected env (wrong Claude account / OAuth token)** — Regression from v0.5.50. The per-spawn shell wrapper (`ShellWrappedCommand`) runs `claude` through `/bin/zsh -c`, and zsh **auto-sources `~/.zshenv` on every startup** (its defining behavior) *before* the wrapper's PATH-refresh preamble. Any `export` in `~/.zshenv` — notably a hardcoded `export CLAUDE_CODE_OAUTH_TOKEN=…` — was re-applied *over* the environment ClaudeFu injects via `buildEnvironment()`, so the spawned `claude` authenticated with the `.zshenv` token regardless of the per-machine token ClaudeFu set. Symptom: switching `CLAUDE_CODE_OAUTH_TOKEN` (e.g. between two Max accounts) had no effect — the exhausted account's 5-hour limit kept being hit. The `buildEnvironment` debug log showed the *correct* injected token because the override happened one layer later, inside the zsh wrapper. Per the official auth precedence, `CLAUDE_CODE_OAUTH_TOKEN` (#5) already outranks the `/login` keychain credential (#6), so the keychain was never the cause — the env var's *value* was being rewritten by the `.zshenv` auto-source.
  - **Fix (two parts):** (1) `ShellWrappedCommand` now invokes `zsh -f` (`NO_RCS`), so the outer shell auto-sources nothing — injected env stays authoritative. (2) The preamble rebuilds PATH by sourcing `~/.zshenv` + `~/.zshrc` inside a **command-substitution subshell** and re-exporting only the captured `$PATH` (manual `source` is unaffected by `NO_RCS`). The v0.5.50 goal (fresh PATH per spawn, guarding against stale/corrupted PATH) is fully preserved; the side effect (re-applying every other `.zshenv`/`.zshrc` export over the injected environment) is eliminated. Shell config is now a PATH source only, never an environment-mutation source. Verified end-to-end: with a `.zshenv` hardcoding a different token, the injected token now survives and PATH is still rebuilt from both files.

## [0.5.52] - 2026-06-22

### Fixed
- **Spool inbox import didn't update the FE unread badge (wrong event payload keys)** — Follow-up to v0.5.51. The receiver's `SpoolManager.importFile` *was* emitting `mcp:inbox` on every fresh import, but with payload keys `{ agentId, unread, total }` instead of the keys the FE handler (`useWailsEvents` `mcp:inbox`) actually reads: `envelope.agentId` (top-level, was correct) + `payload.unreadCount` / `payload.totalCount`. Because `unread` ≠ `unreadCount`, the count resolved to `undefined` and `setInboxCounts` was a silent no-op — the message landed in the SQLite DB (visible on next workspace load) but the live badge never ticked up. Payload now sends `{ unreadCount, totalCount }`, matching `emitInboxUpdate` (and providing total directly so the FE skips its `GetInboxTotalCount` fallback). A NAMES-consistency bug: same concept, different field name across the Go→TS event boundary, no compile error.

## [0.5.51] - 2026-06-22

### Changed
- **Inbox cross-machine delivery now always rides the spool, not the synced SQLite DBs** — Previously, `AgentMessage`/`AgentBroadcast` only wrote a spool file when the recipient was *not* in the sender's current workspace; same-workspace recipients got a direct SQLite write and relied on Syncthing replicating the binary `inbox/agents/{id}.db` files. That physical DB sync is conflict-prone (whole-file/page replication can't merge row-level inserts → `.sync-conflict-*.db` files, and an app holding the DB open can clobber synced-in rows), so a message sent on one machine could silently never appear on another. Now every local send *also* mirrors the message to the spool (`SpoolManager.WriteMessage`) reusing the message's own ID, so the local DB copy and every remote import share one UUID and `INSERT OR IGNORE` collapses to exactly one copy per machine. The sender still skips its own spool writes via the hostname stamp (`isOwnWrite`), so no self-reimport.
- **Spool import is now workspace-independent and gated on registry membership** — The receiver's import gate changed from `isLocalAgent` (recipient must be in the *currently-open* workspace) to `isKnownAgent` (recipient exists in the global `agents.json` registry). A message now lands in an agent's local inbox DB regardless of which workspace is open, while gating on "known" still prevents stray spool files from spawning orphan `agents/{unknown}.db` files. `MCPService` wires the predicate to `manager.FindAgentByID`.

### Fixed
- **Spool files are left in place after import (3+ machine safety)** — `importFile` no longer deletes the spool file on success. With three or more machines, delete-on-import races replication: the first importer's deletion can propagate before a third machine has synced the file, so it never sees the message. Files are now retained and de-duplicated via a new **per-machine seen index** (`~/.claudefu/local/spool-seen-{hostname}.json`, in the non-synced `local/` dir) plus the idempotent insert; `mcp:inbox` fires only on a genuinely fresh import. Parse/validation failures also stopped deleting (a partially-synced file is no longer destroyed) — they're left for retry. A **TTL sweep** (`spoolTTL` = 30 days, run at startup and every 6h) reclaims aged spool files and prunes the seen index. TTL is intentionally long so a machine offline for a while doesn't miss messages reaped while it was away.

### Note
- Both transports run in parallel in this release (DBs still Syncthing-synced) so nothing regresses while the spool path is verified. Once `[MCP:Spool] Imported message …` is confirmed landing on all machines, add a Syncthing ignore rule for `inbox/agents/*.db*` (keep `inbox/spool/**` synced) to retire physical DB sync. `RecoverFromConflictFiles()` continues to drain any existing `.sync-conflict-*.db` files on launch.

## [0.5.50] - 2026-06-11

### Fixed
- **Stale/corrupted PATH in spawned Claude processes** — Every `claude` CLI invocation now runs through a zsh wrapper (`providers.ShellWrappedCommand`) that re-sources `~/.zshenv` and `~/.zshrc` before `exec`'ing claude, so each spawn gets a freshly built PATH instead of the one cached at app launch. Previously `GetShellPATH()` resolved PATH once via `sync.Once` and injected it for the app's entire lifetime — if PATH drifted or got corrupted mid-session (observed intermittently inside Claude Code's environment), every subsequent spawn inherited the bad value until restart. Applied to all five spawn sites: `sendViaStdin` (every message), `NewSession`, `RunSlashCommand`, and the MCP `AgentQuery`/`SelfQuery` handlers. Source output is redirected to `/dev/null` so zshrc echo output can't corrupt the stream-json stdout that ClaudeFu parses; `exec "$0" "$@"` keeps claude in the same PID so SIGINT cancellation via `CancelSession` still works. Custom env vars (OAuth token, proxy `ANTHROPIC_BASE_URL`) still flow through `buildEnvironment()` unchanged — only PATH is refreshed by the re-source.

## [0.5.49] - 2026-06-11

### Added
- **Claude Fable 5 in the model picker + Settings** — `claude-fable-5` added to the top of the Specific Versions group in the ModelSelector dropdown (above Opus 4.8), labeled "Fable". It surfaces automatically in Global Settings → Known Variables for the `ANTHROPIC_MODEL` and `CLAUDE_CODE_SUBAGENT_MODEL` dropdowns via the catalog-derived `ENV_ANY_MODEL_OPTIONS`. Anthropic's most capable widely released model (GA 2026-06-09): 1M-token context by default (no 200K/`[1m]` split, so `contextOneMillion: true` keeps the ctx-usage chip math correct), always-on adaptive thinking, and the full five-level effort range (`low/medium/high/xhigh/max`, default `high`) — mapped to the existing `EFFORT_FULL` profile, so the EffortSelector exposes all five levels. Explicit ID only — no `fable` alias; the ID passes to `--model` verbatim. New `'fable'` member added to the `ModelEntry.family` union (display metadata only; drives no logic).

## [0.5.48] - 2026-06-07

### Fixed
- **AgentQuery / SelfQuery 401 on machines whose Claude auth lives in env vars** — Both MCP handlers spawned their stateless `claude --print` subprocess with `providers.BuildShellEnv()` (PATH only), which silently dropped the custom env vars (`CLAUDE_CODE_OAUTH_TOKEN`, `ANTHROPIC_API_KEY`, proxy `ANTHROPIC_BASE_URL`) that real session messages receive via `ClaudeCodeService.buildEnvironment()`. On a machine that authenticates through those injected vars (rather than the inherited keychain environment), regular chat worked but AgentQuery failed with `401 Invalid authentication credentials`. The bug was latent everywhere since v0.5.46 moved auth into per-machine `env-vars-{hostname}.json`; it only surfaced on machines whose Claude login depends on the injected token. Added exported `ClaudeCodeService.BuildEnv()` and `MCPService.spawnEnv()` (nil-safe, falls back to `BuildShellEnv()` only if the claude service isn't wired). Both spawn sites now use the full authenticated environment.

## [0.5.47] - 2026-05-20

### Added
- **Claude Opus 4.8 in the model picker** — `claude-opus-4-8` and `claude-opus-4-8[1m]` added to the top of the Specific Versions group in the ModelSelector dropdown (above the input area), and to the Opus dropdown in Global Settings → Known Variables. Both expose the full effort range (low/medium/high/xhigh/max). 1M context confirmed generally available; effort defaults to `high` server-side (vs 4.7's `xhigh`) when left on auto. The `opus` / `best` / `opusplan` aliases now resolve to 4.8 automatically (server-side), and the Empty/Default + best descriptions were updated to name 4.8 as the current Max-tier flagship.

### Changed
- **Renamed effort profile `EFFORT_OPUS_47` → `EFFORT_FULL`** in `modelCatalog.ts` — named by the level set it exposes (the complete five levels including xhigh) rather than the first model that used it, so 4.7 and 4.8 share it without a misleading version label. Profiles list *selectable* levels, not a model's default.
- **Session-starter cosmetic model field** bumped from `claude-opus-4-5-20251101` to `claude-opus-4-8` (metadata on the synthetic starter exchange written at instant session creation; no functional effect).

## [0.5.46] - 2026-05-20

### Added
- **Per-machine Claude CLI env vars + command** — Moved out of synced `settings.json` into a dedicated `~/.claudefu/env-vars-{sanitized-hostname}.json` file per machine. Files still replicate across machines via Syncthing, but each machine reads only its own file (filename keyed by sanitized `os.Hostname()`), so simultaneous saves on two machines can never produce a Syncthing conflict. Solves the real-world pain of `CLAUDE_CODE_OAUTH_TOKEN` (which legitimately differs per machine) clobbering itself across the sync. New Go types `settings.LocalEnvVars` + Manager methods `GetLocalEnvVars` / `SaveLocalEnvVars` / `LocalEnvVarsFilePath`. New Wails bindings for the same.
- **One-shot migration from `settings.json`** — On the first Manager init after upgrading, if the local file does not yet exist AND `settings.json` carries `ClaudeEnvVars` or `ClaudeCodeCommand`, the values are copied into the local file and those fields are cleared from `settings.json`. Idempotent on subsequent runs.
- **"Machine-local" hint in GlobalSettingsDialog** — Above the env vars section, a small chip displays `Machine-local: ~/.claudefu/env-vars-{hostname}.json — other machines won't see or overwrite them.` Removes any ambiguity about where values are stored.

### Changed
- **All env var read sites redirected** — `app.go::initializeClaude`, `app.go::initializeProxy`, `app_settings.go::SaveSettings`, `app_settings.go::applyMachineProxySettings` now source env vars + CLI command from `LocalEnvVars` instead of `Settings.ClaudeEnvVars` / `ClaudeCodeCommand`. The Settings struct keeps those fields for back-compat + migration detection, but the local file is now the source of truth.

## [0.5.45] - 2026-05-18

### Added
- **Broadcast Dialog** — Top-bar megaphone button opens a dialog for sending a one-shot message to one or more agents (`AgentMessage` MCP tool, user-initiated). New files: `app_broadcast.go` (Go binding) and `frontend/src/components/BroadcastDialog.tsx`. Renders next to the Ko-fi button in the App header.
- **Turn-based session pagination** — New Go API `Manager.GetConversationByTurns(folder, sessionID, turnLimit)` returns the last N turns from a session in a single streaming pass. A "turn" is one real user message + everything until the next real user message; `tool_result_carrier` rows don't start turns (they belong to the prior turn). `Conversation` and `ConversationResult` structs now carry `TurnCount` / `TurnsLoaded` / `HasMoreTurns` alongside the legacy message-based pagination fields, which stay populated for back-compat. ChatView's initial load and every subsequent reload use the turn-based path.
- **`SessionTurnIndicator` header chip** — Compact display in the App.tsx top bar after the session-name chevron: `Turns n of m (x msg) [+] [-]`. `n` = turns currently loaded, `m` = total turns in the session file, `x` = raw JSONL line count. `[+]` loads one more turn (`turnsLoaded + 1`), `[-]` drops one turn from the view. Single-step semantics chosen because users anchor on their own prompts, not on tool-call/assistant chunks between them. Buttons disable themselves at the boundaries. Self-contained component — reads `MessagesContext` and calls `GetConversationByTurns` itself, so App.tsx only needs `<SessionTurnIndicator agentId sessionId/>`.
- **`AGENT_DEFAULT_LOAD_TURNS` per-agent meta override** — System attribute (migration 11) that controls the initial turn count for an agent. Settable via Workspace & Agents dialog → Agents tab → that agent's row. Positive integer wins; blank/non-numeric falls back to `DEFAULT_INITIAL_LOAD_TURNS = 25` (in `frontend/src/components/chat/constants.ts`).
- **Scroll-to-top button** — Mirrors the existing scroll-to-bottom button at the top-right of the message viewport. Conditional on `scrollTop > 150` AND the viewport having room to scroll (avoids showing on tiny pages). Clicking it deactivates force-scroll so new messages don't yank the view back down.
- **File-truth session stats in Sessions Dialog** — `getSessionPreview` now returns `(preview, count, turnCount, jsonlLineCount)` in one streaming pass. `types.Session` carries `TurnCount` and `JsonlLineCount`. `app_session.go::GetSessions` and `app.go::emitInitialState` source counts from the file scan via `workspace.Manager.GetSessions` instead of `len(SessionState.Messages)` (which only reflected the 25 turns loaded in memory). The dialog now displays `n turns · m messages` and sorts/filters by `turnCount`. Hover preserves the legacy user+assistant event count for debug curiosity.

### Removed
- **In-list Load Recent button row** in `MessageList.tsx` — replaced by the header `[+]/[-]` chip. `MessageList` props slimmed accordingly (`hasMore`, `totalCount`, `turnCount`, `turnsLoaded`, `onLoadTurns`, `isLoadingMore` are no longer needed there; `showScrollTopButton` and `onScrollToTop` added). `LOAD_TURN_COUNTS = [25, 50, 100, 200]` still defined in `constants.ts` for any future quick-jump menu.

### Fixed
- **`MessageCount` lying about session size** — Sessions that had been opened showed counts like "750 messages" reflecting only what was loaded in memory (25 turns × varying assistant chunks). Sessions that had never been opened showed 0 or 1. Now every count in the Sessions Dialog comes from a fresh file scan, so a 5000-line session reports 5000 even if nothing has been viewed yet.

### Migration
- **Sequential migration 11 (`add-agent-default-load-turns-to-schema`)** — adds `AGENT_DEFAULT_LOAD_TURNS` system attribute to existing meta schemas. Idempotent; inserts after `AGENT_EFFORT` or appends.

## [0.5.44] - 2026-05-13

### Fixed
- **Long sessions showing as "1 messages" in the Sessions Dialog** — `getSessionPreview` in `internal/workspace/workspace.go` did a single fixed-size `Read()` of 64KB and counted user/assistant events only within that window. A single large initial prompt (e.g. a 33KB user message with injected CLAUDE.md context) could consume most of the buffer, leaving every event past byte 65,536 invisible to the counter. Replaced with a streaming `bufio.Scanner` walk of the entire file — one line in memory at a time, `MaxTokenSize` bumped to 8MB so pathologically large single lines (image attachments, big tool results) don't trip the scanner. Verified empirically against a 141-line session that previously reported "1 messages" and now correctly reports 85 user+assistant events. The `sessions-index.json` dependency was retired earlier (sessions are now scanned directly), which is why this code path became the source of truth for the count — and why its 64KB ceiling silently became a bug.

## [0.5.43] - 2026-05-13

### Fixed
- **Session renames from another machine now appear without app restart** — `session-names.json` is at the root of `~/.claudefu/` and is Syncthing-synced, so renames on Machine A reach Machine B's disk just fine. But ClaudeFu loaded the file once at startup and held the in-memory map for the lifetime of the process — Syncthing-propagated updates were invisible until the app was quit and relaunched. `SessionManager` now tracks the on-disk mtime and reloads the file when it has advanced. The mtime is also updated after our own `save()` so a local rename doesn't trigger a self-reload loop. The check is gated by a sub-millisecond `os.Stat` under the read lock, only escalating to a write lock + re-parse when there's an actual change to pick up.

### Added
- **Window-focus auto-refresh of session names** — Tabbing back to ClaudeFu from another app now re-queries `GetAllSessionNames` for every visible agent. Combined with the mtime-based reload above, this means the common workflow (rename on Machine A, switch focus to Machine B) shows the fresh name immediately. The existing Refresh button on the Sessions Dialog now also picks up external changes for free since it routes through the same `GetAllSessionNames` path.

## [0.5.42] - 2026-04-27

### Fixed
- **Sidebar inbox/backlog counts not populating on initial load** — On slower hardware (M2 Max 32GB observed; M5 Max unaffected), the Sidebar's mount-time `loadCounts` could fire while `a.mcpServer` was still `nil` on the Go side. The bound methods `GetInboxUnreadCount` / `GetInboxTotalCount` / `GetBacklogCount` would silently return 0, and React would cache those zeros until the user did something to force a reload (HMR edit, right-click reload, or workspace switch). Now Go emits a `mcp:ready` event after `LoadInbox` and `LoadBacklog` complete, and the Sidebar listens for it and re-polls. Bound methods stay no-throw on nil mcpServer (returns 0 with a doc comment explaining the race) so the new event listener is purely additive — no code path that previously worked has changed behavior.

## [0.5.41] - 2026-04-26

### Removed
- **`MetalogsQuery` MCP tool** — fully retired. The standalone `metalogs` daemon (port 9999) and `~/go/bin/metalogs` CLI are gone, replaced by **metaserver** (port 9990) which combines per-service process supervision with in-memory log ring buffers. `mcp__claudefu__MetalogsQuery` no longer exists in the MCP allow-list, the tool no longer registers, and the `metalogsQuery` keys in the availability/instructions structs are removed. Existing on-disk JSON files with `"metalogsQuery": ...` keys are silently dropped on next load — no migration code needed.

### Added
- **Five new MCP tools** wrapping the metaserver HTTP API at `127.0.0.1:9990`:
  - **`MetaserverQuery`** — query logs from local dev services (mapi, idio, ta-bff, tm-bff, mp-bff, ta-fe, tm-fe, mp-fe). Smart defaults applied automatically when caller omits them: `run=current` (most recent run of each service), `levels=warn,error,fatal`, `limit=200`, `order=desc`. Killer feature is `run=current` — agents stop drowning in pre-restart noise. Empty results return a "broaden by including info / expanding run window / removing filters" hint instead of just "no entries". Supports `services`, `collections` (csv), `collection` (single alias), `layers`, `sites`, `levels`, `run`, `since` (RFC3339 / duration / `last_start` / `last_restart`), `until`, `contains`, `field` (`key=value` structured-field match — string values only), `limit`, `order`.
  - **`MetaserverServices`** — discovery in one call. Hits `GET /api/services` + `GET /api/collections` and renders services grouped with status glyphs (`●` running, `○` stopped, `◐` starting/stopping, `✕` crashed/failed) plus collection→services mapping (`tm` → `mapi, tm-bff, tm-fe`).
  - **`MetaserverStart`** — start a single service by name. Blocks up to 90s if the service has `start_after` dependencies (e.g., bff waits for mapi to be Ready).
  - **`MetaserverStop`** — stop a single service by name. SIGTERM → 10s grace → SIGKILL on the process group.
  - **`MetaserverRestart`** — restart a single service. Soft restart by default (uses `restart_command` if configured — e.g., IDIO's `(restart)` over its socket REPL keeps PID + run_id continuous, saving JVM warm-up). Pass `force=true` for a hard kill+respawn that advances the run_id.
- All five tools default to **disabled** (opt-in via MCP Settings → Tool Availability → Development Utilities).
- **Shared `metaserverDo` HTTP helper** in `internal/mcpserver/handlers.go` — single-method+path entrypoint with 30s timeout, 4xx/5xx body capture, and a friendly "metaserver unreachable at … — is it running on port 9990?" error when the local daemon isn't up.
- **Per-tool description in MCP Settings → Tool Instructions** — each of the 5 tools has its own configurable textarea, mirroring the existing pattern for backlog/agent tools.

### Changed
- **MCP allow-list** in `internal/providers/claudecode.go` swapped `mcp__claudefu__MetalogsQuery` for the five `mcp__claudefu__Metaserver*` entries.
- **MCPSettingsPane.tsx** — Development Utilities section now lists 5 toggles (was 1); Tool Instructions tab renders 5 textareas (was 1).
- **`field=` doc in `MetaserverQuery` instructions** clarifies that the parameter only matches string-valued structured fields. Numeric fields like `status_code` or `duration` are not searchable this way; agents should use `contains=status_code=500` as a substring fallback.

### Notes
- Frontend `wailsjs/go/models.ts` is git-tracked in this project; the `ToolAvailability` and `ToolInstructions` type definitions were updated in lockstep with the Go struct changes so `wails dev` stays compilable without an explicit binding regeneration step.
- Persistence migration was zero-effort by design — `tool_availability.go::load()` and `tool_instructions.go::load()` both seed structs from `Default*()` defaults before unmarshaling, so unknown JSON keys silently drop and missing keys default cleanly.
- TDA documentation (`claudefu-mcp.tda.svml.md`, `claudefu.tda.svml.md`, `metaserver-api.tda.svml.md`) reflects the new tool surface.

## [0.5.40] - 2026-04-21

### Changed
- **Replaced "Rate Limit Reached" dialog with generic "Claude API Error" dialog** — The old single-purpose rate-limit dialog only matched by fragile substring (`"hit your limit"`, `"rate_limit"`) and would misfire on unrelated 429s like "Extra usage required for 1M context". The new dialog is driven by structured CLI data parsed from stderr JSON: status code pill, full result message in a monospace code-block, resolved model (from `system:init` event), and a mismatch hint when the user's selected model differs from what the CLI resolved. Rate limits flow through the same dialog (reset time info lives inside the `result` text already).
- **Consolidated error events** — `rate:limited` event, `claudefu:rate-limited` DOM event, `onRateLimited` callback, and `rateLimitResetTime` state all removed. All Claude CLI API errors now flow through the single `claude:api-error` event with structured payload `{status, result, resolvedModel, userModel}`. One code path, one dialog, strictly more information surfaced.

### Added
- **`parseClaudeCLIError(rawOutput)` helper** in `app_claude.go` — Walks stderr JSON lines to extract `api_error_status`, `result` text, and resolved `model` from the `system:init` event. Returns zero-values for any field that can't be parsed, so callers can detect "no structured data" and skip the dialog.
- **Model mismatch hint** — When the user selected Empty/Default, the dialog explains that Claude CLI fell back to the global `/model` setting (which another terminal may have changed). When the user's explicit selection differs from the resolved model, both are shown side-by-side.

## [0.5.39] - 2026-04-20

### Added
- **Per-agent model + effort defaults via registry meta** — `AGENT_MODEL` and `AGENT_EFFORT` are now system meta attributes on every agent (migration 10). Each agent can pin its own Claude model (alias or full ID) and effort level independently. ChatView loads these via `GetAgentMeta(folder)` when the agent changes and persists via `UpdateAgentMeta`.
- **Shared model catalog** (`frontend/src/components/chat/modelCatalog.ts`) — Single source of truth for all model metadata: aliases (`Empty/Default`, `best`, `opus`, `opus[1m]`, `opusplan`, `opusplan[1m]`, `sonnet`, `sonnet[1m]`, `haiku`), explicit version IDs (Opus 4.7/4.6/4.5/4.1/4, Sonnet 4.6/4.5/4, Haiku 4.5/3, plus `[1m]` variants where supported), per-model effort level profiles, extra-usage markers, and `getContextWindow()` helper.
- **Opus 4.7 support** — New model `claude-opus-4-7` with full adaptive reasoning effort levels: `low`, `medium`, `high`, `xhigh`, `max`. `xhigh` is exclusive to Opus 4.7.
- **`EffortSelector` component** — Compact dropdown to the right of the model selector, auto-hides when the current model doesn't support effort (e.g., Haiku, Sonnet 4.5). Options are driven by `getSupportedEffortLevels(currentModel)`.
- **Per-agent-default save disk icons** — Dedicated save buttons in `ControlButtonsRow` (matching the `+`/clipboard icon style) appear next to ModelSelector and EffortSelector only when the current selection differs from the agent default. Tooltip displays the exact value about to be persisted (e.g., `Save Opus 4.7 [1M] as agent default`). Replaces the hidden dropdown-footer save button from the initial rollout.
- **Override indicator (`●`)** — Model and effort selectors render an orange `●` on the trigger when the current selection deviates from the agent default.
- **`$` pricing badge** — `sonnet[1m]` and `claude-sonnet-4-6[1m]` entries render a yellow `$` badge (extra usage on Max plans).
- **Model-aware context chip with auto-compact warning** — The `ctx` token chip in InputArea now derives its context window from the currently selected model (1M for `[1m]` variants + `Empty/Default`; 200K for bare aliases and explicit non-1M IDs). When `contextSize > contextWindow` (e.g., user switches from `opus[1m]` down to `sonnet` 200K while holding a 500K conversation), the orange "X% / Y left" segment shifts to red `!!` and labels whether the model changed: `!! exceeds 200K (model changed) — will auto-compact`.
- **Known Variables section in Global Settings** — Environment tab now has a curated dropdown-based section above the free-form list for 12 known env vars: `ANTHROPIC_DEFAULT_OPUS_MODEL`, `_SONNET_MODEL`, `_HAIKU_MODEL`, `CLAUDE_CODE_SUBAGENT_MODEL`, `ANTHROPIC_MODEL`, `CLAUDE_CODE_EFFORT_LEVEL`, `CLAUDE_CODE_DISABLE_1M_CONTEXT`, `CLAUDE_CODE_DISABLE_ADAPTIVE_THINKING`, and four `DISABLE_PROMPT_CACHING_*` flags. Each has a "— None (omit) —" option that removes the var entirely, preset values sourced from the model catalog, and a `Custom…` fallback.
- **`--effort` CLI flag support** — `SendMessage` and `NewSession` thread an `effort` parameter through `sendViaStdin` to `claude --effort <level>`.

### Changed
- **Model resolution simplified** — ClaudeFu no longer transforms model strings. Aliases (`opus[1m]`, `opusplan`, etc.) and explicit IDs (`claude-opus-4-7[1m]`) are now passed to `--model` verbatim. Empty string omits the flag entirely and defers to CLI defaults (settings.json → `ANTHROPIC_MODEL` env → account default).
- **Zero-value alias renamed `CLI Default` → `Empty/Default`** — Clearer label for the `id: ""` entry in ModelSelector that sends no `--model` flag. Tooltip spells out the CLI's resolution chain.
- **`ControlButtonsRow` layout** — Order is now `[New Session] [Planning] [ModelSelector] [SaveModel?] [EffortSelector?] [SaveEffort?]` with selectors and save icons appearing only when relevant.
- **`SendMessage` bound method signature** — Extended to 7 args (added trailing `effort string`). All four frontend callsites (`ChatView` send / initial / question-skip, `QueueWatcher` queued send) updated.

### Removed
- **`default` alias row** — Redundant with `Empty/Default`. The CLI's `--model default` flag (forces account-tier default, bypassing `ANTHROPIC_MODEL` env) is a narrow enterprise-only use case. Users who need deterministic pinning should pick an explicit version ID instead.
- **Save/Reset footer buttons inside ModelSelector + EffortSelector dropdowns** — Replaced by the inline disk icons in `ControlButtonsRow`. Reverting to the agent default is now done by clicking the `(agent default)` row in the dropdown list.
- **`resolveModel()` helper and `defaultModelID` constant** (`internal/providers/claudecode.go`) — The custom `opus-sonnet` split is retired. The Claude CLI now handles `opusplan` natively (plan mode → opus, execution → sonnet), so ClaudeFu doesn't need its own split.

### Migrations
- **Migration 10 — `add-agent-model-attrs-to-schema`** — Idempotently inserts `AGENT_MODEL` and `AGENT_EFFORT` system attributes into `meta-schema.json` immediately after `AGENT_CROSS_WORKSPACE`. Existing agents retain blank values (= CLI default behavior) until the user explicitly saves a choice.

## [0.5.38] - 2026-04-14

### Changed
- **Permissions grid auto-layout** — Permission tiers with long entries (>= 22 chars) now render as a single column instead of the 3-column grid, preventing truncated/overlapping `Bash(...)` patterns.
- **Database permission set defaults to ON** — New installs now have database common + permissive tiers enabled by default.
- **Added `Bash(sqlc:*)` to database permissive tier.**
- **Removed `./` prefix from `db-query` and `db-migrate`** — These are on PATH, so `Bash(db-query:*)` is correct.

## [0.5.37] - 2026-04-12

### Fixed
- **Workspace rename not saving** — `SaveMetaSchema` rejected saves when the on-disk `meta-schema.json` was missing system attributes added in newer versions (e.g., `AGENT_CROSS_WORKSPACE`). Now auto-adds missing system attributes instead of rejecting.
- **Workspace name not updating after rename** — Display name came from `ws-{id}.json` which wasn't synced with the canonical `workspaces.json` registry. `LoadWorkspace` and `GetAllWorkspaces` now overlay names from the registry, and `LoadWorkspace` writes the corrected name back to heal discrepancies.
- **Workspace name comparison bug** — Name-change detection compared name against slug (always different), causing spurious `RenameWorkspace` calls on every save.
- **Frontend not refreshing after rename** — `refreshAgentsFromBackend` now also updates `workspaceName` in context and refreshes the workspace dropdown list.
- **Silent save errors** — Error dialog now shows the actual Go error message instead of generic "Failed to save".

## [0.5.36] - 2026-04-09

### Changed
- **Subtle cache health tinting on token stats** — The `cr` (cache read) value now shows a slight green-grey tint when cache reads exceed writes (healthy caching), and the `cw` (cache write) value shows a slight red-grey tint when writes exceed reads (cache miss/invalidation). Colors are deliberately muted for glance-ability without distraction.

## [0.5.35] - 2026-04-04

### Added
- **Cross-workspace messaging via spool directory** — Cross-workspace `AgentMessage` now uses append-only JSON files instead of direct SQLite writes, avoiding Syncthing conflicts on binary database files. Each message becomes a unique file at `~/.claudefu/inbox/spool/{recipient-id}/{timestamp}--{hostname}--{sender}--{uuid}.json`. Syncthing replicates the file, the receiver's `SpoolManager` imports it into local SQLite, then deletes the file.
- **`SpoolManager`** (`internal/mcpserver/spool.go`) — New component with fsnotify watcher, 500ms debounce, startup pending-file scan, atomic tmp-file writes, and idempotent SQLite inserts (`INSERT OR IGNORE`).
- **Hostname-stamped filenames** — Every outbound spool file includes the sending machine's hostname, providing forensic provenance and a deterministic self-write check (no time-based race windows).
- **Dual-layer ownership enforcement** — Only the machine whose workspace contains the recipient agent imports and deletes spool files. Senders never self-import; other machines leave foreign files for Syncthing to deliver. Enforced via two independent checks: `isOwnWrite` (hostname match in filename) and `isLocalAgent` (workspace membership).
- **Conflict file recovery** — On startup, `InboxManager.RecoverFromConflictFiles()` scans for leftover `.sync-conflict-*.db` files from the pre-spool approach, extracts any messages, imports them idempotently into the main DB, and renames the conflict file to `.recovered`.
- **`AgentRegistry.ReloadIfChanged()`** — Stat-based mtime check reloads `agents.json` from disk when Syncthing has updated it externally. Called at the top of `handleAgentMessage` so newly-enabled `AGENT_CROSS_WORKSPACE` flags are visible without restart.
- **Verbose MCP logging** — `handleAgentMessage` now logs registry lookup results, flag values, spool writes, and ownership decisions for easier debugging.

### Fixed
- **Cross-workspace messages silently lost** — Previous implementation had the sender write directly to a shared SQLite DB file, which Syncthing couldn't merge with the receiver's existing DB — one copy "won" and the other became a `.sync-conflict-*.db`. New spool architecture uses unique per-message JSON files that Syncthing replicates without conflict.
- **Sender self-importing its own writes** — Without a self-write guard, the sender's fsnotify watcher would see its own spool file, import it into its own SQLite, and delete the file before Syncthing could replicate — causing the receiver to only ever see an empty directory. Fixed by the hostname check.
- **Stale in-memory agent registry** — `AgentRegistry` was loaded once at startup and never reloaded, so `AGENT_CROSS_WORKSPACE=true` flags set on one machine and Syncthing-replicated to another weren't visible until ClaudeFu restarted.

## [0.5.34] - 2026-04-03

### Added
- **Cross-Workspace toggle UI** — New "Cross-Workspace" tab in Workspaces & Agents dialog with per-agent toggle to enable cross-workspace messaging. Writes `AGENT_CROSS_WORKSPACE` flag to global agent registry.
- **MCP Settings preview** — Tool Description Preview now shows cross-workspace agents in orange below workspace agents, matching what Claude sees in the tool description.

### Fixed
- **Schema save on cross-workspace tab** — `SaveMetaSchema` was running on every tab save, rejecting the stale schema that didn't have the new `AGENT_CROSS_WORKSPACE` system attribute. Now only saves schema on schema/workspace/agent tabs.

## [0.5.33] - 2026-04-03

### Added
- **Cross-workspace AgentMessage** — Agents can now send messages to agents in other workspaces via the global registry. Gated by `AGENT_CROSS_WORKSPACE=true` meta attribute on the target agent. Messages land in the target's inbox SQLite DB for Syncthing replication to other machines. Tool descriptions show a "Cross-workspace agents:" section.
- **Load Recent buttons** — Replaced ambiguous "Load older messages" with explicit count buttons (100, 200, 300, 400, 500, All) at the top of conversations. Each button re-fetches the last N messages — no offset tracking needed.

### Fixed
- **Load More pagination** — Fixed offset calculation that included carrier messages (tool_result-only) in the count, causing wrong pages to load. Backend now returns `displayCount` separately from total message count.

### Changed
- **Token stats labels** — Renamed `read`/`write` to `cache-read`/`cache-write` in per-turn token usage display for clarity.

## [0.5.32] - 2026-04-03

### Added
- **Per-machine proxy settings** — Proxy configuration (enabled, port, cache fix, TTL, logging) now scoped per hostname via `machineSettings` map in settings.json. Each machine reads its own entry, falling back to top-level defaults. Prevents Syncthing from overwriting proxy config across machines.
- **Build script** — `./scripts/build-claudefu.sh` for one-command production builds (generates Wails bindings + builds macOS universal .app).

## [0.5.31] - 2026-04-02

### Added
- **Per-turn token usage stats** — Small grey monospace line after each Claude turn in ChatView showing output tokens, cache read/write counts, and TTL breakdown (1h vs 5m). Only shown on the last assistant message per turn to avoid noise from intermediate tool calls.
- **CacheCreation type** — Frontend TypeScript types now include `cache_creation` with `ephemeral_1h_input_tokens` and `ephemeral_5m_input_tokens` fields, matching the Go backend.

## [0.5.30] - 2026-04-02

### Fixed
- **Proxy log dir tilde expansion** — Settings with `~/` paths (e.g., `~/.claudefu/proxy_logs`) now correctly expand to the real home directory. Previously Go's stdlib treated `~` as a literal character, causing log writes to silently fail.
- **Debug env var logging** — `buildEnvironment()` now logs all custom environment variables being injected into Claude CLI processes (values truncated for security). Helps diagnose proxy and ANTHROPIC_BASE_URL issues.

## [0.5.29] - 2026-04-01

### Added
- **Live subagent streaming** — SubagentWatcher now wired into session lifecycle. When a subagent (Task/Agent tool) is running, its JSONL messages stream live into the ToolDetailPane conversation panel with auto-scroll and LIVE badge. Falls back to on-demand disk loading for completed subagents.
- **Improved Agent tool display** — ToolCallBlock shows subagent_type as label (Plan, Explore, etc.) instead of generic "Subagent". ToolDetailPane shows structured input with type badge, description heading, and readable prompt text.

### Fixed
- **Task → Agent tool rename** — Claude Code 2.1.90 renamed the `Task` tool to `Agent`. Added `Agent` as alias throughout ToolCallBlock and ToolDetailPane so both old and new tool names work.

## [0.5.28] - 2026-04-01

### Fixed
- **ExitPlanMode handles Plan subagent callers** — Claude Code now delegates planning to Plan subagents that call our MCP ExitPlanMode directly. Previously this caused blank plan dialogs and hangs because the tool_use_id was in the subagent JSONL (not parent) and no plan file was written. Now falls back to scanning subagent JSONLs for the tool_use_id and extracts plan content from assistant message text. Skips synthetic parent JSONL write and 1500ms delay for subagent callers.

## [0.5.26] - 2026-04-01

### Added
- **Configurable Claude CLI command** — Global Settings → Environment tab now has a "Claude CLI Command" field. Set a custom binary name (e.g., `claude-patched`) or full path (e.g., `/usr/local/bin/claude-nightly`) to override the default `claude` binary. Takes effect immediately on save — no restart required. Useful for running patched or alternate Claude Code builds.

## [0.5.25] - 2026-03-31

### Fixed
- **Selected sessions preserved on reload** — `ReloadCurrentWorkspace` was missing `populateWorkspaceFromState`, causing selected sessions to disappear after agent reorder, MCP settings save, or meta dialog save.

## [0.5.24] - 2026-03-31

### Fixed
- **Reorder saves via CMD-S** — Main Save button and CMD-S shortcut now apply agent reorder alongside schema/meta changes. Previously only the "Apply Order" button in the Reorder tab worked.

## [0.5.23] - 2026-03-26

### Changed
- **Inbox migrated to per-agent storage** — Inbox messages now stored per-agent (`~/.claudefu/inbox/agents/{agent_id}.db`) instead of per-workspace. Messages follow the agent across workspaces. Old workspace DBs auto-migrated on first load and renamed to `.migrated`. Matches the backlog storage pattern.

## [0.5.22] - 2026-03-26

### Fixed
- **Sifu auto-promoted to index 0** — `EnsureSifuAgent` now prepends instead of appends. Existing workspaces with misplaced sifu are auto-corrected on load. Reorder tab also auto-promotes on open.

## [0.5.21] - 2026-03-26

### Added
- **Agent reordering** — New "Reorder" tab in Workspaces & Agents dialog. Up/down buttons to rearrange agents. Sifu agents pinned first. Order persists to workspace JSON, affects sidebar display and CMD+{n} shortcuts.
- **Duplicate session** — Copy any session from the Sessions dialog. Duplicates the JSONL file with a new UUID and appends " copy" to the session name. Duplicate button (copy icon) on each session row, turns orange on hover.
- **Debug logging for workspace saves** — `SaveWorkspace` and `AddAgent` now log agent count, file path, and byte count to diagnose persistence issues.

### Changed
- **CMD-R refreshes session messages** — CMD-R now reloads the current session's messages from disk (useful for Syncthing-synced sessions). Previously it reloaded the workspace config.
- **CMD-Option-R fixed** — Option key detection now uses `e.code` instead of `e.key` (macOS Option+R produces `®`, not `r`).

## [0.5.20] - 2026-03-25

### Added
- **Expanded permission sets (8 → 16)** — New sets: Search & Transform (rg, fd, jq, yq), GitHub CLI (gh), Rust (cargo, rustc, rustup), Network (curl, dig, openssl, ssh), Database (sqlite3, psql, redis-cli, prisma), Deploy (fly, kubectl, terraform, helm), System (brew, which, env, kill). Expanded existing: Files (+sed, awk, echo, diff, sort, xargs), Git (+git -C, switch, restore), Go (+go mod init, go work), Node (+npx tsc, prisma, eslint), Docker (+docker compose), Make (+cmake, buf), Python (+uv, twine).
- **Better defaults** — Git and Files now enable permissive tier by default. Go and Node enable common+permissive. Search, Network, GitHub, and System enable common tier. Safer out-of-the-box experience for everyday development.
- **Auto-migrate custom → built-in** — On load, entries in the Custom permission set that match a built-in set are automatically moved to their proper home. Cleans up custom sets as new built-in sets are added.
- **CMD+Option+R hard reload** — Full app re-initialization with splash screen. Reloads workspace from disk, restarts watchers, clears all caches. Like restarting the app without quitting.

## [0.5.19] - 2026-03-25

### Added
- **Delete from message** — Truncate a session from any user message downward. Hover a user message to reveal a trash icon (orange, turns red on hover) next to the copy button. Confirmation dialog required. Removes the selected message and all subsequent messages from the JSONL file. Useful for pruning exploratory chat that doesn't need to persist in conversation history.

## [0.5.18] - 2026-03-25

### Fixed
- **Terminal padding overflow** — Terminal content no longer scrolls past the bottom. Separated padding wrapper from xterm container so FitAddon measures the correct usable space.
- **Terminal tab shortcut changed to CMD+Shift+Up/Down** — CMD+Up/Down conflicted with input area navigation; now requires Shift modifier.

## [0.5.17] - 2026-03-25

### Improved
- **Terminal tabs on left side** — Tab list moved from right to left for easier mouse/keyboard access.
- **Terminal labels show folder name** — Tabs display the folder basename (e.g., `api-metaphori-ai`) instead of generic "Terminal 1". Dynamically updates via OSC 7 when you `cd` to a new directory.
- **CMD+Up/Down terminal switching** — Navigate between multiple terminal tabs with keyboard shortcuts (wraps around at edges).
- **Terminal even padding** — Uniform 10px padding on all sides of the terminal content area.

## [0.5.16] - 2026-03-25

### Fixed
- **Permissions Directories tab scrollable** — Directory lists now scroll when many folders are added (was clipped by `overflow: hidden`). Each list section has 200px max-height with independent scroll.
- **Template {{ AGENT_SLUG }} and {{ AGENT_ID }} substitution** — Sifu CLAUDE.md generation now correctly substitutes the sifu agent's own identity placeholders. Previously these passed through unsubstituted because `collectAgentMeta` for the sifu folder wasn't merged into workspace values.
- **ScaffoldAgent syncs slug to registry** — `ScaffoldAgent` now calls `UpdateAgentSlug` to persist the computed slug (matching `AddAgent` behavior). Without this, `collectAgentMeta` couldn't find `AGENT_SLUG` for later template operations.

## [0.5.15] - 2026-03-24

### Added
- **Sifu auto-permissions** — On workspace load + agent add/remove, Sifu permissions auto-refresh: merges all workspace agent folders as `additionalDirectories` AND merges each agent's `toolPermissions` (union per set/tier). Sifu inherits all agents' tool access.
- **Sifu three-dot menu** — Two orange items for sifu agents only:
  - "Refresh Permissions" — safe, merges agent folders + tool permissions
  - "Regenerate CLAUDE.md" — regenerates from SIFU.md templates (user-triggered only)
- **RefreshSifuPermissions** — Lightweight bound method for permissions-only refresh (no CLAUDE.md overwrite).

### Changed
- **CLAUDE.md never auto-regenerated** — `EnsureSifuAgent` only refreshes permissions on load. CLAUDE.md regeneration is user-triggered via the three-dot menu "Regenerate CLAUDE.md" option.

### Fixed
- **Permission tier null crash** — Merged toolPermission sets could have null `common`/`permissive`/`yolo` arrays. Backend now initializes empty arrays for missing tiers. Frontend `ensureToolPermission` defensively handles null fields (not just undefined).

## [0.5.14] - 2026-03-24

### Fixed
- **Scaffold project dir detection** — Check directory existence instead of `sessions-index.json` (which newer Claude Code versions no longer create). Prevents false "will create" prompts for existing projects.

## [0.5.13] - 2026-03-24

### Added
- **Custom `~/.claudefu/bashrc`** — If this file exists, it is sourced for PATH resolution instead of the login shell. Lets users curate a clean PATH without macOS/Apple system paths. Falls back to login shell if not present.

## [0.5.12] - 2026-03-24

### Fixed
- **Shell PATH resolution for GUI app** — macOS GUI apps inherit minimal PATH from launchd (`/usr/bin:/bin:/usr/sbin:/sbin`), missing Homebrew, Go, nvm, cargo, pyenv, etc. ClaudeFu now resolves the user's full PATH from their login shell at startup and injects it into all spawned Claude CLI processes, MCP AgentQuery/SelfQuery subprocesses, and MetalogsQuery commands.

## [0.5.11] - 2026-03-23

### Changed
- **Centralized template engine** — Scaffold CLAUDE.md creation now uses `workspace.ProcessTemplate()` — same `{{ KEY }}` engine as Sifu template generation. No duplicate replacement logic.
- **Consistent `{{ KEY }}` syntax** — Default CLAUDE.md template migrated from `{KEY}` to `{{ KEY }}` format. All templates use the same substitution pattern.

### Fixed
- **Agent order preserved** — Removed alphabetical sort from sidebar. Sifu pinned first, all other agents preserve user's insertion order from workspace JSON. CMD-{n} shortcuts match display order.
- **Case-preserving Slugify** — `Slugify()` no longer lowercases. User's custom slug casing is preserved.
- **Scaffold skips CLAUDE.md for sifu** — Sifu agents get CLAUDE.md from template engine (SIFU.md + SIFU_AGENT.md), not the generic default template. Generated immediately during scaffold, no reload needed.
- **SIFU.md template save** — Fixed stale closure in GlobalSettingsDialog useCallback — `sifuTemplateMD` and `sifuAgentTemplateMD` added to dependency array.

### Improved
- **Sifu sidebar styling** — Dual ClaudeFu icons (before + after slug), bold slug text, warm orange tinted background (darker on selected).
- **Selected agent bold** — Regular agents show bold slug when selected for better visibility.

## [0.5.10] - 2026-03-23

### Added
- **Self-update system** — App checks GitHub Releases on startup, downloads update ZIP in background, stages in `~/.claudefu/updates/`. Menu dynamically changes from "Check for Updates..." to "Restart to Update to vX.X.X..." when ready. Atomic `.app` bundle swap with rollback on failure.
- **SHA256 verification** — Downloads `checksums.json` from GitHub Release assets to verify ZIP integrity before extraction. Gracefully skips if not present (pre-0.5.10 releases).
- **Release script checksums.json** — Both `release.sh` and `release-unsigned.sh` now generate and upload `checksums.json` alongside the ZIP artifact.

### Fixed
- **Agent order preserved** — Removed alphabetical sort from sidebar. Sifu pinned first, all other agents preserve user's insertion order from workspace JSON. CMD-{n} shortcuts match display order.
- **Case-preserving Slugify** — `Slugify()` no longer lowercases. `"TrueMemory BFF"` → `"TrueMemory-BFF"` instead of `"truememory-bff"`. User's custom slug casing is preserved.

## [0.5.9] - 2026-03-23

### Added
- **Sifu Phase 2: Template Engine** — `{{ KEY }}` substitution engine (`internal/workspace/template_engine.go`) with `ProcessTemplate`, `ParseAtReferences`, `GenerateSifuClaudeMD`, and `RefreshSifuAgent`. Generates Sifu CLAUDE.md from SIFU.md + SIFU_AGENT.md templates with workspace meta, agent meta, and collected `{{ AT_INCLUDE_REFS }}` / `{{ AGENT_AT_INCLUDE_REFS }}`.
- **Default Sifu templates** — `default_sifu.md` and `default_sifu_agent.md` embedded via `go:embed`, copied to `~/.claudefu/default-templates/` on first launch.
- **EnsureSifuAgent generates CLAUDE.md** — If Sifu folder exists but CLAUDE.md is missing, auto-generates from templates.
- **Global Settings: SIFU.md + SIFU_AGENT.md tabs** — Edit Sifu templates in Global Settings dialog, same edit/preview pattern as CLAUDE.md tabs.
- **Sifu TDA updated** — `claudefu-sifu.tda.svml.md` Section 8 fully specified with engine design, pipeline, default templates, UI integration.

## [0.5.8] - 2026-03-23

### Added
- **Agent Type system** — `Agent.Type` field (`"agent"` default, `"sifu"`). Stored as `AGENT_TYPE` in registry meta. `PopulateAgentsFromRegistry` fills it on workspace load. Helpers: `GetType()`, `IsSifu()`.
- **Sifu lifecycle (Phase 1)** — `Manager.EnsureSifuAgent()` creates Sifu folder, registers agent with `AGENT_TYPE=sifu`, adds to workspace. Called automatically during workspace load and switch when `SifuEnabled=true` and `WORKSPACE_SIFU_SLUG` is set.
- **Sidebar Sifu ordering** — Sifu agents sort first in sidebar, then alphabetical by slug. Icon badge (claude-fu-icon.png) + bold slug for sifu agents.
- **CMD-{n} alignment** — Keyboard shortcuts now use sorted agent order matching sidebar display.
- **Migration 9** — Adds `AGENT_TYPE` system attribute to meta-schema.
- **Sifu TDA** — New `claudefu-sifu.tda.svml.md` documenting the agent type system, Sifu lifecycle, template system design, and future typed agents.

## [0.5.7] - 2026-03-23

### Added
- **Add Agent dialog** — "+ Claude Code Agent" button now opens a dialog showing all known agents from the registry (minus ones already in workspace). Filter by slug, click to add. "+ New" button for browsing new folders.

### Fixed
- **Sifu Folder live update** — Derived Sifu Folder path in Workspaces & Agents dialog now updates on every keystroke instead of only after save.
- **WorkspaceMetaDialog TDZ error** — Fixed `getWsValue` reference before initialization crash when opening Workspaces & Agents dialog.
- **Agents tab defaults** — Workspace filter defaults to current workspace. Agent dropdown starts on "Select Agent".

## [0.5.6] - 2026-03-23

### Changed
- **AGENT_NAME removed — AGENT_SLUG is the single identifier** — Removed `Agent.Name` field entirely. `AGENT_SLUG` is now the one identifier displayed in sidebar, MCP tool descriptions, menus, and templates. No separate "display name" concept.
- **MCPSlug/MCPDescription → Slug/Description** — Renamed `Agent.MCPSlug` → `Agent.Slug` and `Agent.MCPDescription` → `Agent.Description` for NAMES consistency. No "MCP" prefix — these are agent-level fields.
- **Cross-UI refresh** — Added `ReloadCurrentWorkspace` bound method and `refreshAgentsFromBackend()` in App.tsx. MCP Settings and Workspaces & Agents dialog both call it after save, ensuring Sidebar and all UIs see fresh data from registry.
- **MCP Settings slug removed** — Custom slug field removed from MCP Settings pane. Slug is managed exclusively in Workspaces & Agents dialog. MCP Settings retains only enabled toggle and description.
- **WorkspaceMetaDialog moved to App.tsx** — Moved from Sidebar for direct access to `refreshAgentsFromBackend`. Sidebar passes `onOpenWorkspaceMeta` callback.
- **Agent save fix** — System attrs (`AGENT_SLUG`) no longer filtered out during save in Workspaces & Agents dialog.
- **Agents tab defaults** — Workspace filter defaults to current workspace. Agent dropdown starts on "Select Agent" (blank) instead of first agent.
- **Migrations 7+8** — Remove AGENT_NAME from registry meta and schema. Fix AGENT_SLUG description from "MCP identifier slug" to "Agent identifier".

## [0.5.5] - 2026-03-23

### Changed
- **NAMES audit — 17 renames + 2 deletions** — Renamed ambiguous methods across codebase and TDAs:
  - `ReconcileWorkspace` → `SyncAgentIDsFromRegistry` (clarity on what's reconciled)
  - `MigrateWorkspace` → `UpgradeWorkspaceSchema` (not a data migration)
  - `MigrateWorkspaceRuntimeFields` → `ExtractRuntimeToStateFile` (clear action)
  - `GetAllAgentEntries/AllEntries` → `GetAllAgentInfo/GetAllInfo` (consistent Get prefix)
  - `AllAgentSlugs/AllSlugs` → `GetAllAgentSlugs/GetAllSlugs` (consistent Get prefix)
  - `SyncWorkspaceName` → `UpdateWorkspaceRegistryName` (directional clarity)
  - `EnsureMeta` → `InitMetaIfNil` (specific action)
  - Bound methods: `Get*RegistryInfo` → `Get*Meta`, `UpdateAgentRegistryMeta` → `UpdateAgentMeta` (no implementation detail leakage)
  - Deleted: `MigrateCurrentJSON` (dead code), `SaveWorkspaceWithRename` (legacy no-op)
- **MCPDescription → registry** — Agent description stored in registry `AGENT_DESCRIPTION` meta, not workspace JSON. MCP Settings pane saves to registry via `UpdateAgentMeta`. `PopulateAgentsFromRegistry` fills `MCPDescription` on workspace load.

## [0.5.4] - 2026-03-23

### Changed
- **Pure deserialization Load() methods** — Stripped all inline migration logic from `registry.go`, `workspace_registry.go`, and `meta_schema.go` `Load()` methods. All migrations now run exclusively through the sequential migration system (`migrations.go`). Load() is read → unmarshal → done. Removed dead `PopulateFromWorkspaceFiles` method (-233 lines).

## [0.5.3] - 2026-03-23

### Added
- **Sequential migration system** — New `internal/workspace/migrations.go` with numbered, append-only migrations tracked in `~/.claudefu/migration-state.json`. Six migrations extracted covering agents v1→v2, current.json relocation, workspace registry population, camelCase→ALL_CAPS meta, and system attribute enforcement.

### Changed
- **Manager encapsulation** — All three registries (AgentRegistry, WorkspaceRegistry, MetaSchemaManager) are now private fields on Manager. All access goes through named Manager methods (`GetAgentInfo`, `FindAgentBySlug`, `UpdateWorkspaceMeta`, `GetMetaSchema`, etc.). No external code can reach registries directly.
- **MCP uses Manager** — MCPService replaced `registry *AgentRegistry` field with `manager *Manager`. Handlers use `s.manager.FindAgentBySlug()` and `s.manager.FindAgentByID()` instead of direct registry calls.
- **app_agent.go simplified** — All `a.workspace.Registry.*` calls replaced with Manager methods (`GetAgentInfo`, `UpdateAgentIdentity`).
- **app_workspace.go simplified** — `ReconcileWorkspace` called via Manager, not direct registry access.

## [0.5.2] - 2026-03-23

### Changed
- **AgentInfo NAMES fix** — Flattened `AgentInfo` struct to match `WorkspaceInfo`: removed dedicated `Name`, `Slug` fields, all values stored in `meta` map with ALL_CAPS keys (`AGENT_NAME`, `AGENT_SLUG`). Auto-migrates old camelCase fields on startup. Full NAMES consistency across both registries.

## [0.5.1] - 2026-03-23

### Added
- **File attribute type** — Meta schema now supports `file` type alongside text/textarea/folder. File type renders a text input + Browse button using native file picker (vs directory picker for folder type).

### Changed
- **WorkspaceInfo NAMES fix** — Flattened `WorkspaceInfo` struct: removed dedicated `name`, `slug`, `sifuName`, `sifuSlug` fields. All values now stored in `meta` map with ALL_CAPS keys matching attribute definitions (e.g., `WORKSPACE_NAME`, `WORKSPACE_SIFU_SLUG`). Eliminates NAMES violation where JSON keys were camelCase but attributes were ALL_CAPS.
- **Workspace registry migration** — On startup, automatically migrates old camelCase fields (`name`→`WORKSPACE_NAME`, `slug`→`WORKSPACE_SLUG`, etc.) into `meta` map. One-time migration, persisted immediately.
- **Browse paths normalized** — Folder and file Browse results in Workspaces & Agents dialog now normalize to `~/` prefix via `NormalizeDirPath`.
- **Removed default AGENT_TDA_ROOT and AGENT_MODULE** — Only `AGENT_DESCRIPTION` ships as a default custom agent attribute. Users add others via Schema tab.

## [0.5.0] - 2026-03-23

### Added
- **Meta Schema System** — Global attribute definitions (`~/.claudefu/meta-schema.json`) for workspace and agent metadata. System attributes (`system: true`) are non-removable; custom attributes are user-defined with ALL_CAPS names, text/textarea/folder types, and descriptions. Defaults loaded from embedded `default_meta_schema.json`.
- **Workspace Registry** — Centralized workspace metadata (`~/.claudefu/workspaces.json`) mirroring the agents.json pattern. Stores per-workspace slug, description, Sifu name/slug, and custom meta values. Auto-populates from existing workspace files on first startup.
- **Agent Meta Extension** — Added `meta` map to `AgentInfo` in agents.json for custom per-agent attribute values (backwards compatible).
- **Workspaces & Agents Dialog** — New global dialog accessible from sidebar with four tabs: Workspace Schema, Agent Schema, Workspaces (dropdown selector with field editor), and Agents (dropdown selector with workspace filter). Supports text, textarea, and folder input types with Browse button.
- **Copy path button in Permissions directories** — Each directory row (global and agent) now has a copy-to-clipboard button next to the remove/lock icon. Shows green checkmark for 2s on success.

### Fixed
- **Dialog backdrop drag-close bug** — Dialogs and slide-in panes no longer close when a text selection drag ends outside the dialog. Tracks mousedown origin so only deliberate backdrop clicks close the modal. Fixes DialogBase (all 12+ dialogs) and SlideInPane (tool detail, MCP settings, backlog, @references).
- **DirectoryRow render loop** — Moved DirectoryRow to module-level component to prevent unmount/remount cycle when copy state changed.
- **Sifu tab alignment** — Fixed text centering in Global Settings Sifu tab; labels and descriptions now left-aligned.

## [0.4.31] - 2026-03-19

### Changed
- **useErrorListeners hook** — Extracted auth:expired and rate:limited DOM event listeners from `useKeyboardShortcuts` into dedicated `useErrorListeners` hook. NAMES principle: each hook does what its name says.

## [0.4.30] - 2026-03-19

### Added
- **Rate limit detection** — Detects Claude CLI "hit your limit" errors and shows a dialog with the reset time. Same event chain pattern as auth:expired (backend emit → useWailsEvents → DOM event → useKeyboardShortcuts → App dialog).

## [0.4.29] - 2026-03-19

### Added
- **@ References Viewer** — New SlideInPane that parses `@/path/to/file` references from both agent and global CLAUDE.md files. Displays grouped list with drill-down preview using markdown rendering. Accessible via @ icon button in ControlButtonsRow.

## [0.4.28] - 2026-03-19

### Changed
- **App.tsx refactoring (Phase 1)** — Extracted 5 concerns from AppContent (1,832 → 1,153 lines, -37%):
  - `useNotifications` hook — notification toast + history + MCP subscription + update checks
  - `useMenuEvents` hook — 15 native macOS menu event subscriptions
  - `useKeyboardShortcuts` hook — CMD-N/R/1-9, Ctrl-`, Ctrl-Shift-D shortcuts
  - `StartupView` + `AuthView` components — self-contained view extractions
  - `NotificationToast` + `NotificationsDialog` components — presentational extractions
- Menu event handlers no longer duplicate workspace switch/create logic inline — they delegate to shared handlers, eliminating code duplication.

## [0.4.27] - 2026-03-19

### Fixed
- **Terminal keyboard handling** — Backspace, Alt+Left/Right word navigation now work correctly. Set `TERM=xterm-256color` for PTY, enabled `macOptionIsMeta` for Alt key, and added custom Alt+Arrow handlers for word-jump escape sequences.
- **Terminal left padding** — Added 10px left padding so text isn't flush against the window border.

## [0.4.26] - 2026-03-18

### Fixed
- **Agent name from registry** — Adding an existing agent (from agents.json) to a new workspace now uses the canonical name and slug from the global registry instead of deriving from the folder basename.

## [0.4.25] - 2026-03-18

### Fixed
- **Notarized build** — Re-release with proper Apple notarization for macOS Gatekeeper.

## [0.4.24] - 2026-03-17

### Added
- **Model selector** — Per-prompt model selector in ControlButtonsRow with 7 options: Opus 4.6 [1M], Opus Plan [1M], Sonnet 4.6 [1M] (1M context), and Opus 4.6, Opus Plan, Sonnet 4.6, Haiku 4.5 (200K context). Default Opus [1M] omits `--model` flag entirely.

### Changed
- **ExitPlanMode JSONL flush delay** — Increased from 500ms to 1500ms to ensure write is fully persisted before Claude resumes.
- **SendMessage bound method** — Now accepts `model` as 6th parameter, passed directly from frontend per-prompt selection to Claude CLI `--model` flag.

## [0.4.23] - 2026-03-17

### Fixed
- **ExitPlanMode JSONL structure — complete context reset** — Synthetic JSONL entries were missing `parentUuid`, `isSidechain`, `sessionId`, `sourceToolAssistantUUID`, `cwd`, `slug`, and `userType` fields. Claude Code requires these to link the tool_result back to the assistant's tool_use call; without them it discards the conversation chain and starts fresh (full context reset, not compaction). `FindLatestToolUseID` now also returns the assistant message UUID for use as `parentUuid`.

## [0.4.22] - 2026-03-14

### Added
- **Slash command passthrough** — `/context` and `/compact` commands pass through to Claude CLI. Output displayed as transient markdown-rendered inline messages (not persisted to JSONL). Backend `RunSlashCommand` method with ANSI code stripping.

### Fixed
- **1M context window** — Updated token metrics from 200K to 1M context window. "Left until compact" now shows both percentage and token count based on 33K autocompact buffer.
- **ExitPlanMode race condition** — Added 500ms delay after JSONL write before returning MCP result, ensuring Claude CLI reads the synced plan state transition.
- **Inbox store race condition** — `Stop()` no longer closes inbox/backlog SQLite databases. DBs remain open across `Restart()` to prevent message loss when tool calls arrive between stop and start. New `CloseStores()` for clean app shutdown.

### Removed
- **MCP slug row in sidebar** — Removed the link icon + agent slug row that appeared under session names.

## [0.4.21] - 2026-03-12

### Added
- **MetalogsQuery MCP tool** — Agents can now query the Metalogs log aggregation system via `mcp__claudefu__MetalogsQuery`. Filters by `site`, `layer`, `level`, `collection`, `contains`, `since` (default `1h`), and `limit` (default `50`). Disabled by default; enable in MCP Settings → Tool Availability. Requires `~/go/bin/metalogs` CLI.

### Improved
- **Workspace file cleanup (v4 slim format)** — Workspace JSON files no longer duplicate agent `name` and `folder` (already canonical in `agents.json`). Agents array now stores only `id`, `watchMode`, `mcpEnabled`, `mcpDescription`. On load, agents are enriched from the registry via `EnrichWorkspaceAgents`. Old-format workspaces (v0–v3) load identically; first save rewrites to v4. Removes `Created` timestamp from workspace files.
- **`agents.json` sorted case-insensitively by folder path** — Previously sorted by raw ASCII byte value, placing uppercase paths (`TrueMemory`) before lowercase (`anyscale`). Now uses case-insensitive sort so all paths interleave naturally. Applied to all write paths (`GetOrCreateID`, `UpdateAgentMeta`, `ReconcileWorkspace`, etc.).
- **Agent rename persists to `agents.json`** — Renaming an agent from the sidebar (inline edit, rename dialog, or macOS menu) now calls the backend `UpdateAgent`, keeping `agents.json` name/slug in sync. Previously only `ManageAgentsDialog` persisted renames.

## [0.4.20] - 2026-03-10

### Fixed
- **Project path encoding matches Claude Code exactly** — Claude CLI encodes folder paths by replacing *every* non-alphanumeric character with `-` (`/[^a-zA-Z0-9]/g → "-"`), but ClaudeFu only replaced `/` and `_`. Projects with dots, spaces, or other special characters in their path (e.g., `hello.world`) would fail to match their session directory. Fixed all 4 packages (`workspace`, `session`, `watcher`, `scaffold`) to use `regexp.MustCompile("[^a-zA-Z0-9]")`. Found by inspecting Claude Code's npm source via `npm pack`.

### Added
- **Auth expired modal** — When Claude CLI returns an OAuth 401 (`authentication_failed`), ClaudeFu now shows a modal telling the user to run `/login` in Claude Code terminal. Previously the error was silently swallowed. Backend emits `auth:expired` event, extracted `emitResponseComplete()` helper to DRY two identical blocks in `app_claude.go`.

## [0.4.19] - 2026-03-09

### Fixed
- **ExitPlanMode JSONL structure alignment** — Claude Code's plan mode tracker expects `toolUseResult: {plan, isAgent, filePath}` but our MCP ExitPlanMode returned a generic text result written as `toolUseResult: [{type:"text",...}]`, causing Claude to loop calling ExitPlanMode thinking plan mode was still active. Fixed by writing a synthetic JSONL entry matching the built-in format before returning the MCP result. Added `WritePlanReviewResult()` and `FindLatestToolUseID()` to `jsonl_patch.go`, wired `activeSessionGetter` through MCPService for session context resolution.

### Added
- **Alignment feedback on plan accept** — Users can now provide optional alignment notes when accepting a plan (not just when rejecting). Feedback appears as `ADDITIONAL ALIGNMENT FEEDBACK:` in the JSONL content, guiding Claude's implementation. Textarea placeholder and accept button label update dynamically.

## [0.4.18] - 2026-03-07

### Fixed
- **Draft persistence actually works across agent switches** — The v0.4.14 implementation was broken because `ChatView` has a React `key` prop including `agentId`, causing full component remount on agent switch. The old `prevAgentIdRef` approach never detected changes (ref initialized to the *new* agent on mount). Fixed by lifting the `draftsRef` Map to `App.tsx` (survives remounts) and using mount/unmount lifecycle: restore draft on mount, save to `draftsRef` + localStorage on unmount. Added `onInputChange` callback from `InputArea` to keep the current draft ref in sync.

### Improved
- **Extracted Slack changelog posting into standalone script** — Split `scripts/release.sh` Slack posting logic (~90 lines) into `scripts/post-changelog.sh` for ad-hoc use (e.g., `./scripts/post-changelog.sh v0.4.16`). Release script now calls it as a non-fatal step.

## [0.4.17] - 2026-03-07

### Fixed
- **Concurrent map panic in SaveWorkspaceState** — `SetActiveSession` writes to the `AgentSessions` map while `SaveWorkspaceState` serializes it via `json.MarshalIndent`, causing a concurrent map read/write panic. Fixed by snapshotting the map before serialization.

### Improved
- **Enhanced MCP debug logging** — `findMCPEnabledAgent` now logs all available agents (with slug and MCP status) when no match is found, making slug mismatches easier to diagnose. Inbox message persistence and retrieval now log success/failure with agent IDs.
- **Plan file debug logging** — `GetPlanFilePath` and `TouchPlanFile` now log at every exit point, helping diagnose "no plan file" issues when sessions lack slugs.
- **README dev setup** — Added missing `go install wails` instruction to development setup steps.
- **Release script Slack posting** — Split changelog into multiple Slack messages to avoid the 3000-character block limit that was truncating release notes.

## [0.4.16] - 2026-03-07

### Fixed
- **Permission path handling — normalize, expand, and convert** — Three new utility functions (`NormalizePath`, `ExpandPath`, `ToClaudeSettingsPath`) fix two bugs: (1) `--add-dir ~/svml` passed literal `~` to CLI because Go's `exec.Command` doesn't expand shell tilde, (2) `SyncToClaudeSettings` wrote `/Users/jasdeep/svml` which Claude Code interpreted as project-relative (gitignore syntax: `/path` = project-relative, `//path` = absolute). Paths are now stored in canonical `~/relative` format, expanded to real filesystem paths for `--add-dir`, and converted to gitignore syntax (`~/` or `//`) for `settings.local.json`.
- **Duplicate directory entries auto-consolidated** — Entering both `~/svml` and `/Users/jasdeep/svml` previously created duplicate entries. Paths are now normalized on read (in-memory) so duplicates collapse immediately, and persist on next save. Covers v1→v2 migration and import-from-Claude paths too.
- **Auto-sync permissions to settings.local.json on save** — `SaveAgentPermissions` now automatically syncs to Claude's `settings.local.json` after saving (best-effort, doesn't fail the save). Removed the manual "Sync to settings.local" button from the UI since every save now triggers sync.
- **Directory browse shows canonical paths** — Browsing for a directory via native file picker now normalizes the result (e.g., `/Users/jasdeep/svml` → `~/svml`) before displaying in the UI.

## [0.4.15] - 2026-03-05

### Fixed
- **"Inject into Prompt" button in Inbox dialog now works** — Previously clicked "Inject into Prompt" sent the message directly to Claude CLI via backend, bypassing the input area entirely. Now it prepends the formatted message into InputArea for user review and editing before sending. Message stays in inbox (marked as read) for future reference. Uses the established custom DOM event pattern (`claudefu:inject-into-prompt`) for Sidebar→ChatView communication.

## [0.4.14] - 2026-03-05

### Added
- **Message draft persistence across agent switches** — Typing a message in one agent and switching to another no longer loses the draft. Drafts (text + file attachments) are saved per-agent in memory and restored when switching back. Text drafts also persist to localStorage so they survive app restarts. Image attachments are excluded from localStorage to avoid quota limits but are preserved for same-session agent switches.

## [0.4.13] - 2026-03-05

### Fixed
- **Syncthing sync conflicts on runtime state files** — Per-machine ephemeral state (selected session, current workspace, last-viewed timestamps) was stored in synced config files, causing constant `*-sync-conflict-*` files when using ClaudeFu on multiple machines. Decoupled runtime state into `~/.claudefu/local/` which can be `.stignore`d:
  - `session-views.json` → `local/session-views.json` (last-viewed timestamps, written every session click)
  - `current.json` → `local/current.json` (active workspace ID, written every workspace switch)
  - Workspace runtime fields (`selectedSession`, `lastOpened`, per-agent `selectedSessionId`) → `local/workspace-state/{workspace_id}.json`
  - Shared data (workspaces, agents, inbox, backlog, settings) remains in synced root — only ephemeral view state moves
  - One-time automatic migration on first launch: old files moved to new locations if not already present
  - `SaveWorkspace()` now strips runtime fields via copy-and-strip pattern, keeping in-memory structs populated for frontend/menu while writing clean config-only JSON to disk
  - Zero frontend changes required — backend populates in-memory workspace from state file on load

## [0.4.12] - 2026-03-03

### Added
- **Cross-Workspace MCP Agent Resolution** — MCP tools (BacklogAdd, BacklogList, etc.) now resolve agents across all workspaces, not just the active one
  - `resolveAgentID()` upgraded with 4-step resolution chain: UUID fast path → workspace slug → registry slug → "Did you mean?" error
  - Agents can pass their UUID directly as `from_agent` for instant resolution without slug lookup
  - Global registry stores slug/name metadata alongside UUIDs for cross-workspace slug matching
  - "Did you mean?" errors with substring-matched suggestions when agent not found

- **Registry v2 Format** — Agent registry upgraded from `folder → UUID` to `folder → {id, slug, name}`
  - Automatic v1→v2 migration on load (transparent, preserves all existing entries)
  - New methods: `FindByID`, `FindBySlug`, `AllSlugs`, `UpdateAgentMeta`, `GetInfo`
  - **Canonical slug (first-write-wins)**: Registry slug set once on first registration and preserved across workspaces. Same folder added to a different workspace with a different name won't overwrite the canonical slug. Only explicit user edits via `UpdateAgent` change it.

- **CLAUDE.md Agent Identity Template Variables** — New agents automatically get `{AGENT_ID}` and `{AGENT_SLUG}` in their scaffolded CLAUDE.md
  - Template at `~/.claudefu/default-templates/CLAUDE.md` now supports `{AGENT_ID}` and `{AGENT_SLUG}` alongside existing `{PROJECT_NAME}`
  - Prevents agent identity confusion in MCP tool calls (e.g., `from_agent` in BacklogAdd/BacklogList)
  - `ScaffoldAgent` uses canonical slug from global registry when available, falls back to `Slugify(name)` for new agents
  - Exported `workspace.Slugify()` for cross-package slug derivation

### Fixed
- **Registry slug overwritten on workspace switch** — When the same folder was added to multiple workspaces with different agent names, `ReconcileWorkspace()` and `AddAgent()` would overwrite the canonical registry slug on each workspace load. This broke cross-workspace `from_agent` resolution (e.g., `BacklogList` with `from_agent: "claudefu-main"` would fail if the last-loaded workspace used a different slug). Fixed with first-write-wins semantics: registry slug is set once and only explicit user edits via `UpdateAgent()` can change it.

- **Backlog `from_agent` identity confusion** — Agents could accidentally use another agent's slug as `from_agent`, routing backlog items to the wrong database. Strengthened `from_agent` parameter descriptions in BacklogAdd and BacklogList tools with explicit guidance to check CLAUDE.md Agent Identity section.

- **Folder encoding mismatch for paths with underscores** — Claude CLI encodes folder paths by replacing both `/` and `_` with `-`, but ClaudeFu only replaced `/`. This caused sessions created by ClaudeFu to land in a different directory than where Claude CLI looks, resulting in "No conversation found" errors when resuming. Fixed all 7 encoding locations across 4 files (session creation, scaffold, file watcher, workspace).

- **`---` pattern causing ClaudeFu to hang** — Messages containing `---` (POSIX option terminator) caused Claude CLI to hang when passed via `-p` argument. All message sending now uses stdin stream-json (`sendViaStdin`), completely bypassing CLI argument parsing. Affects all special characters: `---`, backticks, quotes, etc.

- **File watcher infinite loop during streaming** — During Claude streaming, fsnotify fired hundreds of Write events per second (~569 bytes each). `handleFileChange` ran on every event, read incomplete JSONL lines, found 0 messages, and never advanced `filePos` — creating a CPU-burning hot loop. Added 200ms per-path debounce timer with "don't reset" strategy, reducing processing to ~5 calls/sec during streaming.

- **File watcher paused on agent switch** — Switching agents during an active Claude response caused the file watcher to stop monitoring the previous agent's session. Refactored from single `activeSessionPath` to per-agent `agentSessionPaths map[string]string`, so each agent in the workspace watches its own selected session file simultaneously. Added `restoreAgentSessionWatches()` at startup and workspace switch to resume all persisted per-agent watches.

- **MCP AskUserQuestion/RequestToolPermission/ExitPlanMode getting stuck** — When MCP tool handlers timed out, were cancelled, or the context was shut down, the frontend dialog was never dismissed. Added dismiss event emission (`mcp:askuser:dismissed`, `mcp:permission-request:dismissed`, `mcp:planreview:dismissed`) from all handler exit paths (timeout, cancel, context done, shutdown) and corresponding frontend handlers to clear pending UI state.

### Changed
- Unified `SendMessage` to always use stdin stream-json (removed separate `-p` CLI argument code path)
- Removed unused `readNewMessages` method (replaced by `readNewMessagesLimited`)
- `ClearActiveSession()` no longer unwatches the file watcher — per-agent watching means each agent's session stays monitored even when the user switches to a different agent
- `ClearActiveSessionWatch()` now takes `agentID string` parameter (was no-args)
- `resolveAgentID` now returns `(string, error)` instead of `string` for richer error messages

## [0.4.10] - 2026-02-15

### Added
- **Global Agent Registry** — Same folder now gets the same agent UUID across all workspaces
  - Registry persisted at `~/.claudefu/agents.json` (folder path → UUID mapping)
  - `GetOrCreateID()` is idempotent: same folder always returns the same UUID
  - Agent ID reconciliation runs on workspace load and switch, aligning IDs with registry
  - Duplicate folder prevention: cannot add the same folder twice to one workspace

- **Per-Agent Backlog Databases** — Backlog DBs now stored per-agent instead of per-workspace
  - Storage moved from `~/.claudefu/backlog/{workspace_id}.db` to `~/.claudefu/backlog/agents/{agent_id}.db`
  - Aligns with TDA specification; backlog items follow the agent across workspaces
  - `BacklogManager` refactored to multi-store with lazy-open per agent

- **One-Time Migration** — Automatic migration of existing backlog and inbox data
  - Old per-workspace backlog DBs migrated to per-agent DBs on startup/workspace switch
  - Inbox agent IDs updated in-place when reconciliation remaps IDs
  - Old DBs renamed to `.migrated` suffix (data preserved, idempotent)

## [0.4.9] - 2026-02-15

### Added
- **Backlog Feature** — Hierarchical, orderable feature memory for both users and Claude agents
  - Per-agent backlog scoped by `from_agent` slug — each agent maintains its own backlog
  - Rich context storage: SVML fragments, markdown notes, research, architectural decisions
  - 5 status values: `idea`, `planned`, `in_progress`, `done`, `parked`
  - Hierarchical items with parent/child relationships (subtasks)
  - Sort ordering with 1000-gap strategy and automatic reindexing
  - Tags as comma-separated strings with substring filtering
  - 8 item types orthogonal to status: `bug_fix`, `new_feature`, `feature_expansion`, `improvement`, `refactor`, `validation`, `tech_debt`, `documentation`
  - Color-coded type badges in item rows and type filter dropdown in toolbar

- **Backlog MCP Tools** — 3 new tools for Claude agents to manage backlog items
  - `BacklogAdd` — Create items with title, context, status, type, tags, and parent_id
  - `BacklogUpdate` — Modify items; `append:` prefix on context appends instead of replacing
  - `BacklogList` — List items with status/type/tag filters; XML output format for clean parsing
  - `from_agent` required on Add/List to scope items to the calling agent
  - Tool availability toggles and configurable instructions in MCP Settings

- **Backlog UI — BacklogPane** — Right-side slide-in panel for browsing backlog
  - Tree view with indentation for parent/child hierarchy
  - Status filter dropdown and Type filter dropdown
  - Search input filtering by title and tags
  - Color-coded status dots and badges per item
  - Hover actions: Edit, Add Subtask, Delete
  - Item count footer with done/total breakdown
  - Accessible via Backlog button in ControlButtonsRow (with non-done count badge)

- **Backlog UI — BacklogEditorDialog** — Full context editing dialog
  - Title, Status dropdown, Type dropdown, Tags input, and large monospace Context textarea
  - Supports creating new items, editing existing, and adding subtasks
  - Park flow: opens with status pre-set to "parked" and initial context
  - CMD-S keyboard shortcut to save
  - Consistent DialogBase styling matching PermissionsDialog (proper footer, padding, border-radius)

- **Backlog Backend** — SQLite persistence with per-agent database files
  - Storage: `~/.claudefu/backlog/{agent_id}.db`
  - `BacklogStore` with full CRUD, hierarchy queries, and sort order management
  - `BacklogManager` with RWMutex thread safety and workspace lifecycle
  - `backlog:changed` event emission with totalCount/nonDoneCount payload
  - 7 bound methods: GetBacklogItems, GetBacklogItem, AddBacklogItem, UpdateBacklogItem, DeleteBacklogItem, MoveBacklogItem, GetBacklogCount

### Changed
- **BacklogList XML Output** — Switched from markdown bullets to XML format
  - Each item wrapped in `<item id="..." status="..." type="..." tags="...">` with `<title>` and `<context>` children
  - Prevents context bleed between items when rich SVML/markdown content is present
  - IDs as XML attributes are easily extractable by Claude for BacklogUpdate references
- **TDA Documentation Updated** — Backend TDA, Frontend TDA, and CLAUDE.md updated with full backlog architecture

## [0.4.8] - 2026-02-01

### Improved
- **AgentQuery/SelfQuery session labels** — Prepend "AgentQuery: " and "SelfQuery: " to spawned queries so they're identifiable in the session list

## [0.4.6] - 2026-02-01

### Fixed
- **Planning mode auto-clear** — Planning mode toggle now resets after each send, preventing unintentional plan mode on subsequent prompts
- **Lock required MCP tools** — AskUserQuestion and ExitPlanMode toggles in MCP Settings are now locked on (required for ClaudeFu operation)
- **Remove ExitPlanMode from permission sets** — Removed built-in ExitPlanMode from claude-builtin permissive tier (always replaced by MCP version)

## [0.4.5] - 2026-02-01

### Added
- **ExitPlanMode MCP tool** — Replaces Claude's built-in ExitPlanMode (which fails in non-interactive CLI mode) with a channel-based MCP tool following the same pattern as AskUserQuestion
  - Plan SlideInPane auto-opens with Accept/Reject buttons when Claude calls ExitPlanMode
  - Pulsing "Claude is waiting for your approval" indicator
  - Reject with optional feedback text that Claude receives to iterate on the plan
  - 10-minute timeout with graceful cancellation
- **MCP Settings pane** — Added RequestToolPermission and ExitPlanMode to Tool Availability toggles and Tool Instructions editors

### Fixed
- **Tool availability defaults for new fields** — Existing `mcp_tool_availability.json` files missing new bool fields now correctly default to `true` instead of `false` (Go zero-value trap fix)

## [0.4.4] - 2026-02-01

### Fixed
- **Scaffold session selection** — After Init dialog creates a session for a new/existing agent, the session is now properly selected and visible in ChatView
  - Root cause: ScaffoldDialog called `onClose()` after `onConfirm()`, triggering cancel logic that cleared the session selection
  - Also batches all state updates (addAgent + selectAgent + selectSession) after async calls to avoid intermediate renders

## [0.4.3] - 2026-02-01

### Added
- **CLAUDE.md Editing in Global Settings** — Two new tabs in Global Settings dialog
  - "Global CLAUDE.md" edits `~/.claude/CLAUDE.md` (Claude Code's global instructions)
  - "Default CLAUDE.md" edits `~/.claudefu/default-templates/CLAUDE.md` (template for new agents)
  - Edit/Preview toggle with markdown rendering (ReactMarkdown + remark-gfm)
  - Independent save per tab (CMD-S supported)
- **CLAUDE.md Local/Global Tabs** — Agent CLAUDE.md dialog now has Local and Global tabs
  - Local tab edits `{agent_folder}/CLAUDE.md` (unchanged behavior)
  - Global tab edits `~/.claude/CLAUDE.md` (same file as Global Settings)

### Fixed
- **Placeholder text visibility** — Global CSS rule sets placeholder color to `#555` for clear distinction from input text

## [0.4.2] - 2026-01-31

### Added
- **CLI Agent Addition** - `claudefu .` or `claudefu /path/to/folder` adds a folder as an agent
  - Interactive terminal prompt to select workspace (alphabetical, numbered list)
  - `--workspace "name"` flag for non-interactive use (case-insensitive match)
  - Invalid `--workspace` name falls through to interactive prompt
  - Single workspace auto-selected without prompt
  - Deduplication: if folder already exists as agent, selects it instead of duplicating
  - Homebrew cask already symlinks binary to `claudefu` on PATH

- **Externalized MCP Tool Instructions** - Default tool prompts moved from hardcoded Go strings to `default_tool_instructions.json` (embedded via `go:embed`)
  - Single source of truth for all default prompts (12 fields including compaction prompts)
  - `~/.claudefu/mcp_tool_instructions.json` auto-generated on first launch with identical format
  - New fields auto-backfilled on upgrade without losing user customizations
- **Compaction Prompts** - Added configurable `compactionPrompt` and `compactionContinuation` to tool instructions
  - Stored in same format as all other tool instructions
  - Customizable via MCP Settings pane (not yet wired to compaction flow)

- **Agent Initialization Dialog** — Checks 4 setup items when adding/selecting an agent
  - Claude projects directory, Sessions, CLAUDE.md, Permissions
  - Toggleable checkboxes for missing items, "All set!" when complete
  - Creates first session automatically when scaffolding projects dir
  - All 3 agent-switch paths (click, CMD+N, menu) go through scaffold check

### Changed
- **Slug-Based Plan File Detection** - Replaced regex content scanning with JSONL slug field
  - Plan file path now derived from session slug: `~/.claude/plans/{slug}.md`
  - Removed ~50 lines of regex + JSON marshaling (`extractPlanFilePath`, `planPathRegex`)
  - Slug propagated end-to-end: JSONL event → Go `Message.Slug` → Frontend
  - View Plan button now visible whenever session has a slug (virtually always)
  - `TouchPlanFile` creates the plan file on-demand if it doesn't exist yet
  - Frontend no longer polls backend on every message change — slug derived client-side via `useMemo`

## [0.4.1] - 2026-01-28

### Added
- **Embedded Terminal Panel** - VS Code-style terminal panel at the bottom of the app
  - Toggle via header button (terminal icon) or **Cmd+`** / **Ctrl+`** keyboard shortcut
  - Multi-tab support with right-side tab list (VS Code layout)
  - Each tab spawns a real PTY shell (`$SHELL` or `/bin/zsh`) in the selected agent's folder
  - Resizable panel height with drag handle, persisted to localStorage
  - Full ANSI escape code support via xterm.js (colors, cursor positioning, TUI apps)
  - Inline flex layout — chat content shrinks to accommodate terminal, no overlay
  - Backend: `internal/terminal/manager.go` (Go PTY manager using `creack/pty`)
  - Frontend: `@xterm/xterm` + `@xterm/addon-fit` for terminal rendering

- **Context Headroom Indicator** - Shows "% left until auto-compact" in token metrics
  - Displays in orange next to context percentage: `ctx 96.0k (48.0%) (30% left)`
  - Calculated from 77.5% auto-compact threshold (100% - 22.5% buffer)
  - Formula: `left = max(0, 77.5 - currentContextPercent)`
  - Helps users anticipate when Claude Code will trigger auto-compaction

### Fixed
- **AgentQuery/SelfQuery API Concurrency Errors** - Fixed "tool_use ids must be unique" and concurrency errors
  - **Root cause**: Child Claude processes were sharing MCP SSE connection with parent
  - **Fix 1**: Removed `--mcp-config` from child spawns - stateless queries don't need inter-agent tools
  - **Fix 2**: Added `--disallowed-tools Task` - prevents subagent spawning which caused API conflicts
  - **Fix 3**: Added retry logic (up to 3 attempts) with exponential backoff (500ms, 1000ms, 1500ms)
  - Retries only on transient errors: "concurrency issues" or "tool_use ids must be unique"
  - Detailed failure logging shows exact command to reproduce issues

## [0.4.0] - 2026-01-24

### Added
- **Instant Session Creation** - New sessions are created instantly without waiting for Claude CLI
  - Previous: Clicking "New Session" spawned Claude CLI with a dummy prompt, waited 15-30+ seconds
  - Now: Writes starter exchange to JSONL + updates `sessions-index.json` (instant!)
  - Starter exchange: User "Starting a new session with Claude." → Assistant "I'm ready for action..."
  - Claude CLI's `--resume` picks up from the starter exchange seamlessly
  - New `internal/session/` package with `SessionService` for programmatic session management
  - Key discovery: Assistant messages require `content` as array of content blocks, not plain string

- **Token Metrics Display** - Show full context breakdown below InputArea
  - `in`: Non-cached input tokens (fresh content this turn)
  - `cr`: Cache read tokens (content from Anthropic's prompt cache)
  - `cw`: Cache write tokens (content written to cache this turn)
  - `ctx`: Total context window = in + cr + cw (with percentage of 200K)
  - `out`: Cumulative output tokens generated
  - Display: "in 8 | cr 139.8k | cw 354 | ctx 140.2k (70.1%) | out 45.2k"
  - Metrics automatically reflect context compaction (uses latest values)
  - Formatted with K/M suffixes (e.g., "12.5k", "1.2M")

- **Token Usage Documentation** - Comprehensive token behavior documentation in TDA
  - New section in `claude-code-jsonl-schema.tda.svml.md`
  - Documents context calculation formula: `ctx = in + cr + cw`
  - Documents compaction effects (cr drops dramatically, cw spikes)
  - Documents streaming output_tokens behavior (per-chunk in JSONL)
  - Documents ~5-6% variance between Claude Code /context and API usage

### Changed
- **SessionService Architecture** - Session creation moved from `ClaudeCodeService` to dedicated service
  - `app.sessionService` handles instant session creation
  - Writes `file-history-snapshot`, user message, and assistant response in Claude's exact format
  - `sessions-index.json` updated with proper format (version as int, fileMtime as milliseconds)

## [0.3.20] - 2026-01-23

### Added
- **Quit ClaudeFu Menu Item** - Standard macOS app menu items now present
  - Hide ClaudeFu (⌘H)
  - Quit ClaudeFu (⌘Q)
- **Debug: CLI Command Display** - Debug overlay (Ctrl+D) now shows the last executed Claude CLI command
  - Useful for debugging permission args, MCP config, env vars
  - Command includes all args: `--allowedTools`, `--add-dir`, `--mcp-config`, etc.

### Fixed
- **Bash Patterns Not Working Without YOLO** - Auto-add `Bash` to `--tools` when patterns exist
  - `Bash(git status:*)` patterns in `--allowedTools` require `Bash` in `--tools` pool
  - Previously: Bash only added to `--tools` when YOLO tier enabled
  - Fix: Detect any `Bash(...)` pattern and ensure `Bash` is in available tools
  - Now git/files/etc patterns work without enabling blanket Bash YOLO
- **Blanket Bash in YOLO Auto-Approving All Commands** - Exclude `Bash` from `--allowedTools`
  - When `Bash` was in YOLO tier, it was added to `--allowedTools` which auto-approves ALL commands
  - Fix: `CompileAllowList` now skips blanket `Bash` - only `Bash(...)` patterns are included
  - `Bash` still goes into `--tools` (tool pool) via `CompileAvailableTools` when patterns exist
  - Result: Specific patterns like `Bash(git:*)` are auto-approved, other commands prompt for permission
- **Duplicate allowedTools/allowed-tools Flags Conflicting** - Consolidated into single flag
  - MCP args used `--allowed-tools` (kebab-case), permissions used `--allowedTools` (camelCase)
  - Having both flags caused the second to OVERWRITE the first, losing permission patterns
  - Fix: MCP tools now merged into `buildPermissionArgs` as a single `--allowedTools` flag
  - Same fix for `--disallowedTools` - AskUserQuestion denial merged into main deny list
- **Permissions Dialog Crash on New Agents** - Fixed "null is not an object" error
  - Was calling `GetAgentPermissions` (returns null for new agents)
  - Now calls `GetAgentPermissionsOrGlobal` (falls back to global template)
- **Cancellation Breaking Conversation Context** - Stop writing to Claude's JSONL
  - ClaudeFu was inserting `[CANCELLED]` user messages on STOP
  - This broke the parentUuid chain, causing Claude to lose conversation thread
  - Fix: Just kill the process, don't write anything - let Claude handle its own state

### Changed
- **Button Label Clarity** - Renamed confusing "Import from Claude" / "Sync to Claude" buttons
  - Now "Import from settings.local" and "Sync to settings.local"
  - ClaudeFu IS Claude, so the old naming was ambiguous

## [0.3.19] - 2026-01-22

### Added
- **Layered Directories Model** - Effective directories = global ∪ agent
  - Global directories (from Global Settings) automatically included for ALL agents
  - Agent-specific directories are additive on top of global
  - `CompileDirectories()` backend method unions both sets for CLI args
  - Useful for shared resources like documentation repos that all agents need
- **Custom Permission Set** - Add your own Bash patterns (e.g., `Bash(wails:*)`)
  - New "Custom" set at bottom of permission sets sidebar
  - Add/remove custom permissions to any tier (🟢 Common, 🟡 Permissive, 🔴 YOLO)
  - Type pattern in input field and click Add (or press Enter)
  - Remove with X button next to each permission
- **Directories Tab Redesign** - Clear global vs agent separation
  - Global Directories section (read-only, shows lock icon, "Edit in Global Settings" hint)
  - Agent Directories section (editable with Add/Browse/Remove)
  - "Effective directories at runtime" summary showing total count
- **Action Buttons in Tools Tab** - Tool-specific operations now in context
  - "Merge from Global" - Additively add global tools without removing agent's
  - "Replace with Global" - Reset tools to match global template (directories preserved!)
  - "Import from Claude" - Import from `settings.local.json`
  - "Sync to Claude" - Write permissions to `settings.local.json`
- **Preview Diff Methods** (Backend) - Foundation for showing changes before operations
  - `PreviewRevertTools()` and `PreviewMergeTools()` return `PermissionsDiff`
  - Shows tools that would be added/removed (UI not yet wired up)

### Changed
- **Permission Format v2 - Explicit Tool Arrays** - Complete redesign of permission storage format
  - **Before (v1):** `{ "level": "common+permissive" }` - implicit level-based
  - **After (v2):** `{ "common": [...], "permissive": [...], "yolo": [...] }` - explicit tool arrays
  - Self-documenting JSON - see exactly which tools are enabled at each tier
  - Partial tier support - enable some tools in a tier without enabling all
  - Direct toggle state - UI maps directly to stored arrays (no level↔tier conversion)
  - Removed `customBashPermissions` and `customDenyList` fields (no longer needed)
  - Automatic v1→v2 migration when loading old permission files
- **Revert Preserves Directories** - "Replace with Global" only resets tools
  - Previously `RevertAgentToGlobal` wiped EVERYTHING including directories
  - Renamed to `RevertToolsToGlobal` to reflect semantic intent
  - Agent's `additionalDirectories` now preserved during revert
- **Dialog Footer Simplified** - Only Save button remains in footer
  - Action buttons moved to Tools tab where they belong contextually
  - Cleaner separation: Tools tab has tool operations, Directories tab has directory editing

### Fixed
- **Agent/Session Selection Not Persisting** - Selections now survive reload
  - `SetActiveSession` was updating runtime state but never persisting to workspace JSON
  - Now persists both workspace-level `SelectedSession` (active agent+session) and per-agent `SelectedSessionID`
  - Switching agents or sessions is now saved immediately to `~/.claudefu/workspaces/{id}.json`
  - On reload, app correctly restores exact agent AND session you were viewing

### Technical
- **Backend Permission Changes**
  - `ToolPermission` struct changed from `{ Level string }` to `{ Common, Permissive, YOLO []string }`
  - `ClaudeFuPermissions` removed `CustomBashPermissions` and `CustomDenyList` fields
  - Added `migrateV1ToV2()` for transparent backward-compatible migration
  - Simplified `CompileAllowList()` - iterates arrays directly instead of level parsing
  - `CompileDenyList()` now returns empty (individual tool toggles handle this)
  - New `CompileDirectories()` unions global + agent directories
  - New `MergeToolsFromGlobal()` for additive tool merging
  - New `PermissionsDiff` type with `ToolsAdded`/`ToolsRemoved` arrays
  - Renamed `RevertAgentToGlobal` → `RevertToolsToGlobal`
- **Frontend Permission Changes**
  - Removed `PermissionLevel` type and `getEnabledTiers()`/`tiersToLevel()` helpers
  - `ToolsTabContent.tsx` rewritten with direct array manipulation
  - `PresetListItem.tsx` status color from array lengths instead of level string
  - Removed `CustomPatternsEditor` component (no longer needed)
  - `DirectoriesTabContent.tsx` redesigned with two-section layout
  - `RiskLevelGroup.tsx` supports custom permission add/remove for Custom set
  - Action buttons added to `ToolsTabContent.tsx` (moved from dialog footer)

## [0.3.18] - 2026-01-21

### Added
- **Backend-Controlled `response_complete` Event** - Authoritative signal for when Claude CLI exits
  - Backend emits event AFTER `cmd.Wait()` returns (CLI process exit)
  - Distinguishes user cancellation from errors via `cancelledSessions` tracking
  - Frontend subscribes and dispatches `claudefu:queue-autosubmit` custom event
  - Much more reliable than `stop_reason` which fires mid-response between tool batches
- **Reliable Queue Auto-Submit** - Revived QueueWatcher with backend-driven timing
  - Queue items submitted only after previous response definitively completes
  - Multiple queued messages now process sequentially (was broken before)
  - Cancellation prevents queue processing (correct behavior)

### Changed
- **Queue Display Location** - Moved from MessageList to InputArea
  - Fixed "jiggling" issue caused by rendering in scrolling container
  - Queue items now styled exactly like YOU messages (orange label, gray "Queued #N")
  - Click to edit, X button to remove

### Fixed
- **Queue Processing Race Condition** - Only first queued item was being sent
  - Removed `processingRef` that blocked subsequent items
  - `shiftQueue()` already provides atomic protection against double-processing
- **Responding State Clearing** - Now uses `response_complete` event instead of `stop_reason`
  - `stop_reason: "stop_sequence"` fires mid-response, causing premature state clearing
  - `response_complete` fires only when CLI process actually exits

### Technical
- New `cancelledSessions map[string]bool` in `ClaudeCodeService` with mutex protection
- New `WasCancelled(sessionID)` method clears flag after checking (one-shot)
- `response_complete` event payload: `{ success, cancelled?, error? }`
- Custom DOM event `claudefu:queue-autosubmit` bridges Wails events to QueueWatcher

## [0.3.17] - 2026-01-21

### Added
- **Manage Workspaces Dialog** - Full workspace management accessible from menu and dropdown
  - Radio selection with deferred switching (click to select, "Switch" button to confirm)
  - Inline rename via pencil icon → InputDialog
  - Delete workspace with confirmation dialog
  - "New Workspace" button in footer
  - Workspace count display
- **Manage Agents Dialog** - Full agent management accessible from Agent menu
  - Radio selection with deferred switching (prevents accidental agent switches)
  - Displays agent name and folder path for context
  - Inline rename and remove with confirmation dialogs
  - "Add Agent" button opens native folder picker
- **ConfirmDialog Component** - Reusable confirmation dialog for destructive actions
  - Danger mode with red confirm button
  - ESC to cancel, Enter to confirm
- **Native Menu Enhancements** - Expanded Workspace and Agent menus
  - Workspace menu: Rename, Delete, Manage Workspaces, New Workspace
  - Agent menu: Rename, Remove, Manage Agents (with radio selection indicators)
- **WorkspaceDropdown Enhancements** - Added "Delete Workspace" and "Manage Workspaces..." options

### Fixed
- **Agent Menu Checkmarks** - Now uses `AddRadio` instead of `AddText` for proper selection indicators

### Technical
- New `RenameWorkspace(id, newName)` method in `internal/workspace/workspace.go` and `app_workspace.go`
- Deferred selection pattern: local state for visual selection, commit only on explicit action
- Menu event handlers: `menu:rename-workspace`, `menu:delete-workspace`, `menu:manage-workspaces`, `menu:rename-agent`, `menu:remove-agent`, `menu:manage-agents`

## [0.3.16] - 2026-01-21

### Fixed
- **AgentMessage Tool** - Now accepts both `target_agent` (singular) and `target_agents` (plural) parameters
  - Claude sometimes uses singular form despite schema specifying plural
  - Added comprehensive logging to MCP message handlers for debugging

## [0.3.15] - 2026-01-20

### Added
- **Update Notifications** - App checks for updates on startup
  - Checks GitHub Releases API 3 seconds after startup
  - Shows toast notification when newer version available
  - Displays `brew upgrade --cask claudefu` command for easy upgrade
  - Click notification to open GitHub release page
  - "What's New" expandable section shows release notes in notifications dialog

### Technical
- New `app_updates.go` with `CheckForUpdates()` bound method
- Semantic version comparison for update detection
- Release notes fetched from GitHub API and displayed in UI

## [0.3.14] - 2026-01-20

### Added
- **Apple Notarization Support** - Build configuration for signed and notarized macOS releases
  - `build/darwin/entitlements.plist` with required permissions for spawning claude CLI
  - `scripts/setup-notarization.sh` interactive setup guide for Developer ID credentials
  - Release script now includes code signing and notarization steps (gracefully skips if no cert)
  - GitHub release notes auto-adjust based on signing status

### Changed
- **Release Script** - Now 10 steps (was 8) with signing/notarization workflow
  - Detects Developer ID certificate and notarization credentials automatically
  - Signs app bundle with hardened runtime and entitlements
  - Submits to Apple notarization service and staples ticket
  - Re-creates ZIP with stapled app for distribution

### Technical
- `build/darwin/Info.plist` updated with proper bundle ID (`com.metaphori.claudefu`)
- Added `NSAppleEventsUsageDescription` for Apple review process
- `wails.json` now includes company metadata and version info
- Entitlements include: `allow-unsigned-executable-memory`, `disable-library-validation`, `network.server`

## [0.3.13] - 2026-01-20

### Added
- **Global Settings Dialog** - New settings page accessible from sidebar
  - Click "Settings" button above "Claude Code Agent" in sidebar footer
  - Configure environment variables passed to all Claude CLI processes
  - Useful for corporate proxies (e.g., `ANTHROPIC_BASE_URL=http://localhost:9123/mtlsproxy:claudecode`)
  - Settings persisted to `~/.claudefu/settings.json`
- **Claude CLI Environment Variables** - Custom env vars injected into all Claude processes
  - Backend `ClaudeCodeService.SetEnvironment()` method for runtime configuration
  - `buildEnvironment()` merges parent process env with custom vars (custom takes precedence)
  - Applied to all three CLI execution paths: `SendMessage`, `sendWithAttachments`, `NewSession`
  - Changes take effect immediately when saved (no restart required)

### Technical
- New `ClaudeEnvVars map[string]string` field in `Settings` struct
- Thread-safe env var storage with `sync.RWMutex` in `ClaudeCodeService`
- `GlobalSettingsDialog.tsx` component using `DialogBase` pattern
- Env vars loaded at startup and applied via `SaveSettings` bound method

## [0.3.12] - 2026-01-20

### Fixed
- **AI Responding State Persists on Agent Switch** - "Type while waiting" UI state now survives switching agents
  - Previously, switching to another agent and back would show normal input even though Claude was still responding
  - Added `respondingAgents` Map to SessionContext tracking per-agent responding state
  - ChatView now derives `isSending` from context instead of local useState
  - Stripes and dancing Clawd watermark now persist correctly when switching between agents

## [0.3.11] - 2026-01-19

### Fixed
- **Version Display on Fresh Install** - Version now shows correctly (was showing "v0.0.0")
  - VERSION file now embedded into binary using Go's `//go:embed` directive
  - Works regardless of working directory when app is launched
- **First Launch Crash** - Fixed "null is not an object (evaluating 'Ao.length')" error
  - Go nil slice was serializing to JSON `null` instead of `[]`
  - Changed `var workspaces []WorkspaceSummary` to `workspaces := []WorkspaceSummary{}`
- **First Launch Workspace Creation** - Auto-creates "My Workspace" on first launch
  - Previously, adding an agent failed with "no workspace loaded" on fresh install
  - Now creates default workspace when no workspaces exist

### Changed
- **Type While Waiting** - Can now type next message while Claude is thinking
  - Diagonal stripe background pattern on textarea when sending
  - Random verb placeholder: "Claude is Gallivanting, Wibbling and Pondering..."
  - Dancing Clawd watermark (60x60) in center of textarea at 25% opacity
- **Control Button Hover Effects** - Refined hover styling for icon buttons
  - Permissions and CLAUDE.md buttons now glow orange on hover
  - Uses CSS `drop-shadow` filter for consistent glow effect

### Fixed
- **FilePicker Race Condition** - Fixed file list getting stuck when typing quickly
  - Request counter pattern ensures only latest search updates state
  - Fixed duplicate key React warning from overlapping search roots
  - Results now sorted by relevance (filename matches first, shallower paths prioritized)

## [0.3.10] - 2026-01-19

### Fixed
- **Session Discovery on Refresh** - Clicking Refresh in SessionsDialog now properly discovers new sessions
  - Added `RescanSessions` backend method that re-scans filesystem for JSONL files
  - Sessions created externally (e.g., terminal Claude Code) now appear after refresh
- **New Session File Loading** - Externally-created JSONL files now load their existing content
  - Fixed `handleFileCreate` to call `loadInitialMessages()` instead of assuming empty files
  - Sessions no longer appear with 0 messages when created outside ClaudeFu
- **Session Timestamp Accuracy** - Session "Updated" timestamps now reflect actual file modification time
  - Added `RefreshSessionUpdatedAt` to sync timestamps from filesystem on startup and refresh
  - Sessions sorted by recency now use accurate file mod times instead of stale message timestamps
  - Fixes sessions showing "2d ago" when they were modified moments ago

## [0.3.9] - 2026-01-19

### Added
- **Session Breadcrumb** - Current session name now appears in the header breadcrumb
  - Shows as `ClaudeFu / Workspace / Agent / Session Name` hierarchy
  - Session name truncated at 30 characters with tooltip showing full name
  - Chevron icon opens Sessions dialog for quick session switching
- **Session Switcher Icon** - Click chevron in breadcrumb to open Sessions dialog
  - Opens the same Sessions dialog as sidebar with full functionality
  - Hover shows "Switch session" tooltip

### Changed
- **Shared New Session Spinner** - SessionsDialog "+" button now shows same spinner as InputArea
  - "Creating new session..." spinner displays in chat area during creation
  - Consistent visual feedback across both new session creation methods
  - DRY implementation shares state between Sidebar and ChatView via App.tsx

## [0.3.8] - 2026-01-19

### Added
- **FloatingUI Tooltips** - Instant hover tooltips (~100ms) on control buttons and file cards
  - New `Tooltip` component using `@floating-ui/react` with offset, flip, shift, arrow middleware
  - Control buttons (New Session, Planning Mode, View Plan, Permissions, CLAUDE.md) now show instant tooltips
  - Active toggle states show "(ON)" in orange within tooltip
  - File attachment cards show full path, file type, and formatted size on hover
- **Status Indicator Chip** - Floating chip shows active toggle modes
  - Appears at bottom-right of textarea when New Session or Planning Mode is active
  - Shows "+ Create New Session" and/or "📋 Planning Mode" with clipboard SVG icon
  - Semi-transparent dark background with orange text

### Changed
- **Attachment Preview Location** - File/image attachments now render in ControlButtonsRow spacer
  - Moved from above textarea to natural space between left and right button groups
  - Attachment state lifted from InputArea to ChatView for cross-component access
- **File Card Design** - Redesigned attachment preview cards
  - 26px height matching control button row
  - 4-character extension badges (YAML, JSON, SVML, TOML) instead of 3
  - Integrated X remove button on right edge (not floating bubble)
  - Wider filename display area (160px max for files, 140px for images)
  - Smaller fonts with compact layout
- **Input Area Alignment** - Attach button, textarea, and send button now match heights
  - All elements use `minHeight: 100px` with `boxSizing: border-box`
  - Flex container uses `alignItems: stretch` for consistent sizing
- **Textarea Styling** - Refined textarea appearance
  - Font size reduced from 0.9rem to 0.85rem
  - ~5 lines visible by default (100px minHeight)

## [0.3.7] - 2026-01-19

### Added
- **@file Path References** - Type `@filename` in prompt to insert absolute file path
  - FilePicker dropdown appears below cursor when typing `@`
  - Searches agent folder + `additionalDirectories` from `.claude/settings.local.json`
  - Keyboard navigation: Up/Down arrows, Enter to select, ESC/Space to cancel
  - Substring matching on any part of file path
  - File/folder icons with extension hints
  - Uses `@floating-ui/react` for smart positioning
- **@@file Content Attachments** - Type `@@filename` to attach file content to prompt
  - Same FilePicker UI as @file
  - Reads file content (max 100KB) and attaches to message
  - File content sent to Claude as part of the prompt context
- **FileAttachmentBlock Component** - Collapsible file attachment display in chat
  - Attached files show as expandable blocks in user messages
  - Click header to expand/collapse file content
  - `.md` files render as formatted markdown with compact styling
  - Other files display as syntax-highlighted code blocks
  - Shows filename, line count, and expand/collapse indicator
- **Backend File Listing API** - New `ListFiles` and `ReadFileContent` bound methods
  - `ListFiles(agentID, query, maxResults)` - searches directories with ignore patterns
  - `ReadFileContent(filePath)` - reads file with 100KB limit
  - Ignores: node_modules, .git, dist, build, __pycache__, .venv, vendor, target, etc.

### Changed
- **Attachment Type Extended** - `Attachment` interface now supports both images and files
  - New fields: `fileName`, `filePath`, `extension` for file attachments
  - `AttachmentPreviewRow` displays file chips with filename (distinct from image thumbnails)
- **File Content Format** - Uses XML-style `<claudefu-file>` delimiter to avoid collision with content containing markdown fences

### Fixed
- **Pending Message Spinner** - Fixed spinner not clearing when sending messages with attachments
  - Changed from exact content match to `startsWith` matching in MessagesContext
  - Attachments append content to the user message, so exact match failed
- **File Attachment Display** - Fixed missing filepath in "Contents of:" header
  - `backendAttachments` mapping now includes `fileName`, `filePath`, `extension` fields
- **Long Message Truncation** - Skip 6-line truncation for messages with file attachments
  - Truncation was cutting off `</claudefu-file>` closing tag, breaking the regex parser

## [0.3.6] - 2025-01-19

### Added
- **Stop/Cancel Claude Response** - Interrupt Claude mid-response with ESC key or Stop button
  - Red Stop button appears while Claude is thinking (replaces Send button)
  - ESC key cancels the current response
  - Ctrl+C also cancels (when nothing is selected)
  - Sends SIGINT to gracefully terminate the Claude process
  - Backend process tracking (`map[sessionID]*exec.Cmd`) enables per-session cancellation
- **Cancellation Marker** - Visual indicator in chat when response is interrupted
  - Subtle centered pill with red stop icon and timestamp
  - Writes `[CANCELLED]` user message to JSONL for persistence

### Removed
- **Copy Claude Response button** - Removed the always-visible "Copy Claude Response" button
  - Individual hover-to-show copy buttons remain for both user and assistant messages
  - Cleaner UI with less visual clutter

## [0.3.5] - 2025-01-18

### Added
- **SessionsDialog current session highlight** - Currently selected session now highlighted with orange border
  - Uses per-agent `selectedSessionId` so highlight works regardless of which agent is being viewed

### Fixed
- **BrowserAgent permission** - Added `mcp__claudefu__BrowserAgent` to `--allowed-tools` in Claude CLI args
- **New agent sessions not loading** - Sessions now load immediately when adding a new agent
  - Fixed `GetOrCreateSessionState` to create agentState if it doesn't exist
- **Agent removal not persisting** - Removing an agent now calls backend `RemoveAgent` to persist to workspace file
  - Previously only updated React state without saving to disk

## [0.3.4] - 2025-01-18

### Added
- **Multi-Agent Folder Support** - Multiple agents can now share the same project folder
  - Each agent watches a different session within the shared folder
  - Folder-to-agent mapping changed from 1:1 to 1:M (`folderToAgentIDs`)
  - File change events routed to the correct agent based on active session
  - New session discovery notifies ALL agents sharing the folder
- **SelfQuery MCP Tool** - New `mcp__claudefu__SelfQuery` tool for querying your own codebase
  - Spawns stateless `claude --print` in the caller's folder (not a target's)
  - Has full access to CLAUDE.md and all includes - unlike Task subagents
  - `from_agent` is required to identify the caller's folder
  - Configurable tool instructions and system prompt via MCP Settings
- **BrowserAgent MCP Tool** - New `mcp__claudefu__BrowserAgent` for visual/DOM/CSS investigation
  - Delegates to Claude in Browser via WebSocket bridge (`ws://localhost:9320/ws`)
  - Requires custom Chrome extension bridge (not publicly available)
  - Disabled by default, password-protected (`claudefu`) to enable
  - 10-minute default timeout for complex investigations
  - Sends investigation prompt, receives findings via report form
- **Tool Availability System** - Per-tool enable/disable in MCP Settings
  - New "Tool Availability" tab in MCP Settings (between Configuration and Tool Instructions)
  - Toggle switches for all 7 MCP tools (AgentQuery, AgentMessage, AgentBroadcast, NotifyUser, AskUserQuestion, SelfQuery, BrowserAgent)
  - Standard tools enabled by default, experimental tools (BrowserAgent) disabled
  - Handler-level availability checks return helpful error messages when disabled
  - Settings persisted to `~/.claudefu/mcp_tool_availability.json`

### Changed
- **Watcher function signatures** - Updated to support multi-agent folders
  - `StopWatchingAgent(agentID, folder)` - now takes agentID to remove specific agent
  - `ReloadSession(agentID, folder, sessionID)` - now takes agentID explicitly

### Fixed
- **Unread badge accuracy** - Badge now shows session-specific unread count (not sum of all sessions)
  - Frontend uses `unread` from event payload instead of `agentTotal`
  - Badge only shows for non-selected agents (hidden when viewing that agent)
- **Same-session conflict validation** - Two agents from the same folder cannot watch the same sessionID
  - Returns error: "session {id} is already active in agent '{name}'"
  - Prevents weird duplicate conversation views

## [0.3.3] - 2025-01-17

### Added
- **Centralized Messages Context** - Messages now stored in React Context for instant session switching
  - New `MessagesContext` stores messages by agentId → sessionId
  - Cached messages persist when switching between agents/sessions
  - Background message accumulation (messages arrive even when not viewing)
- **Load More Messages** - Pagination support for long conversations
  - Initial load fetches 50 most recent messages
  - "Load older messages" button at top of chat when more available
  - Scroll position preserved when loading older messages
- **Backend Pagination** - New `GetConversationPaged` bound method
  - Returns `ConversationResult` with messages, totalCount, hasMore
  - Supports limit/offset for efficient pagination

### Changed
- **Event Handling Centralized** - `session:messages` events now handled in `WailsEventHub`
  - Single subscription point for all message events
  - Deduplication logic moved from ChatView to central hub
  - 50ms debounce for rapid file watcher events

### Fixed
- **Input Typing Performance** - Decoupled input state from ChatView render cycle
  - `InputArea` now owns its own state (isolated from parent re-renders)
  - Typing no longer triggers expensive message list reconciliation
  - Exposes `InputAreaHandle` via `useImperativeHandle` for future injection features

### Technical
- New `MessagesContext.tsx` with reducer pattern matching existing contexts
- New `useMessages.ts` hook with memoized action creators
- `ChatView.tsx` refactored to consume from context (no local message state)
- `MessageList.tsx` updated with Load More button UI

## [0.3.2] - 2025-01-17

### Added
- **Copy to Clipboard for Messages** - New copy functionality throughout chat
  - Copy user prompts (hover to show, right-aligned) - copies raw text with newlines preserved
  - Copy individual AI messages (hover to show, left-aligned) - copies text blocks only, excludes tool calls
  - Copy full Claude response (always visible centered button) - aggregates all text from response
  - Reusable `CopyButton` component with copied feedback (green checkmark for 2s)
- **Expand/Collapse for Long User Messages** - Messages >6 lines show collapsed with "Show more (N lines)" link
- **Preserve Newlines in User Messages** - User prompts now display with `white-space: pre-wrap`

### Technical
- New utility functions in `messageUtils.ts`: `getMessageText()`, `getFullResponseText()`, `isLastAssistantInResponse()`, `findResponseGroupStart()`
- `MessageList.tsx` computes `fullResponseMap` for response boundary detection
- State-based hover tracking in `MessageRow.tsx` for copy button visibility

## [0.3.1] - 2025-01-17

### Added
- **CMD-S Save Shortcut for Dialogs** - New `useSaveShortcut` hook
  - Press CMD-S (or Ctrl-S) to save when dialogs/panes are open
  - Supported in: ClaudeSettingsDialog, PermissionsDialog, MCPSettingsPane, InputDialog
  - Reusable hook pattern for consistent keyboard shortcuts

### Changed
- **Removed global CMD-S shortcut** - Workspace rename shortcut removed to prevent conflicts with dialog save shortcuts (rename still available via dropdown menu)

### Technical
- Vite dev server port set to 9316 (above MCP port 9315 to avoid increment clashes)

## [0.3.0] - 2025-01-17

### Added
- **Configurable MCP Tool Instructions** - Customize the instructions/prompts for all MCP inter-agent tools
  - Tool instructions stored in `~/.claudefu/mcp_tool_instructions.json`
  - Editable via new "Tool Instructions" tab in MCP Settings pane
  - Configurable fields: AgentQuery, AgentQuerySystemPrompt, AgentMessage, AgentBroadcast, NotifyUser
  - "Reset to Defaults" button to restore original instructions
  - MCP server automatically restarts when instructions are saved

- **New Backend Domain Files** - Refactored `app.go` from ~1235 lines to ~295 lines
  - `app_agent.go` - Agent management (AddAgent, RemoveAgent, UpdateAgent, GetAgent)
  - `app_auth.go` - Authentication (API key, Hyper login)
  - `app_claude.go` - Claude CLI integration (SendMessage, NewSession, AnswerQuestion)
  - `app_claude_settings.go` - Claude Code project-local settings (Permissions, CLAUDE.md)
  - `app_dialogs.go` - Native dialog wrappers (SelectDirectory, ConfirmDialog, etc.)
  - `app_inbox.go` - MCP inbox management
  - `app_mcp.go` - MCP tool instructions bound methods
  - `app_session.go` - Session state and conversation loading
  - `app_settings.go` - Application settings
  - `app_util.go` - Utility methods (ReadImageAsDataURL, GetVersion)
  - `app_workspace.go` - Workspace CRUD and switching

- **ChatView Component Extraction** - Refactored `ChatView.tsx` from ~1705 lines to ~535 lines
  - `chat/ContentBlockRenderer.tsx` - Renders text, tool_use, tool_result, image, thinking blocks
  - `chat/ControlButtonsRow.tsx` - New Session, Planning Mode, View Plan, Permissions, CLAUDE.md buttons
  - `chat/DebugStatsOverlay.tsx` - Debug statistics display (message counts, costs, scroll info)
  - `chat/InputArea.tsx` - Prompt textarea with auto-resize and send button
  - `chat/MessageList.tsx` - Scrollable message container with scroll-to-bottom button
  - `chat/MessageRow.tsx` - Individual user/assistant message rendering
  - `chat/types.ts` - Shared TypeScript types

- **New Frontend Utilities**
  - `utils/scrollUtils.ts` - Scroll helpers (isNearBottom, scrollToBottom, scrollToBottomRAF, getScrollDebugInfo)
  - `utils/messageUtils.ts` - Message processing (formatTime, buildToolResultMap, buildPendingQuestionMap, computeDebugStats)

- **New Scroll Management Hook**
  - `hooks/useScrollManagement.ts` - Encapsulates scroll state, userHasScrolled tracking, auto-scroll logic

### Changed
- **MCP Settings Pane** - Wider panel (700px) with tabbed interface
  - "Configuration" tab for workspace-level MCP settings
  - "Tool Instructions" tab for customizing tool prompts
  - Fixed Save button at bottom with border separator
- **All MCP tools pre-approved** - AgentMessage added to `--allowed-tools` in both main session spawner and AgentQuery subprocess

### Fixed
- **AgentMessage permission prompt** - Tool was missing from `--allowed-tools` in `internal/providers/claudecode.go`, causing permission prompts when agents tried to use it

### Technical
- Backend follows "one domain per file" pattern with all methods on `*App` receiver
- Frontend follows component extraction pattern for maintainability
- Tool instructions manager handles backward compatibility for new fields
- MCP server restart on instruction changes ensures tools use latest prompts

## [0.2.9] - 2025-01-16

### Added
- **MCP Inter-Agent Tools** - New tools for agent-to-agent communication
  - `AgentQuery` - Synchronous stateless query to another agent
  - `AgentMessage` - Send message to specific agent(s) inbox
  - `AgentBroadcast` - Broadcast message to ALL agents
  - `NotifyUser` - Display toast notification in ClaudeFu UI
- **Notifications System** - Bell icon in header with notification history
  - Glow effect when unread notifications exist
  - Dialog showing notification list with type icons, timestamps, and originating agent
  - Clear all and individual delete options
- **Ko-fi Support Link** - Support button in header opens Ko-fi page in browser
- **MCP Logo** - Official MCP logo replaces sun/star icon in header and settings pane
- **MIT License** - Added LICENSE file to repository
- **README Disclaimer** - Added independence/trademark disclaimer under logo

### Changed
- **Splash Screen** - Added acknowledgments (Wails, Claude Code), trademark disclaimer, CLI requirement notice
- **Splash Minimum Duration** - Splash screen displays for minimum 3 seconds regardless of load time
- **Send Button** - Shows spinning indicator instead of "Sending..." text, fixed width to prevent size changes
- **Notification Toast** - Moved from bottom-left to top-right position

### Fixed
- **Folder Picker** - Added `CanCreateDirectories` option to fix macOS folder selection behavior (selecting folder now works without double-clicking into it)

## [0.2.8] - 2025-01-16

### Added
- **Permissions Dialog** - New dedicated dialog for managing Claude Code permissions
  - Core Tools section with toggles for all 18 built-in tools
  - Bash Permissions section with add/remove capability
  - Additional Directories section for configuring `additionalDirectories`
  - Alphabetized sorting on save (Core Tools → Bash → Others)
- **New toolbar icons** - `view-permissions.png` and `view-plan.png` with grey/orange hover styling
- **Start maximized** - App window now opens maximized by default

### Changed
- **ClaudeSettingsDialog** simplified to CLAUDE.md editor only (permissions moved to new dialog)
- **Icon layout** - Order: Plan (if exists) → Permissions → Clawd (CLAUDE.md)

### Technical
- Backend `ClaudePermissions` struct now includes `AdditionalDirectories`
- `SaveClaudePermissions` accepts and saves `additionalDirectories` array
- Wails `WindowStartState: options.Maximised` for maximized startup

## [0.2.7] - 2025-01-16

### Added
- **Homebrew distribution** - Install via `brew tap metaphori-ai/claudefu && brew install --cask claudefu`
- **Release script** - `./scripts/release.sh v0.2.7` builds, tags, releases, and updates Homebrew tap
- **Sessions dialog improvements** - New Session (+) and Refresh buttons in header
- **Workspace dropdown enhancements** - Rename Workspace option with keyboard shortcut hint (⌘S)
- **Keyboard shortcut hints** - New Workspace (⌘N) shown in dropdown

### Fixed
- **New workspace agent assignment** - Call `SwitchWorkspace` before adding agents so they're assigned to the correct workspace

## [0.2.6] - 2025-01-16

### Fixed
- **Context compaction card not displaying** - Compaction messages have both `isCompactSummary: true` AND `isVisibleInTranscriptOnly: true`. Fixed by exempting compaction summaries from the metadata filter.
- **CLI command metadata showing as user messages** - Filter out slash command invocations (`<command-name>...`) and local command output (`<local-command-...`) from chat display.
- **Summary events incorrectly displayed** - Summary events with `leafUuid` are reference pointers to other sessions, not actual content. Now properly filtered out instead of showing as "Context Compaction Summary".
- **Ghost sessions appearing** - Sessions containing only summary/metadata events no longer appear in the session list.

## [0.2.5] - 2025-01-15

### Fixed
- **New Session not working** - Fixed Claude CLI command by adding `--verbose` flag required when using `--print` with `--output-format stream-json`.
- **New Session UX** - Clear chat and show "Creating new session..." spinner while session is being created.

## [0.2.4] - 2025-01-15

### Fixed
- **Stale assistant messages deleted on answer** - When answering AskUserQuestion, delete Claude's "waiting" response from JSONL since it's invalid after patching is_error=false.
- **Watcher paused during patching** - Pause file watcher events for the session during JSONL patching to prevent stale data from racing with the reload. Resume after clean reload.
- **Synthetic messages filtered** - Frontend also filters synthetic assistant messages (model="<synthetic>") as safety net when question was answered successfully.
- **Backend cache reload after JSONL patch** - Added `ReloadSession` to watcher and `ClearSession` to runtime. After patching JSONL, the backend now clears and reloads the session cache from disk so `GetMessages` returns fresh data with `is_error=false`.

## [0.2.3] - 2025-01-15

### Added
- **Skip button** for AskUserQuestion - allows users to ignore questions and continue
- **Prompt area hint** - shows "Claude has a question... please answer above ↑" when waiting for answer
- **Submitting indicator** - spinner and "Submitting..." text after clicking Submit

### Fixed
- **Post-question text hidden** - Claude's error response after failed AskUserQuestion is now hidden until answered
- **Submit button overlay bug** - button now properly hides after submission with "Submitting..." indicator
- **Stuck in Submitting state** - reload conversation after answering to get fresh state
- **Question shows as Skipped** - explicitly set `is_error: false` in JSONL patch, removed `omitempty` from IsError JSON tag so false is always sent to frontend

### Changed
- Input area disabled when there's a pending question
- Cleaned up debug logging in convert.go

## [0.2.2] - 2025-01-14

### Added
- **Dynamic splash loader** with real-time loading status
  - Shows each initialization step: "Initializing settings...", "Loading workspace...", "Loading {AgentName}...", etc.
  - Bigger logo (400px, was 280px)
  - Reuses splash screen when switching workspaces
- Backend `loading:status` event emission throughout startup chain

### Changed
- Removed hardcoded 1.5s splash delay - transitions immediately when ready
- Workspace switch shows splash with live status updates

## [0.2.1] - 2025-01-13

### Added
- **Comprehensive README** with logo, features, tech stack, and installation guide
- **Architecture documentation** - Core principles, domain model hierarchy, communication flow diagram, file watcher strategy

### Changed
- Updated roadmap: Multi-Agent Orchestration, Parallel Execution, Dynamic MCP (agent-to-agent via MCP tools)
- Updated logo assets

## [0.2.0] - 2025-01-13

### Added
- **Interactive AskUserQuestion Support**
  - Detect failed AskUserQuestion tool calls from Claude Code `--print` mode
  - Interactive UI with clickable option buttons and "Other" text input
  - JSONL patching to inject successful tool_result and resume conversation
  - Full state machine: pending → user answers → conversation continues

### Fixed
- **Critical JSON parsing bug**: `ToolUseResult` field in `UserEvent` was typed as `map[string]any` but Claude Code outputs it as either a string or map. Changed to `any` to handle both cases, fixing silent unmarshal failures for `is_error:true` events.

### Technical Details
- `PendingQuestion` type for tracking unanswered questions
- `DetectPendingQuestions` in runtime.go matches tool_use with failed tool_result
- `PatchQuestionAnswer` in jsonl_patch.go rewrites JSONL with successful answer
- `AnswerQuestion` bound method orchestrates patch + resume flow

## [0.1.0] - 2025-01-12

### Added
- **Core Architecture**
  - Wails-based desktop app (Go backend + React frontend)
  - Workspace management with multiple agents per workspace
  - Session discovery and JSONL file watching
  - FIFO message buffer (750 messages per session)

- **JSONL Parsing**
  - Discriminated union classifier for Claude Code events
  - Support for user, assistant, tool_use, tool_result, summary (compaction) events
  - Smart fallback loading ensuring user messages are included

- **Chat Interface**
  - Real-time message streaming via file watcher
  - Markdown rendering with syntax highlighting
  - Tool call visualization with expandable details
  - Thinking block display (collapsible)
  - Image block support (base64, file, URL)
  - Compaction card with slide-in detail pane

- **Tool Detail Pane**
  - Resizable slide-in panel for tool inspection
  - Formatted input/output display per tool type
  - Subagent conversation viewer for Task tool

- **Auto-Scroll System**
  - Intent-based force scroll (activates on send, deactivates on scroll away)
  - 300px threshold for "near bottom" detection
  - Scroll-to-bottom button reactivates following

- **Debug Overlay**
  - Ctrl+D toggle for debug stats
  - Message type counts, scroll position, forceScroll state

- **Session Management**
  - Unread message tracking with badges
  - Last viewed persistence
  - Session list with previews

### Technical Details
- Race condition fix for initial load vs file watcher events
- Double-RAF scroll for reliable DOM update timing
- Shared SlideInPane component with localStorage width persistence
