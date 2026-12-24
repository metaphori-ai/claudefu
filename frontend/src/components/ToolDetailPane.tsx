import { useState, useEffect, useCallback, useRef } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { GetSubagentConversation } from '../../wailsjs/go/main/App';
import { types } from '../../wailsjs/go/models';
import { SlideInPane } from './SlideInPane';
import { getImageUrl } from '../utils/messageUtils';

interface ContentBlock {
  type: string;
  text?: string;
  // Tool use
  id?: string;
  name?: string;
  input?: any;
  // Tool result
  tool_use_id?: string;
  content?: any;
  is_error?: boolean;
  images?: { type: string; media_type?: string; data: string }[];
}

interface ToolDetailPaneProps {
  toolCall: ContentBlock | null;
  toolResult: ContentBlock | null;
  // Timestamp of the message that owns this tool call — used to reproduce the
  // Inbox inject format verbatim in the AgentMessage Copy.
  toolTimestamp?: string;
  isOpen: boolean;
  onClose: () => void;
  // Context for loading subagent conversations
  agentID?: string;
  sessionID?: string;
}

// Tool colors and labels
const TOOL_CONFIG: Record<string, { color: string; label: string }> = {
  Read: { color: '#60a5fa', label: 'Read' },
  Write: { color: '#34d399', label: 'Write' },
  Edit: { color: '#fbbf24', label: 'Edit' },
  Bash: { color: '#a78bfa', label: 'Bash' },
  Glob: { color: '#f472b6', label: 'Glob' },
  Grep: { color: '#f472b6', label: 'Grep' },
  WebFetch: { color: '#38bdf8', label: 'WebFetch' },
  WebSearch: { color: '#38bdf8', label: 'WebSearch' },
  Task: { color: '#fb923c', label: 'Agent' },
  Agent: { color: '#fb923c', label: 'Agent' },  // Claude Code 2.1.90+ renamed Task to Agent
  TodoWrite: { color: '#4ade80', label: 'TodoWrite' },
  LSP: { color: '#c084fc', label: 'LSP' },
  NotebookEdit: { color: '#fbbf24', label: 'NotebookEdit' },
  AskUserQuestion: { color: '#d97757', label: 'Question' },
  EnterPlanMode: { color: '#60a5fa', label: 'Plan' },
  ExitPlanMode: { color: '#4ade80', label: 'Exit Plan' },
};

function getToolConfig(toolName: string) {
  return TOOL_CONFIG[toolName] || { color: '#888', label: toolName };
}

function isAgentTool(name?: string) {
  return name === 'Task' || name === 'Agent';
}

// MCP tools arrive namespaced on the wire as `mcp__{server}__{Tool}`
// (e.g. mcp__claudefu__AgentMessage). Strip the namespace to match the bare
// tool name used in the MCP tool definitions and settings UI.
function bareToolName(name?: string): string {
  if (!name) return '';
  const idx = name.lastIndexOf('__');
  return idx >= 0 ? name.slice(idx + 2) : name;
}

function isAgentMessageTool(name?: string) {
  const bare = bareToolName(name);
  return bare === 'AgentMessage' || bare === 'AgentBroadcast';
}

function formatInput(toolName: string, input: any): string {
  if (!input) return '';

  switch (toolName) {
    case 'Read':
      let readStr = `file_path: ${input.file_path || 'N/A'}`;
      if (input.offset) readStr += `\noffset: ${input.offset}`;
      if (input.limit) readStr += `\nlimit: ${input.limit}`;
      return readStr;

    case 'Write':
      return `file_path: ${input.file_path || 'N/A'}\n\nContent:\n${input.content || ''}`;

    case 'Edit':
      return `file_path: ${input.file_path || 'N/A'}\n\nold_string:\n${input.old_string || ''}\n\nnew_string:\n${input.new_string || ''}`;

    case 'Bash':
      let bashStr = `command: ${input.command || 'N/A'}`;
      if (input.description) bashStr = `description: ${input.description}\n\n${bashStr}`;
      if (input.timeout) bashStr += `\ntimeout: ${input.timeout}ms`;
      return bashStr;

    case 'Glob':
      let globStr = `pattern: ${input.pattern || 'N/A'}`;
      if (input.path) globStr += `\npath: ${input.path}`;
      return globStr;

    case 'Grep':
      let grepStr = `pattern: ${input.pattern || 'N/A'}`;
      if (input.path) grepStr += `\npath: ${input.path}`;
      if (input.glob) grepStr += `\nglob: ${input.glob}`;
      return grepStr;

    case 'WebFetch':
      return `url: ${input.url || 'N/A'}\nprompt: ${input.prompt || 'N/A'}`;

    case 'WebSearch':
      return `query: ${input.query || 'N/A'}`;

    case 'Task':
    case 'Agent':
      // Task/Agent input is rendered as structured JSX, not plain text
      return '';

    case 'TodoWrite':
      const todos = input.todos;
      if (Array.isArray(todos)) {
        return todos.map((t: any, i: number) =>
          `${i + 1}. [${t.status}] ${t.content}`
        ).join('\n');
      }
      return JSON.stringify(input, null, 2);

    default:
      return JSON.stringify(input, null, 2);
  }
}

