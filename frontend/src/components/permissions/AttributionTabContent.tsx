// Attribution tab — per-agent override of Claude Code's `attribution` setting,
// written to {folder}/.claude/settings.local.json.
//
// Each field has three states, and the difference matters:
//   undefined → not set here; inherits from project/user settings or the default
//   ''        → set to empty; HIDES the attribution
//   'text'    → custom text

import type { CSSProperties } from 'react';

export interface AttributionValue {
  commit?: string;
  pr?: string;
  sessionUrl?: boolean;
}

interface AttributionTabContentProps {
  local: AttributionValue;
  project: AttributionValue;
  global: AttributionValue;
  onChange: (next: AttributionValue) => void;
}

type TextMode = 'inherit' | 'custom' | 'hidden';

const COMMIT_DEFAULT = 'Co-Authored-By: <model name> <noreply@anthropic.com>';
const PR_DEFAULT = '🤖 Generated with [Claude Code](https://claude.com/claude-code)';

function textMode(value: string | undefined): TextMode {
  if (value === undefined) return 'inherit';
  return value === '' ? 'hidden' : 'custom';
}

// What the agent gets when the local file does not set this field.
function inheritedText(
  key: 'commit' | 'pr',
  project: AttributionValue,
  global: AttributionValue,
  fallback: string
): { source: string; text: string } {
  for (const [source, scope] of [['project settings', project], ['global settings', global]] as const) {
    const value = scope[key];
    if (value !== undefined) {
      return { source, text: value === '' ? '(hidden)' : value };
    }
  }
  return { source: 'Claude Code default', text: fallback };
}

