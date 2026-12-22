// Shared model catalog — single source of truth for model metadata in ClaudeFu.
//
// Consumed by:
//   - ModelSelector (input-area dropdown + agent default)
//   - EffortSelector (visible/hidden + level choices)
//   - GlobalSettingsDialog (Known Variables dropdowns)
//
// When Anthropic ships a new model, add it here.

export type ModelGroup = 'alias' | 'explicit';

export type EffortLevel = 'low' | 'medium' | 'high' | 'xhigh' | 'max';

export interface ModelEntry {
  id: string;             // passed to --model verbatim; "" = omit flag entirely
  label: string;          // dropdown display
  group: ModelGroup;
  family?: 'opus' | 'sonnet' | 'haiku' | 'fable' | 'mixed'; // for grouping in explicit section
  effortLevels: EffortLevel[]; // empty array => effort selector hidden for this model
  extraUsage?: boolean;   // render $ badge (e.g., sonnet[1m] on Max plan)
  contextOneMillion?: boolean;
  description?: string;   // optional tooltip text
}

// Effort levels available across the platform. Individual models declare which they support.
export const EFFORT_LEVELS: EffortLevel[] = ['low', 'medium', 'high', 'xhigh', 'max'];

// Effort profiles referenced by multiple entries. Named by the level SET they
// expose, not by the first model that used them, so new models inherit the
// right profile without a misleading version label.
//   EFFORT_FULL = the complete five-level set (includes xhigh). Fable 5/5.1/5.2 + Opus 4.7+ + Sonnet 5+ + Haiku 5.5.
//   EFFORT_46   = four levels, no xhigh. Opus 4.6 + Sonnet 4.6.
//   EFFORT_NONE = effort selector hidden (model doesn't take --effort).
// NOTE: a profile lists which levels are SELECTABLE, not the model's default.
// (Opus 4.7 defaults to xhigh, Opus 4.8 to high — both still expose all five.)
const EFFORT_FULL: EffortLevel[] = ['low', 'medium', 'high', 'xhigh', 'max'];
const EFFORT_46: EffortLevel[] = ['low', 'medium', 'high', 'max'];
const EFFORT_NONE: EffortLevel[] = [];

