import React, { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import type { Message, ContentBlock, PendingQuestion } from './types';
import { formatTime, getImageUrl, getMessageText, formatTokenCount } from '../../utils/messageUtils';
import { CompactionCard } from '../CompactionCard';
import { ImageBlock } from '../ImageBlock';
import { ContentBlockRenderer } from './ContentBlockRenderer';
import { CopyButton } from '../CopyButton';
import { FileAttachmentBlock } from './FileAttachmentBlock';

interface MessageRowProps {
  message: Message;
  globalToolResultMap: Map<string, ContentBlock>;
  globalPendingQuestionMap: Map<string, PendingQuestion>;
  onCompactionClick: (content: string) => void;
  onViewToolDetails: (toolCall: ContentBlock, result?: ContentBlock, timestamp?: string) => void;
  onQuestionAnswer?: (toolUseId: string, questions: any[], answers: Record<string, string>) => void;
  onQuestionSkip?: (toolUseId: string) => void;
  onAddPermission?: (toolName: string, command?: string) => void;
  canDelete?: boolean;
  onDeleteFromMessage?: (messageUUID: string) => void;
  showTokenStats?: boolean;
}

// The global maps are rebuilt on every message append, so their identity
// changes constantly. A row only depends on the entries for its OWN tool_use
// blocks — compare those instead of the map references.
function ownToolStateEqual(prev: MessageRowProps, next: MessageRowProps): boolean {
  if (
    prev.globalToolResultMap === next.globalToolResultMap &&
    prev.globalPendingQuestionMap === next.globalPendingQuestionMap
  ) {
    return true;
  }
  for (const block of next.message.contentBlocks || []) {
    if (block.type !== 'tool_use' || !block.id) continue;
    if (prev.globalToolResultMap.get(block.id) !== next.globalToolResultMap.get(block.id)) return false;
    if (prev.globalPendingQuestionMap.get(block.id) !== next.globalPendingQuestionMap.get(block.id)) return false;
  }
  return true;
}

function messageRowPropsEqual(prev: MessageRowProps, next: MessageRowProps): boolean {
  return (
    prev.message === next.message &&
    prev.showTokenStats === next.showTokenStats &&
    prev.canDelete === next.canDelete &&
    prev.onCompactionClick === next.onCompactionClick &&
    prev.onViewToolDetails === next.onViewToolDetails &&
    prev.onQuestionAnswer === next.onQuestionAnswer &&
    prev.onQuestionSkip === next.onQuestionSkip &&
    prev.onAddPermission === next.onAddPermission &&
    prev.onDeleteFromMessage === next.onDeleteFromMessage &&
    ownToolStateEqual(prev, next)
  );
}

// Styled file reference component
function FileReference({ path }: { path: string }) {
  // Extract just the filename for compact display
  const fileName = path.split('/').pop() || path;

  return (
    <span
      title={path}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '0.25rem',
        padding: '0.125rem 0.375rem',
        background: 'rgba(217, 119, 87, 0.15)',
        borderRadius: '4px',
        fontSize: '0.85em',
        fontFamily: 'ui-monospace, monospace',
      }}
    >
      <span style={{ color: '#666' }}>[</span>
      <span style={{ color: '#d97757', fontWeight: 500 }}>file:</span>
      <span style={{ color: '#ccc' }}>{fileName}</span>
      <span style={{ color: '#666' }}>]</span>
    </span>
  );
}

// Token usage stats displayed after assistant messages
function TokenStats({ usage }: { usage: import('./types').TokenUsage }) {
  const out = usage.output_tokens || 0;
  const cacheRead = usage.cache_read_input_tokens || 0;
  const cacheWrite = usage.cache_creation_input_tokens || 0;
  const input = usage.input_tokens || 0;
  const cc = usage.cache_creation;
  const h1 = cc?.ephemeral_1h_input_tokens || 0;
  const m5 = cc?.ephemeral_5m_input_tokens || 0;

  const parts: string[] = [];
  parts.push(`out ${formatTokenCount(out)}`);

  if (cacheRead > 0) {
    parts.push(`cache-read ${formatTokenCount(cacheRead)}`);
  }
  if (cacheWrite > 0) {
    // Show TTL breakdown if available
    const ttlParts: string[] = [];
    if (h1 > 0) ttlParts.push(`${formatTokenCount(h1)} 1h`);
    if (m5 > 0) ttlParts.push(`${formatTokenCount(m5)} 5m`);
    const ttlSuffix = ttlParts.length > 0 ? ` (${ttlParts.join(', ')})` : '';
    parts.push(`cache-write ${formatTokenCount(cacheWrite)}${ttlSuffix}`);
  }
  if (input > 0) {
    parts.push(`uncached ${formatTokenCount(input)}`);
  }

  return (
    <div style={{
      fontSize: '0.65rem',
      color: '#444',
      marginTop: '4px',
      fontFamily: 'ui-monospace, monospace',
      letterSpacing: '0.02em',
    }}>
      {parts.join('  ·  ')}
    </div>
  );
}