function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { id: T; label: string }[];
  value: T;
  onChange: (id: T) => void;
}) {
  return (
    <div style={{ display: 'inline-flex', border: '1px solid #333', borderRadius: '6px', overflow: 'hidden' }}>
      {options.map((opt, idx) => {
        const active = opt.id === value;
        return (
          <button
            key={opt.id}
            onClick={() => onChange(opt.id)}
            style={{
              padding: '0.3rem 0.8rem',
              background: active ? '#d97757' : 'transparent',
              color: active ? '#fff' : '#888',
              border: 'none',
              borderLeft: idx > 0 ? '1px solid #333' : 'none',
              fontSize: '0.75rem',
              fontWeight: active ? 500 : 400,
              cursor: 'pointer',
            }}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

const cardStyle: CSSProperties = {
  border: '1px solid #2a2a2a',
  borderRadius: '8px',
  background: '#0d0d0d',
  padding: '0.75rem 1rem',
  display: 'flex',
  flexDirection: 'column',
  gap: '0.6rem',
};

const inheritedStyle: CSSProperties = {
  fontSize: '0.72rem',
  color: '#666',
  fontFamily: 'monospace',
  whiteSpace: 'pre-wrap',
  wordBreak: 'break-word',
  background: '#141414',
  border: '1px solid #222',
  borderRadius: '4px',
  padding: '0.4rem 0.5rem',
};

function TextField({
  title,
  description,
  fieldKey,
  fallback,
  local,
  project,
  global,
  onChange,
}: {
  title: string;
  description: string;
  fieldKey: 'commit' | 'pr';
  fallback: string;
  local: AttributionValue;
  project: AttributionValue;
  global: AttributionValue;
  onChange: (next: AttributionValue) => void;
}) {
  const value = local[fieldKey];
  const mode = textMode(value);
  const inherited = inheritedText(fieldKey, project, global, fallback);

  const setMode = (next: TextMode) => {
    if (next === mode) return;
    const updated = { ...local };
    if (next === 'inherit') {
      delete updated[fieldKey];
    } else if (next === 'hidden') {
      updated[fieldKey] = '';
    } else {
      // Start a custom value from what is currently inherited, so the user
      // edits real text instead of an empty box (empty would mean "hidden").
      updated[fieldKey] = inherited.text === '(hidden)' ? fallback : inherited.text;
    }
    onChange(updated);
  };

  return (
    <div style={cardStyle}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem' }}>
        <div>
          <div style={{ fontSize: '0.9rem', fontWeight: 600, color: '#e8e8e8' }}>{title}</div>
          <div style={{ fontSize: '0.75rem', color: '#666', marginTop: '0.15rem' }}>{description}</div>
        </div>
        <SegmentedControl<TextMode>
          value={mode}
          onChange={setMode}
          options={[
            { id: 'inherit', label: 'Inherit' },
            { id: 'custom', label: 'Custom' },
            { id: 'hidden', label: 'Hidden' },
          ]}
        />
      </div>

      {mode === 'inherit' && (
        <div>
          <div style={{ fontSize: '0.7rem', color: '#555', marginBottom: '0.25rem' }}>
            Not set for this agent. Using {inherited.source}:
          </div>
          <div style={inheritedStyle}>{inherited.text}</div>
        </div>
      )}

      {mode === 'custom' && (
        <textarea
          value={value ?? ''}
          onChange={(e) => onChange({ ...local, [fieldKey]: e.target.value })}
          rows={3}
          spellCheck={false}
          style={{
            width: '100%',
            boxSizing: 'border-box',
            padding: '0.5rem',
            background: '#141414',
            border: '1px solid #333',
            borderRadius: '4px',
            color: '#ccc',
            fontSize: '0.78rem',
            fontFamily: 'monospace',
            resize: 'vertical',
            outline: 'none',
          }}
        />
      )}
      {mode === 'custom' && value === '' && (
        <div style={{ fontSize: '0.7rem', color: '#d97757' }}>
          Empty text hides the attribution — same as Hidden.
        </div>
      )}

      {mode === 'hidden' && (
        <div style={{ fontSize: '0.75rem', color: '#888' }}>
          Nothing is appended. Saved as an empty string.
        </div>
      )}
    </div>
  );
}

type SessionUrlMode = 'inherit' | 'include' | 'omit';

export function AttributionTabContent({ local, project, global, onChange }: AttributionTabContentProps) {
  const sessionMode: SessionUrlMode =
    local.sessionUrl === undefined ? 'inherit' : local.sessionUrl ? 'include' : 'omit';

  const inheritedSessionUrl =
    project.sessionUrl !== undefined
      ? { source: 'project settings', value: project.sessionUrl }
      : global.sessionUrl !== undefined
        ? { source: 'global settings', value: global.sessionUrl }
        : { source: 'Claude Code default', value: true };

  const setSessionMode = (next: SessionUrlMode) => {
    const updated = { ...local };
    if (next === 'inherit') delete updated.sessionUrl;
    else updated.sessionUrl = next === 'include';
    onChange(updated);
  };

  return (
    <div style={{ padding: '1rem', display: 'flex', flexDirection: 'column', gap: '1rem', overflow: 'auto' }}>
      <div style={{ fontSize: '0.8rem', color: '#666', lineHeight: 1.5 }}>
        Text Claude Code appends to commits and pull requests made by this agent. Overrides here are
        saved to the project's{' '}
        <code style={{ background: '#1a1a1a', padding: '0.1rem 0.3rem', borderRadius: '3px', fontSize: '0.75rem' }}>
          .claude/settings.local.json
        </code>{' '}
        and take precedence over project and global settings. Fields left on Inherit are not written.
      </div>

      <TextField
        title="Commit"
        description="Appended to commit messages. Git trailers are allowed."
        fieldKey="commit"
        fallback={COMMIT_DEFAULT}
        local={local}
        project={project}
        global={global}
        onChange={onChange}
      />

      <TextField
        title="Pull request"
        description="Appended to pull request descriptions."
        fieldKey="pr"
        fallback={PR_DEFAULT}
        local={local}
        project={project}
        global={global}
        onChange={onChange}
      />

      <div style={cardStyle}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem' }}>
          <div>
            <div style={{ fontSize: '0.9rem', fontWeight: 600, color: '#e8e8e8' }}>Session link</div>
            <div style={{ fontSize: '0.75rem', color: '#666', marginTop: '0.15rem' }}>
              The claude.ai session link on commits and PRs from cloud and Remote Control sessions.
              No effect on local sessions.
            </div>
          </div>
          <SegmentedControl<SessionUrlMode>
            value={sessionMode}
            onChange={setSessionMode}
            options={[
              { id: 'inherit', label: 'Inherit' },
              { id: 'include', label: 'Include' },
              { id: 'omit', label: 'Omit' },
            ]}
          />
        </div>
        {sessionMode === 'inherit' && (
          <div style={{ fontSize: '0.7rem', color: '#555' }}>
            Not set for this agent. Using {inheritedSessionUrl.source}:{' '}
            {inheritedSessionUrl.value ? 'included' : 'omitted'}.
          </div>
        )}
      </div>
    </div>
  );
}