// MODEL_CATALOG — displayed top-to-bottom in ModelSelector.
export const MODEL_CATALOG: ModelEntry[] = [
  // ---------- Aliases ----------
  // Zero-value (empty id) = no --model flag; Claude Code resolves via its own priority chain
  // (settings.json → ANTHROPIC_MODEL env → account tier default). This is the "no opinion" state.
  // v0.5.75 — per Claude Code model-config docs (2026-10): on the Anthropic API,
  // Fable 5/5.1/5.2, Opus 4.7+, Sonnet 5+, and Haiku 5.5 run the 1M window on EVERY
  // plan with NO [1m] suffix and no usage credits. Only Opus 4.6 / Sonnet 4.6
  // still need the [1m] variant (plan-gated).
  // v0.5.79 — Claude Code 2.1.354+ (2026-12-21): `opus`/`best`/default resolve to
  // Opus 5.6 and `sonnet` to Sonnet 5.6 on the Anthropic API; `haiku` stays
  // Haiku 5.5. All 1M-native. `opusplan` is now Opus 5.6 (plan) + Sonnet 5.6
  // (execution) — both 1M-native with the full five-level effort set, so the
  // alias moved off EFFORT_46/200K.
  { id: '',          label: 'Empty/Default',    group: 'alias', effortLevels: EFFORT_FULL, description: 'No --model flag — Claude Code decides based on settings.json, ANTHROPIC_MODEL env, or account tier default (currently Opus 5.6 on the Anthropic API).' },
  { id: 'best',      label: 'best (opus)',      group: 'alias', effortLevels: EFFORT_FULL, contextOneMillion: true, description: 'Same model as opus, currently Opus 5.6.' },
  { id: 'opus',      label: 'opus',             group: 'alias', family: 'opus',   effortLevels: EFFORT_FULL, contextOneMillion: true, description: 'Latest Opus (currently Opus 5.6; requires Claude Code 2.1.354+). 1M context natively.' },
  { id: 'opus[1m]',  label: 'opus [1M]',        group: 'alias', family: 'opus',   effortLevels: EFFORT_FULL, contextOneMillion: true, description: 'Legacy explicit-1M alias — redundant now that opus (Opus 5.6) is 1M natively; still accepted by Claude Code.' },
  { id: 'opusplan',  label: 'opusplan',         group: 'alias', family: 'mixed',  effortLevels: EFFORT_FULL,    contextOneMillion: true, description: 'Opus 5.6 for plan mode, Sonnet 5.6 for execution. Both 1M natively.' },
  { id: 'opusplan[1m]', label: 'opusplan [1M]', group: 'alias', family: 'mixed',  effortLevels: EFFORT_FULL,    contextOneMillion: true, description: 'Legacy explicit-1M alias — redundant now that both opusplan models are 1M natively.' },
  { id: 'sonnet',    label: 'sonnet',           group: 'alias', family: 'sonnet', effortLevels: EFFORT_FULL,    contextOneMillion: true, description: 'Latest Sonnet (currently Sonnet 5.6; requires Claude Code 2.1.354+). 1M context natively, full five-level effort incl. xhigh.' },
  { id: 'sonnet[1m]',label: 'sonnet [1M]',      group: 'alias', family: 'sonnet', effortLevels: EFFORT_FULL,    contextOneMillion: true, description: 'Legacy explicit-1M alias — redundant now that sonnet (Sonnet 5.6) is 1M natively with no usage credits; still accepted by Claude Code.' },
  { id: 'haiku',     label: 'haiku',            group: 'alias', family: 'haiku',  effortLevels: EFFORT_FULL,    contextOneMillion: true, description: 'Latest Haiku (currently Haiku 5.5 on the Anthropic API). 1M context natively, full five-level effort, default medium.' },
  // v0.5.76 — Claude Code 2.1.321+ added a native `fable` alias (resolves to
  // Fable 5.2 everywhere except Claude apps gateway sessions, which get Fable 5).
  // `best` still tracks `opus`, NOT fable.
  { id: 'fable',     label: 'fable',            group: 'alias', family: 'fable',  effortLevels: EFFORT_FULL,    contextOneMillion: true, description: 'Latest Fable (currently Fable 5.2; requires Claude Code 2.1.321+). 1M context natively, full five-level effort, default medium. May bill to usage credits depending on plan.' },

  // ---------- Explicit — Fable ----------
  // Anthropic's most capable widely released models. 1M context by default (no
  // 200K/[1m] split), always-on adaptive thinking, full five-level effort.
  // Fable 5.2 (GA 2026-11-09): successor to Fable 5.1 at a LOWER price ($8/$40
  // vs $10/$50; cache reads $0.20). Claude Code runs it at effort default MEDIUM
  // (5.1 defaulted to high) — Anthropic's guidance is to start at high and only
  // raise to xhigh where a gain is measured. Fast mode available ($16/$80).
  { id: 'claude-fable-5-2',       label: 'Fable 5.2',        group: 'explicit', family: 'fable',  effortLevels: EFFORT_FULL, contextOneMillion: true, description: "Anthropic's most capable widely released model (successor to Fable 5.1) at $8/$40 — cheaper than 5.1. 1M context, always-on adaptive thinking, effort default medium (pick high/xhigh explicitly for prior depth)." },
  // Fable 5.1 (GA 2026-09-01): same $10/$50 pricing as Fable 5 with cache reads
  // at a quarter of the cost; stronger long-running agentic coding.
  { id: 'claude-fable-5-1',       label: 'Fable 5.1',        group: 'explicit', family: 'fable',  effortLevels: EFFORT_FULL, contextOneMillion: true, description: 'Previous Fable generation ($10/$50). 1M context, always-on adaptive thinking, effort default high.' },
  { id: 'claude-fable-5',         label: 'Fable 5',          group: 'explicit', family: 'fable',  effortLevels: EFFORT_FULL, contextOneMillion: true, description: 'Previous Fable generation. 1M context, always-on adaptive thinking, effort default high.' },

  // ---------- Explicit — Opus ----------
  // v0.5.75: Opus 4.7 and later run 1M natively in Claude Code on every plan
  // (no [1m] needed). The earlier "Claude Code still gates 1M behind the suffix"
  // comment was wrong for these — bare IDs now carry contextOneMillion: true so
  // the ctx chip stops reporting 200K. The [1m] rows are kept ONLY so agent
  // defaults saved with the suffix still resolve to a labeled entry; Claude Code
  // still accepts the suffix on any full model name.
  // Opus 5.6 (GA 2026-12-21): successor to Opus 5.5 at the same $4/$20 (cache
  // reads 5% of input). 1M native, 128K output, always-on adaptive thinking,
  // full five-level effort, default MEDIUM. Needs Claude Code 2.1.354+. Single
  // entry, no [1m] row (the Fable / Sonnet 5.5 shape).
  { id: 'claude-opus-5-6',        label: 'Opus 5.6',         group: 'explicit', family: 'opus',   effortLevels: EFFORT_FULL, contextOneMillion: true, description: 'Current Opus (successor to Opus 5.5) — long-running agentic coding and knowledge work, $4/$20. 1M context natively, always-on adaptive thinking, effort default medium. Requires Claude Code 2.1.354+.' },
  // Opus 5.5 (GA 2026-09-22): $4/$20 (below Opus 5's $5/$25), always-on adaptive
  // thinking, effort default MEDIUM (first Opus to default below high). Full
  // five-level effort (incl. xhigh).
  { id: 'claude-opus-5-5',        label: 'Opus 5.5',         group: 'explicit', family: 'opus',   effortLevels: EFFORT_FULL, contextOneMillion: true, description: 'Previous Opus generation — long-running agentic coding at $4/$20. 1M context natively, always-on adaptive thinking, effort default medium.' },
  { id: 'claude-opus-5-5[1m]',    label: 'Opus 5.5 [1M]',    group: 'explicit', family: 'opus',   effortLevels: EFFORT_FULL, contextOneMillion: true, description: 'Legacy — identical to Opus 5.5 (1M native).' },
  // Opus 5 (GA): drop-in at Opus 4.8 pricing. Full five-level effort (incl. xhigh);
  // adaptive thinking on by default.
  { id: 'claude-opus-5',          label: 'Opus 5',           group: 'explicit', family: 'opus',   effortLevels: EFFORT_FULL, contextOneMillion: true, description: 'Previous Opus generation — strongest on agentic coding and long-horizon work, at Opus 4.8 pricing. 1M context natively, effort default high.' },
  { id: 'claude-opus-5[1m]',      label: 'Opus 5 [1M]',      group: 'explicit', family: 'opus',   effortLevels: EFFORT_FULL, contextOneMillion: true, description: 'Legacy — identical to Opus 5 (1M native).' },
  { id: 'claude-opus-4-8',        label: 'Opus 4.8',         group: 'explicit', family: 'opus',   effortLevels: EFFORT_FULL, contextOneMillion: true },
  { id: 'claude-opus-4-8[1m]',    label: 'Opus 4.8 [1M]',    group: 'explicit', family: 'opus',   effortLevels: EFFORT_FULL, contextOneMillion: true, description: 'Legacy — identical to Opus 4.8 (1M native).' },
  { id: 'claude-opus-4-7',        label: 'Opus 4.7',         group: 'explicit', family: 'opus',   effortLevels: EFFORT_FULL, contextOneMillion: true },
  { id: 'claude-opus-4-7[1m]',    label: 'Opus 4.7 [1M]',    group: 'explicit', family: 'opus',   effortLevels: EFFORT_FULL, contextOneMillion: true, description: 'Legacy — identical to Opus 4.7 (1M native).' },
  // Opus 4.6 / Sonnet 4.6: the ONLY current models still plan-gated behind [1m].
  { id: 'claude-opus-4-6',        label: 'Opus 4.6',         group: 'explicit', family: 'opus',   effortLevels: EFFORT_46 },
  { id: 'claude-opus-4-6[1m]',    label: 'Opus 4.6 [1M]',    group: 'explicit', family: 'opus',   effortLevels: EFFORT_46, contextOneMillion: true },
  { id: 'claude-opus-4-5-20251101', label: 'Opus 4.5',       group: 'explicit', family: 'opus',   effortLevels: EFFORT_NONE },
  { id: 'claude-opus-4-1-20250805', label: 'Opus 4.1',       group: 'explicit', family: 'opus',   effortLevels: EFFORT_NONE },
  { id: 'claude-opus-4-20250514',   label: 'Opus 4',         group: 'explicit', family: 'opus',   effortLevels: EFFORT_NONE },

  // ---------- Explicit — Sonnet ----------
  // Sonnet 5.6 (GA 2026-12-21): successor to Sonnet 5.5 at the same $2/$10 (cache
  // reads 5% of input). 1M native, 128K output, always-on adaptive thinking,
  // full five-level effort, default MEDIUM (Sonnet 5.5 defaulted to high on the
  // API). Needs Claude Code 2.1.354+. Single entry, no [1m] row.
  { id: 'claude-sonnet-5-6',       label: 'Sonnet 5.6',       group: 'explicit', family: 'sonnet', effortLevels: EFFORT_FULL, contextOneMillion: true, description: 'Current Sonnet (successor to Sonnet 5.5) — speed and intelligence for everyday coding and agent work, $2/$10. 1M context natively, always-on adaptive thinking, effort default medium. Requires Claude Code 2.1.354+.' },
  // Sonnet 5.5 (GA): successor to Sonnet 5 at the same $2/$10, 1M native, 128K
  // output, full five-level effort (default high, levels recalibrated). Claude Code
  // docs: "Sonnet 5.5 and Sonnet 5 always run with the 1M context window. There is
  // no 200K variant, no [1m] suffix to select, and no usage credits required on any
  // plan." Single entry, no [1m] row (Fable/Haiku 5.5 shape).
  { id: 'claude-sonnet-5-5',       label: 'Sonnet 5.5',       group: 'explicit', family: 'sonnet', effortLevels: EFFORT_FULL, contextOneMillion: true, description: 'Previous Sonnet generation — everyday coding and agent work, $2/$10. 1M context natively, adaptive thinking.' },
  // Sonnet 5: 1M native (see Sonnet 5.5 note). The [1m] row is kept for saved
  // agent defaults; extraUsage dropped — no usage credits on Sonnet 5+.
  { id: 'claude-sonnet-5',         label: 'Sonnet 5',         group: 'explicit', family: 'sonnet', effortLevels: EFFORT_FULL, contextOneMillion: true, description: 'Previous Sonnet generation. 1M context natively.' },
  { id: 'claude-sonnet-5[1m]',     label: 'Sonnet 5 [1M]',    group: 'explicit', family: 'sonnet', effortLevels: EFFORT_FULL, contextOneMillion: true, description: 'Legacy — identical to Sonnet 5 (1M native).' },
  { id: 'claude-sonnet-4-6',       label: 'Sonnet 4.6',       group: 'explicit', family: 'sonnet', effortLevels: EFFORT_46 },
  { id: 'claude-sonnet-4-6[1m]',   label: 'Sonnet 4.6 [1M]',  group: 'explicit', family: 'sonnet', effortLevels: EFFORT_46, contextOneMillion: true, extraUsage: true },
  { id: 'claude-sonnet-4-5-20250929', label: 'Sonnet 4.5',    group: 'explicit', family: 'sonnet', effortLevels: EFFORT_NONE },
  { id: 'claude-sonnet-4-20250514',   label: 'Sonnet 4',      group: 'explicit', family: 'sonnet', effortLevels: EFFORT_NONE },

  // ---------- Explicit — Haiku ----------
  // Haiku 5.5 (GA 2026-10-07): $0.10/$0.50 (prompts ≤100K; higher rate beyond),
  // 1M context + 128K output, adaptive thinking on by default, full five-level
  // effort (default medium). Per Claude Code model-config docs, Haiku 5.5 runs
  // 1M on every plan with NO [1m] suffix — so, like Fable, a single entry with
  // contextOneMillion: true and no [1m] variant. No dated snapshot ID exists.
  { id: 'claude-haiku-5-5',          label: 'Haiku 5.5',      group: 'explicit', family: 'haiku',  effortLevels: EFFORT_FULL, contextOneMillion: true, description: 'Cheapest current model ($0.10/$0.50 up to 100K prompt tokens) — classification, routing, extraction, subagents. 1M context, adaptive thinking, effort default medium. Tokenizer counts ~30% more tokens than Haiku 4.5.' },
  { id: 'claude-haiku-4-5-20251001', label: 'Haiku 4.5',      group: 'explicit', family: 'haiku',  effortLevels: EFFORT_NONE },
  { id: 'claude-3-haiku-20240307',   label: 'Haiku 3',        group: 'explicit', family: 'haiku',  effortLevels: EFFORT_NONE },
];

