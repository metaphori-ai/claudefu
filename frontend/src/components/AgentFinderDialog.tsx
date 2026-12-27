import { useEffect, useMemo, useRef, useState } from 'react';
import { DialogBase } from './DialogBase';
import { fuzzyFilter } from '../utils/fuzzyMatch';
import { workspace } from '../../wailsjs/go/models';

interface AgentFinderDialogProps {
  isOpen: boolean;
  onClose: () => void;
  agents: workspace.Agent[];        // sidebar order
  currentAgentId: string | null;
  onSelectAgent: (agentId: string) => void;
}

const MAX_NUMBERED = 9;

function agentLabel(agent: workspace.Agent): string {
  return agent.slug || agent.folder.split('/').pop() || agent.folder;
}

// Render `text` with the matched character positions emphasised.
function Highlighted({ text, positions }: { text: string; positions: number[] }) {
  if (positions.length === 0) return <>{text}</>;
  const marked = new Set(positions);
  return (
    <>
      {Array.from(text).map((ch, i) =>
        marked.has(i)
          ? <span key={i} style={{ color: '#d97757', fontWeight: 600 }}>{ch}</span>
          : <span key={i}>{ch}</span>
      )}
    </>
  );
}

/**
 * CMD-F agent finder. Type letters in order to filter (ja → yojana, ta- →
 * every ta-* agent, bff → ss-bff / ta-bff). Press a result's number, or Enter
 * on the highlighted row, to jump to that agent.
 */
export function AgentFinderDialog({ isOpen, onClose, agents, currentAgentId, onSelectAgent }: AgentFinderDialogProps) {
  const [query, setQuery] = useState('');
  const [highlight, setHighlight] = useState(0);
  const rowRefs = useRef<(HTMLDivElement | null)[]>([]);

  // Fresh search every time the finder opens.
  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setHighlight(0);
    }
  }, [isOpen]);

  const results = useMemo(() => fuzzyFilter(query, agents, agentLabel), [query, agents]);

  useEffect(() => {
    rowRefs.current[highlight]?.scrollIntoView({ block: 'nearest' });
  }, [highlight]);

  const choose = (index: number) => {
    const picked = results[index];
    if (!picked) return;
    onClose();
    onSelectAgent(picked.item.id);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    // A bare digit picks that numbered result instead of typing into the query.
    if (!e.metaKey && !e.ctrlKey && !e.altKey && e.key >= '1' && e.key <= '9') {
      e.preventDefault();
      choose(parseInt(e.key, 10) - 1);
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlight(h => Math.min(h + 1, results.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlight(h => Math.max(h - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      choose(highlight);
    }
  };

  return (
    <DialogBase isOpen={isOpen} onClose={onClose} title="Find Agent" width="520px" maxHeight="70vh">
      <div style={{ padding: '0.75rem 1rem', borderBottom: '1px solid #333', flexShrink: 0 }}>
        <input
          autoFocus
          value={query}
          onChange={(e) => { setQuery(e.target.value); setHighlight(0); }}
          onKeyDown={handleKeyDown}
          placeholder="Type part of an agent name…"
          spellCheck={false}
          style={{
            width: '100%',
            boxSizing: 'border-box',
            padding: '0.55rem 0.75rem',
            background: '#0a0a0a',
            border: '1px solid #333',
            borderRadius: '6px',
            color: '#ccc',
            fontSize: '0.9rem',
            fontFamily: 'inherit',
            outline: 'none',
          }}
        />
      </div>

      <div style={{ overflowY: 'auto', flex: 1, padding: '0.25rem 0' }}>
        {results.length === 0 ? (
          <div style={{ padding: '1.5rem', textAlign: 'center', color: '#555', fontSize: '0.85rem' }}>
            No agents match
          </div>
        ) : results.map(({ item: agent, match }, idx) => {
          const isHighlighted = idx === highlight;
          const label = agentLabel(agent);
          return (
            <div
              key={agent.id}
              ref={(el) => { rowRefs.current[idx] = el; }}
              onClick={() => choose(idx)}
              onMouseEnter={() => setHighlight(idx)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.75rem',
                padding: '0.45rem 1rem',
                cursor: 'pointer',
                background: isHighlighted ? '#252525' : 'transparent',
                borderLeft: `3px solid ${isHighlighted ? '#d97757' : 'transparent'}`,
              }}
            >
              {/* Number key hint — only the first nine results are numbered */}
              <span style={{
                width: '1.4rem',
                height: '1.4rem',
                flexShrink: 0,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                borderRadius: '4px',
                border: idx < MAX_NUMBERED ? '1px solid #444' : '1px solid transparent',
                color: idx < MAX_NUMBERED ? '#d97757' : 'transparent',
                fontSize: '0.75rem',
                fontFamily: 'ui-monospace, monospace',
              }}>
                {idx < MAX_NUMBERED ? idx + 1 : ''}
              </span>
              <div style={{ minWidth: 0, flex: 1, textAlign: 'left' }}>
                <div style={{ color: '#e8e8e8', fontSize: '0.9rem' }}>
                  <Highlighted text={label} positions={match.positions} />
                  {agent.id === currentAgentId && (
                    <span style={{ color: '#555', fontSize: '0.7rem', marginLeft: '0.5rem' }}>current</span>
                  )}
                </div>
                <div style={{
                  color: '#555',
                  fontSize: '0.7rem',
                  fontFamily: 'ui-monospace, monospace',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}>
                  {agent.folder}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div style={{
        padding: '0.5rem 1rem',
        borderTop: '1px solid #333',
        color: '#555',
        fontSize: '0.7rem',
        flexShrink: 0,
        textAlign: 'left',
      }}>
        1–9 jump to result · ↑↓ move · Enter select · Esc close
      </div>
    </DialogBase>
  );
}