// Extract extension from file path
function getExtensionFromPath(filePath: string): string {
  const fileName = filePath.split('/').pop() || '';
  const dotIndex = fileName.lastIndexOf('.');
  return dotIndex > 0 ? fileName.slice(dotIndex + 1) : '';
}

// Parse text content for embedded references:
// - [Image: source: /path/to/file] - embedded images
// - [file:/path/to/file] - file references from @ syntax
// - <claudefu-file path="..." ext="...">content</claudefu-file> - file attachment blocks
function parseTextWithEmbeds(text: string): React.ReactNode[] {
  // Combined pattern for all embeds
  // Group 1: Image path from [Image: source: path]
  // Group 2: File path from [file:path]
  // Group 3: File path from <claudefu-file path="...">
  // Group 4: Extension from ext="..."
  // Group 5: Content between tags
  const pattern = /\[Image: source: ([^\]]+)\]|\[file:([^\]]+)\]|<claudefu-file path="([^"]+)" ext="([^"]*)">\n([\s\S]*?)\n<\/claudefu-file>/g;
  const parts: React.ReactNode[] = [];
  let lastIndex = 0;
  let match;

  while ((match = pattern.exec(text)) !== null) {
    // Add text before the match (trim leading/trailing newlines for cleaner display)
    if (match.index > lastIndex) {
      const beforeText = text.slice(lastIndex, match.index);
      // Only add if not just whitespace
      if (beforeText.trim()) {
        parts.push(
          <span key={`text-${lastIndex}`}>{beforeText}</span>
        );
      }
    }

    if (match[1]) {
      // Image match - [Image: source: path]
      const imagePath = match[1].trim();
      parts.push(
        <div key={`img-${match.index}`} style={{ margin: '0.5rem 0' }}>
          <ImageBlock src={imagePath} />
        </div>
      );
    } else if (match[2]) {
      // File reference match - [file:path]
      const filePath = match[2].trim();
      parts.push(
        <FileReference key={`file-${match.index}`} path={filePath} />
      );
    } else if (match[3]) {
      // File attachment block - <claudefu-file path="..." ext="...">content</claudefu-file>
      const filePath = match[3].trim();
      const ext = match[4] || getExtensionFromPath(filePath);
      const content = match[5] || '';
      parts.push(
        <FileAttachmentBlock
          key={`attachment-${match.index}`}
          filePath={filePath}
          content={content}
          extension={ext}
        />
      );
    }

    lastIndex = match.index + match[0].length;
  }

  // Add remaining text
  if (lastIndex < text.length) {
    const remainingText = text.slice(lastIndex);
    if (remainingText.trim()) {
      parts.push(
        <span key={`text-${lastIndex}`}>{remainingText}</span>
      );
    }
  }

  return parts.length > 0 ? parts : [<span key="text">{text}</span>];
}

// Memoized: ReactMarkdown re-parses its source on every render, so an
// un-memoized row makes every ChatView render cost O(whole transcript).
export const MessageRow = React.memo(function MessageRow({
  message,
  globalToolResultMap,
  globalPendingQuestionMap,
  onCompactionClick,
  onViewToolDetails,
  onQuestionAnswer,
  onQuestionSkip,
  onAddPermission,
  canDelete,
  onDeleteFromMessage,
  showTokenStats
}: MessageRowProps) {
  // Expand/collapse state for long user messages
  const [isExpanded, setIsExpanded] = useState(false);
  // Hover state for showing copy buttons
  const [isHovered, setIsHovered] = useState(false);

  // Check if this is a cancellation marker message
  const isCancellationMarker = message.type === 'user' && message.content.startsWith('[CANCELLED]');

  // Compaction Message
  if (message.isCompaction) {
    return (
      <CompactionCard
        preview={message.compactionPreview || "Click to view context summary"}
        timestamp={message.timestamp}
        onClick={() => onCompactionClick(message.content)}
      />
    );
  }

  // Cancellation Marker - subtle distinct style
  if (isCancellationMarker) {
    return (
      <div style={{
        marginBottom: '1.5rem',
        display: 'flex',
        justifyContent: 'center'
      }}>
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: '0.5rem',
          padding: '0.4rem 0.75rem',
          background: '#1a1a1a',
          borderRadius: '4px',
          border: '1px solid #333',
          color: '#666',
          fontSize: '0.75rem'
        }}>
          {/* Small stop icon */}
          <svg width="10" height="10" viewBox="0 0 24 24" fill="#ef4444">
            <rect x="4" y="4" width="16" height="16" rx="2" />
          </svg>
          <span>Response interrupted</span>
          <span style={{ color: '#444' }}>•</span>
          <span style={{ color: '#444' }}>{formatTime(message.timestamp)}</span>
        </div>
      </div>
    );
  }

  // Slash Command Output (/context, /compact)
  if (message.isSlashCommand) {
    return (
      <div style={{ marginBottom: '1.5rem' }}>
        <div style={{
          fontSize: '0.75rem',
          fontWeight: 600,
          marginBottom: '0.5rem',
          textTransform: 'uppercase',
          letterSpacing: '0.05em',
          display: 'flex',
          alignItems: 'center',
          gap: '0.5rem'
        }}>
          <span style={{ color: '#d97757' }}>{message.slashCommand}</span>
          <span style={{
            fontWeight: 400,
            color: '#444',
            textTransform: 'none',
            letterSpacing: 'normal'
          }}>
            {formatTime(message.timestamp)}
          </span>
        </div>
        <div className="slash-command-output" style={{
          padding: '0.75rem 1rem',
          background: '#111',
          borderRadius: '8px',
          borderLeft: '3px solid #d97757',
          fontSize: '0.8rem',
          lineHeight: '1.5',
          color: '#bbb',
          overflowX: 'auto'
        }}>
          <ReactMarkdown remarkPlugins={[remarkGfm]}>{message.content}</ReactMarkdown>
        </div>
      </div>
    );
  }

  return (
    <div style={{ marginBottom: '1.5rem' }}>
      {/* Role Label - only show for user messages */}
      {message.type === 'user' && (
        <div style={{
          fontSize: '0.75rem',
          fontWeight: 600,
          color: message.isFailed ? '#f87171' : '#d97757',
          marginBottom: '0.5rem',
          textTransform: 'uppercase',
          letterSpacing: '0.05em',
          display: 'flex',
          alignItems: 'center',
          gap: '0.5rem'
        }}>
          You
          <span style={{
            fontWeight: 400,
            color: '#444',
            textTransform: 'none',
            letterSpacing: 'normal'
          }}>
            {formatTime(message.timestamp)}
          </span>
          {/* Pending spinner */}
          {message.isPending && (
            <span style={{
              display: 'inline-block',
              width: '12px',
              height: '12px',
              border: '2px solid #333',
              borderTopColor: '#d97757',
              borderRadius: '50%',
              animation: 'spin 1s linear infinite'
            }} />
          )}
          {/* Failed indicator */}
          {message.isFailed && (
            <span style={{ color: '#f87171', fontWeight: 400, textTransform: 'none' }}>
              (failed to send)
            </span>
          )}
        </div>
      )}

      {/* Message Content */}
      {message.type === 'user' ? (
        // User message - text with slight background, may include images
        (() => {
          // Check if message has file attachments (already collapsible, don't truncate)
          const hasFileAttachment = message.content.includes('<claudefu-file ');

          const lines = message.content.split('\n');
          const lineCount = lines.length;
          // Don't truncate messages with file attachments - they have their own collapse
          const isLongMessage = !hasFileAttachment && lineCount > 6;
          const displayContent = isLongMessage && !isExpanded
            ? lines.slice(0, 6).join('\n') + '...'
            : message.content;

          return (
            <div
              onMouseEnter={() => setIsHovered(true)}
              onMouseLeave={() => setIsHovered(false)}
            >
              <div style={{
                color: message.isFailed ? '#888' : '#ccc',
                fontSize: '0.9rem',
                lineHeight: '1.6',
                padding: '0.75rem 1rem',
                background: '#1a1a1a',
                borderRadius: '8px',
                borderLeft: `3px solid ${message.isFailed ? '#f87171' : message.isPending ? '#666' : '#d97757'}`,
                opacity: message.isPending ? 0.8 : 1,
                whiteSpace: 'pre-wrap'  // Preserve newlines
              }}>
                {/* Show images from content blocks */}
                {message.contentBlocks?.filter(b => b.type === 'image' && b.source).map((block, idx) => {
                  const imageUrl = getImageUrl(block.source);
                  return imageUrl ? (
                    <div key={`img-${idx}`} style={{ marginBottom: '0.75rem' }}>
                      <ImageBlock src={imageUrl} />
                    </div>
                  ) : null;
                })}
                {/* Parse text for embedded references (images and files) */}
                {parseTextWithEmbeds(displayContent)}
              </div>
              {/* Expand/collapse for long messages (not used for file attachments) */}
              {isLongMessage && (
                <button
                  onClick={() => setIsExpanded(!isExpanded)}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: '#d97757',
                    cursor: 'pointer',
                    fontSize: '0.8rem',
                    padding: '0.25rem 0',
                    marginTop: '0.25rem'
                  }}
                  onMouseEnter={(e) => { e.currentTarget.style.textDecoration = 'underline'; }}
                  onMouseLeave={(e) => { e.currentTarget.style.textDecoration = 'none'; }}
                >
                  {isExpanded ? 'Show less' : `Show more (${lineCount} lines)`}
                </button>
              )}
              {/* Copy + Delete buttons for user message (show on hover) */}
              <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: '4px', marginTop: '4px', opacity: isHovered ? 1 : 0, transition: 'opacity 0.15s ease' }}>
                <CopyButton text={message.content} id={message.uuid} alwaysVisible />
                {canDelete && onDeleteFromMessage && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteFromMessage(message.uuid);
                    }}
                    title="Delete this turn and all responses below"
                    style={{
                      background: 'none',
                      border: 'none',
                      color: '#d97757',
                      cursor: 'pointer',
                      padding: '2px',
                      display: 'flex',
                      alignItems: 'center',
                      transition: 'color 0.15s',
                    }}
                    onMouseEnter={(e) => { e.currentTarget.style.color = '#f87171'; }}
                    onMouseLeave={(e) => { e.currentTarget.style.color = '#d97757'; }}
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="3 6 5 6 21 6" />
                      <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                    </svg>
                  </button>
                )}
              </div>
            </div>
          );
        })()
      ) : (
        // Claude message - render content blocks (indented)
        (() => {
          const messageText = getMessageText(message);
          const hasTextContent = messageText.trim().length > 0;

          return (
            <div
              onMouseEnter={() => setIsHovered(true)}
              onMouseLeave={() => setIsHovered(false)}
              style={{ marginLeft: '30px' }}
            >
              <div style={{
                color: '#ccc',
                fontSize: '0.9rem',
                lineHeight: '1.7'
              }}>
                <ContentBlockRenderer
                  blocks={message.contentBlocks || []}
                  fallbackContent={message.content}
                  globalToolResultMap={globalToolResultMap}
                  globalPendingQuestionMap={globalPendingQuestionMap}
                  onViewToolDetails={(tc, res) => onViewToolDetails(tc, res, message.timestamp)}
                  onQuestionAnswer={onQuestionAnswer}
                  onQuestionSkip={onQuestionSkip}
                  onAddPermission={onAddPermission}
                />
              </div>
              {/* Copy button for individual assistant message (show on hover, only if has text) */}
              {hasTextContent && (
                <div style={{ display: 'flex', justifyContent: 'flex-start', marginTop: '4px', opacity: isHovered ? 1 : 0, transition: 'opacity 0.15s ease' }}>
                  <CopyButton text={messageText} id={message.uuid} alwaysVisible />
                </div>
              )}
              {/* Token usage stats — only shown on last assistant message in a turn */}
              {showTokenStats && message.usage && (
                <TokenStats usage={message.usage} />
              )}
            </div>
          );
        })()
      )}
    </div>
  );
}, messageRowPropsEqual);