// Helper to convert content to string
function contentToString(content: any): string {
  if (typeof content === 'string') return content;
  if (content === undefined || content === null) return '';
  return JSON.stringify(content);
}

export function ToolDetailPane({ toolCall, toolResult, toolTimestamp, isOpen, onClose, agentID, sessionID }: ToolDetailPaneProps) {
  const [subagentMessages, setSubagentMessages] = useState<types.Message[]>([]);
  const [loadingSubagent, setLoadingSubagent] = useState(false);
  const [subagentExpanded, setSubagentExpanded] = useState(false);
  const [subagentError, setSubagentError] = useState<string | null>(null);
  const [subagentStatus, setSubagentStatus] = useState<'idle' | 'running' | 'completed'>('idle');
  const [messageCopied, setMessageCopied] = useState(false);
  const subagentScrollRef = useRef<HTMLDivElement>(null);

  // Clear the copied state after the same 2s window the Inbox uses
  useEffect(() => {
    if (messageCopied) {
      const timer = setTimeout(() => setMessageCopied(false), 2000);
      return () => clearTimeout(timer);
    }
  }, [messageCopied]);

  // Auto-scroll subagent conversation to bottom when new messages arrive
  useEffect(() => {
    if (subagentScrollRef.current && subagentExpanded) {
      subagentScrollRef.current.scrollTop = subagentScrollRef.current.scrollHeight;
    }
  }, [subagentMessages, subagentExpanded]);

  // Extract subagent ID from Task tool result (memoize for stability)
  const subagentId = isAgentTool(toolCall?.name) && toolResult?.content
    ? (() => {
        const content = typeof toolResult.content === 'string'
          ? toolResult.content
          : JSON.stringify(toolResult.content);
        const match = content.match(/agentId:\s*([a-zA-Z0-9-]+)/);
        if (match) {
          const id = match[1];
          return id.startsWith('agent-') ? id : `agent-${id}`;
        }
        return null;
      })()
    : null;

  // Subscribe to live subagent messages via DOM events
  useEffect(() => {
    if (!isOpen || !isAgentTool(toolCall?.name)) return;

    const handleMessages = (e: Event) => {
      const envelope = (e as CustomEvent).detail;
      const payload = envelope?.Payload || envelope?.payload;
      if (!payload?.messages) return;
      setSubagentMessages(prev => [...prev, ...payload.messages]);
      setSubagentStatus('running');
      setSubagentExpanded(true);
    };

    const handleStarted = (e: Event) => {
      const envelope = (e as CustomEvent).detail;
      if (envelope) {
        setSubagentStatus('running');
        setSubagentExpanded(true);
      }
    };

    const handleCompleted = () => {
      setSubagentStatus('completed');
    };

    window.addEventListener('claudefu:subagent-messages', handleMessages);
    window.addEventListener('claudefu:subagent-started', handleStarted);
    window.addEventListener('claudefu:subagent-completed', handleCompleted);
    return () => {
      window.removeEventListener('claudefu:subagent-messages', handleMessages);
      window.removeEventListener('claudefu:subagent-started', handleStarted);
      window.removeEventListener('claudefu:subagent-completed', handleCompleted);
    };
  }, [isOpen, toolCall?.name]);

  // Reset state when tool changes
  useEffect(() => {
    setSubagentMessages([]);
    setSubagentStatus('idle');
    setSubagentError(null);
    setMessageCopied(false);
  }, [toolCall?.id]);

  // Load subagent conversation on demand (for completed subagents)
  const loadSubagentConversation = useCallback(async () => {
    if (!agentID || !sessionID || !subagentId) return;

    setLoadingSubagent(true);
    setSubagentError(null);
    try {
      const messages = await GetSubagentConversation(agentID, sessionID, subagentId);
      setSubagentMessages(messages || []);
      setSubagentStatus('completed');
    } catch (err) {
      setSubagentError(err instanceof Error ? err.message : 'Failed to load subagent conversation');
    } finally {
      setLoadingSubagent(false);
    }
  }, [agentID, sessionID, subagentId]);

  if (!toolCall) return null;

  const config = getToolConfig(toolCall.name || '');

  // Images returned inside the tool result (e.g. Read on a .png).
  const resultImageUrls = (toolResult?.images || [])
    .map(img => getImageUrl(img))
    .filter((url): url is string => !!url);
  const resultText = toolResult ? contentToString(toolResult.content) : '';

  // For Task tool, derive a better title with subagent_type
  const paneTitle = isAgentTool(toolCall.name) && toolCall.input?.subagent_type
    ? `${toolCall.input.subagent_type.charAt(0).toUpperCase() + toolCall.input.subagent_type.slice(1)} Agent`
    : config.label;

  return (
    <SlideInPane
      isOpen={isOpen}
      onClose={onClose}
      title={paneTitle}
      titleColor={config.color}
      storageKey="toolDetail"
      defaultWidth={600}
    >
      {/* Input Section */}
      <div style={{ marginBottom: '1.5rem' }}>
        {isAgentTool(toolCall.name) && toolCall.input ? (
          // Structured Task/Agent input display
          <div>
            {/* Subagent type badge + description header */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.75rem' }}>
              {toolCall.input.subagent_type && (
                <span style={{
                  padding: '0.2rem 0.6rem',
                  borderRadius: '4px',
                  fontSize: '0.75rem',
                  fontWeight: 600,
                  background: 'rgba(251, 146, 60, 0.15)',
                  color: '#fb923c',
                  border: '1px solid rgba(251, 146, 60, 0.3)',
                  textTransform: 'capitalize',
                }}>
                  {toolCall.input.subagent_type}
                </span>
              )}
              {toolCall.input.description && (
                <span style={{ fontSize: '0.9rem', color: '#ccc', fontWeight: 500 }}>
                  {toolCall.input.description}
                </span>
              )}
            </div>

            {/* Prompt as readable text */}
            {toolCall.input.prompt && (
              <div style={{
                background: '#1a1a1a',
                border: '1px solid #333',
                borderRadius: '8px',
                padding: '1rem',
                fontSize: '0.8rem',
                color: '#bbb',
                whiteSpace: 'pre-wrap',
                wordBreak: 'break-word',
                overflow: 'auto',
                maxHeight: '300px',
                lineHeight: 1.5,
                textAlign: 'left',
              }}>
                {toolCall.input.prompt}
              </div>
            )}
          </div>
        ) : (
          // Default input display for all other tools
          <>
            <h3 style={{
              fontSize: '0.75rem',
              fontWeight: 600,
              color: '#666',
              textTransform: 'uppercase',
              letterSpacing: '0.05em',
              marginBottom: '0.75rem'
            }}>
              Input
            </h3>
            <pre style={{
              background: '#1a1a1a',
              border: '1px solid #333',
              borderRadius: '8px',
              padding: '1rem',
              margin: 0,
              fontSize: '0.8rem',
              color: '#ccc',
              whiteSpace: 'pre-wrap',
              wordBreak: 'break-word',
              overflow: 'auto',
              maxHeight: '300px',
              textAlign: 'left'
            }}>
              {formatInput(toolCall.name || '', toolCall.input)}
            </pre>
          </>
        )}
      </div>

      {/* Result Section */}
      {toolResult && (
        <div>
          <h3 style={{
            fontSize: '0.75rem',
            fontWeight: 600,
            color: toolResult.is_error ? '#f87171' : '#666',
            textTransform: 'uppercase',
            letterSpacing: '0.05em',
            marginBottom: '0.75rem'
          }}>
            {toolResult.is_error ? 'Error' : 'Result'}
          </h3>
          <div style={{
            background: toolResult.is_error ? '#1a1111' : '#1a1a1a',
            border: `1px solid ${toolResult.is_error ? '#4a2222' : '#333'}`,
            borderRadius: '8px',
            padding: '1rem',
            fontSize: '0.8rem',
            color: toolResult.is_error ? '#f87171' : '#ccc',
            overflow: 'auto',
            // Image results size themselves (see the img below), so the text
            // cap is lifted for them.
            maxHeight: resultImageUrls.length > 0 ? undefined : '500px',
            textAlign: 'left'
          }}>
            {(resultText || resultImageUrls.length === 0) && (
              toolCall.name === 'Read' || toolCall.name === 'Bash' || toolCall.name === 'Grep' || toolCall.name === 'Glob' ? (
                <pre style={{
                  margin: 0,
                  whiteSpace: 'pre-wrap',
                  wordBreak: 'break-word',
                  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, monospace',
                  textAlign: 'left'
                }}>
                  {resultText || '(empty)'}
                </pre>
              ) : (
                <div className="markdown-content" style={{ textAlign: 'left' }}>
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>
                    {resultText || '(empty)'}
                  </ReactMarkdown>
                </div>
              )
            )}
            {resultImageUrls.map((url, idx) => (
              <img
                key={idx}
                src={url}
                alt={`Tool result image ${idx + 1}`}
                style={{
                  // Fit whichever dimension is larger: never wider than the
                  // pane, never taller than most of the window.
                  display: 'block',
                  maxWidth: '100%',
                  maxHeight: '70vh',
                  width: 'auto',
                  height: 'auto',
                  objectFit: 'contain',
                  borderRadius: '4px',
                  marginTop: resultText || idx > 0 ? '0.75rem' : 0
                }}
              />
            ))}
          </div>
        </div>
      )}

      {/* Message Section (for AgentMessage / AgentBroadcast) — renders the sent
          message the same way the Inbox renders a received one (markdown-content
          + ReactMarkdown), with the Inbox's Copy button, so it can be copied and
          pasted to the recipient agent manually. */}
      {isAgentMessageTool(toolCall.name) && toolCall.input?.message && (
        <div style={{ marginTop: '1.5rem' }}>
          <h3 style={{
            fontSize: '0.75rem',
            fontWeight: 600,
            color: '#666',
            textTransform: 'uppercase',
            letterSpacing: '0.05em',
            marginBottom: '0.75rem'
          }}>
            Message
          </h3>
          <div style={{
            background: '#1a1a1a',
            border: '1px solid #333',
            borderRadius: '8px',
            padding: '1rem',
            overflow: 'auto',
            maxHeight: '500px',
            textAlign: 'left',
          }}>
            <div
              className="markdown-content"
              style={{
                color: '#ccc',
                fontSize: '0.7rem',
                lineHeight: 1.25,
                textAlign: 'left',
              }}
            >
              <ReactMarkdown remarkPlugins={[remarkGfm]}>
                {toolCall.input.message}
              </ReactMarkdown>
            </div>
          </div>

          {/* Actions — same shape as the Inbox message actions */}
          <div style={{
            marginTop: '0.75rem',
            display: 'flex',
            gap: '0.75rem',
            justifyContent: 'flex-end',
          }}>
            <button
              onClick={() => {
                // Byte-for-byte the Inbox inject format (Sidebar.tsx handleInjectMessage):
                //   `[Message from ${msg.fromAgentName} at ${msg.timestamp}]\n${msg.message}\n---\n`
                // Raw markdown body — never the rendered output.
                const injectText = `[Message from ${toolCall.input.from_agent} at ${toolTimestamp}]\n${toolCall.input.message}\n---\n`;
                navigator.clipboard.writeText(injectText);
                setMessageCopied(true);
              }}
              style={{
                padding: '0.5rem 1rem',
                borderRadius: '6px',
                border: '1px solid #444',
                background: messageCopied ? '#16a34a22' : 'transparent',
                color: messageCopied ? '#22c55e' : '#888',
                fontSize: '0.85rem',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '0.4rem',
                transition: 'all 0.2s ease',
              }}
            >
              {messageCopied ? (
                <>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                  Copied!
                </>
              ) : (
                'Copy'
              )}
            </button>
          </div>
        </div>
      )}

      {/* Subagent Conversation Section (for Task tool) */}
      {isAgentTool(toolCall.name) && (subagentId || subagentMessages.length > 0 || subagentStatus === 'running') && (
        <div style={{ marginTop: '1.5rem' }}>
          <button
            onClick={() => {
              if (!subagentExpanded && subagentMessages.length === 0 && !loadingSubagent && subagentId) {
                loadSubagentConversation();
              }
              setSubagentExpanded(!subagentExpanded);
            }}
            style={{
              width: '100%',
              padding: '0.75rem',
              background: '#1a1a1a',
              border: '1px solid #333',
              borderRadius: '8px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              cursor: 'pointer',
              color: '#fb923c'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = '#252525';
              e.currentTarget.style.borderColor = '#444';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = '#1a1a1a';
              e.currentTarget.style.borderColor = '#333';
            }}
          >
            <span style={{ fontWeight: 500, fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              Agent Conversation
              {subagentMessages.length > 0 && (
                <span style={{ fontSize: '0.7rem', color: '#888', fontWeight: 400 }}>
                  ({subagentMessages.length} messages)
                </span>
              )}
              {subagentStatus === 'running' && (
                <span style={{
                  fontSize: '0.65rem', color: '#fb923c',
                  background: 'rgba(251, 146, 60, 0.15)',
                  padding: '0.1rem 0.4rem', borderRadius: '3px',
                }}>
                  LIVE
                </span>
              )}
            </span>
            <span style={{ color: '#666', fontSize: '0.7rem' }}>
              {subagentExpanded ? '▼' : '▶'}
            </span>
          </button>

          {subagentExpanded && (
            <div
              ref={subagentScrollRef}
              style={{
                marginTop: '0.5rem',
                background: '#151515',
                border: '1px solid #333',
                borderRadius: '8px',
                maxHeight: '60vh',
                overflow: 'auto'
              }}
            >
              {loadingSubagent ? (
                <div style={{ padding: '1rem', color: '#888', fontSize: '0.8rem' }}>
                  Loading subagent conversation...
                </div>
              ) : subagentError ? (
                <div style={{ padding: '1rem', color: '#f87171', fontSize: '0.8rem' }}>
                  {subagentError}
                </div>
              ) : subagentMessages.length === 0 ? (
                <div style={{ padding: '1rem', color: '#888', fontSize: '0.8rem' }}>
                  No messages found
                </div>
              ) : (
                <div style={{ padding: '0.75rem' }}>
                  {subagentMessages.map((msg, idx) => (
                    <div
                      key={idx}
                      style={{
                        marginBottom: idx < subagentMessages.length - 1 ? '0.75rem' : 0,
                        padding: '0.5rem 0.75rem',
                        background: msg.type === 'user' ? '#1a2a1a' : '#1a1a2a',
                        borderRadius: '6px',
                        borderLeft: `3px solid ${msg.type === 'user' ? '#34d399' : '#60a5fa'}`
                      }}
                    >
                      <div style={{
                        fontSize: '0.7rem',
                        fontWeight: 600,
                        color: msg.type === 'user' ? '#34d399' : msg.type === 'tool_result_carrier' ? '#a78bfa' : '#60a5fa',
                        marginBottom: '0.25rem',
                        textTransform: 'uppercase'
                      }}>
                        {msg.type === 'tool_result_carrier' ? 'tool result' : msg.type}
                      </div>
                      <div style={{
                        fontSize: '0.8rem',
                        color: '#ccc',
                        whiteSpace: 'pre-wrap',
                        wordBreak: 'break-word'
                      }}>
                        {msg.content || (() => {
                          // Extract info from contentBlocks when content is empty
                          const blocks = msg.contentBlocks || [];
                          const parts: string[] = [];
                          for (const b of blocks) {
                            if (b.type === 'text' && b.text) parts.push(b.text);
                            else if (b.type === 'tool_use' && b.name) parts.push(`${b.name}(${b.input?.file_path || b.input?.pattern || b.input?.command?.slice(0, 60) || b.input?.description || '...'})`);
                            else if (b.type === 'tool_result' && b.content) parts.push(typeof b.content === 'string' ? (b.content.length > 200 ? b.content.slice(0, 200) + '...' : b.content) : '(result)');
                          }
                          return parts.join('\n') || null;
                        })()}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </SlideInPane>
  );
}