// Lookup helpers ----------------------------------------------------------

export function getModelEntry(id: string): ModelEntry | null {
  return MODEL_CATALOG.find(m => m.id === id) ?? null;
}

export function getSupportedEffortLevels(id: string): EffortLevel[] {
  return getModelEntry(id)?.effortLevels ?? [];
}

export function requiresExtraUsage(id: string): boolean {
  return getModelEntry(id)?.extraUsage ?? false;
}

// Returns the nominal context window in tokens for a given model id.
//   - contextOneMillion: true (1M-native models and explicit `[1m]` variants) → 1,000,000
//   - Everything else in the catalog → 200,000
//   - Empty string (Empty/Default) → 1,000,000 (Claude Code's default resolves to Opus 5.6,
//     which is 1M on every plan).
//   - Unknown IDs: a trailing `[1m]` is honored as 1M (Claude Code accepts the suffix on any
//     full model name, and a saved agent default may carry one); otherwise 200K — a safer
//     default for warning purposes (false positive warnings on model change are less harmful
//     than false negatives).
export function getContextWindow(id: string): number {
  if (id === '') return 1_000_000;
  const entry = getModelEntry(id);
  if (!entry) return id.endsWith('[1m]') ? 1_000_000 : 200_000;
  return entry.contextOneMillion ? 1_000_000 : 200_000;
}

// Option lists for Global Settings "Known Variables" env var dropdowns.
// Keys must be ALL_CAPS env var names; values are the literal strings written
// to ClaudeEnvVars. A value of "" means "None (omit)".

export const ENV_OPUS_MODEL_OPTIONS: string[] = [
  'claude-opus-5-6',
  'claude-opus-5-5',
  'claude-opus-5-5[1m]',
  'claude-opus-5',
  'claude-opus-5[1m]',
  'claude-opus-4-8',
  'claude-opus-4-8[1m]',
  'claude-opus-4-7',
  'claude-opus-4-7[1m]',
  'claude-opus-4-6',
  'claude-opus-4-6[1m]',
  'claude-opus-4-5-20251101',
];

export const ENV_SONNET_MODEL_OPTIONS: string[] = [
  'claude-sonnet-5-6',
  'claude-sonnet-5-5',
  'claude-sonnet-5',
  'claude-sonnet-5[1m]',
  'claude-sonnet-4-6',
  'claude-sonnet-4-6[1m]',
  'claude-sonnet-4-5-20250929',
];

export const ENV_HAIKU_MODEL_OPTIONS: string[] = [
  'claude-haiku-5-5',
  'claude-haiku-4-5-20251001',
  'claude-3-haiku-20240307',
];

export const ENV_ANY_MODEL_OPTIONS: string[] = [
  // Skip the zero-value entry ("") and the "best" meta-alias which just tracks opus.
  ...MODEL_CATALOG
    .filter(m => m.id !== '' && m.id !== 'best')
    .map(m => m.id),
];

export const ENV_EFFORT_OPTIONS: string[] = [
  'auto',
  'low',
  'medium',
  'high',
  'xhigh',
  'max',
];
