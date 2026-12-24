// Shared types for ChatView components

// ImageSource for image blocks
export interface ImageSource {
  type: string;       // "base64", "file", "url"
  media_type?: string; // "image/png", "image/jpeg", etc.
  data: string;       // Base64 data, file path, or URL
}

// Attachment for images or files sent with messages (frontend-specific with preview data)
export interface Attachment {
  id: string;           // Unique ID for React keys
  type: 'image' | 'file';  // Discriminator for attachment type
  mediaType: string;    // "image/png", "text/typescript", etc.
  data: string;         // Base64 data for images, raw content for files
  previewUrl: string;   // Data URL for preview display (images only)
  fileName?: string;    // Original filename
  size: number;         // File size in bytes (or content length for files)
  // File-specific fields
  filePath?: string;    // Absolute path for file attachments
  extension?: string;   // File extension (e.g., "tsx", "go")
}

// Constants for attachment validation
export const ATTACHMENT_LIMITS = {
  MAX_IMAGES: 100,
  MAX_TOTAL_SIZE: 32 * 1024 * 1024, // 32MB
  SUPPORTED_TYPES: ['image/png', 'image/jpeg', 'image/gif', 'image/webp'] as const,
};

// Content block type matches the Go types.ContentBlock
export interface ContentBlock {
  type: string;
  // Text block
  text?: string;
  // Tool use block
  id?: string;        // Tool use ID
  name?: string;      // Tool name
  input?: any;        // Tool input parameters
  // Tool result block
  tool_use_id?: string; // References tool_use block ID
  content?: any;      // Result content (string or structured)
  is_error?: boolean;
  images?: ImageSource[]; // Images carried inside a tool result (e.g. Read on a .png)
  // Image block
  source?: ImageSource;
  // Thinking block
  thinking?: string;
  signature?: string;
}

// PendingQuestion from Go backend - indicates an AskUserQuestion that failed in --print mode
export interface PendingQuestion {
  toolUseId: string;
  questions: any[];
}

// Cache creation breakdown by TTL (mirrors Go types.CacheCreation)
export interface CacheCreation {
  ephemeral_5m_input_tokens?: number;
  ephemeral_1h_input_tokens?: number;
}

// Token usage from Claude's response (mirrors Go types.TokenUsage)
export interface TokenUsage {
  input_tokens: number;
  output_tokens: number;
  cache_creation_input_tokens?: number;
  cache_read_input_tokens?: number;
  cache_creation?: CacheCreation;
}

// Message type with UI-specific fields
export interface Message {
  uuid: string;
  type: string;
  content: string;
  contentBlocks?: ContentBlock[];
  timestamp: string;
  isCompaction?: boolean;
  compactionPreview?: string;
  isPending?: boolean;  // True for optimistic messages sent from ClaudeFu
  isFailed?: boolean;   // True if send failed
  pendingQuestion?: PendingQuestion;  // Non-null if this message contains a failed AskUserQuestion
  isSynthetic?: boolean;  // True if model="<synthetic>" (e.g., "No response requested.")
  stopReason?: string;  // "stop_sequence" (JSONL) or "end_turn" (streaming) when complete, null/undefined when tools pending
  usage?: TokenUsage;  // Token usage for assistant messages (v0.3.21 - from JSONL event.message.usage)
  slug?: string;  // Session slug (e.g., "polymorphic-roaming-hummingbird") - plan file at ~/.claude/plans/{slug}.md
  isSlashCommand?: boolean;  // True for local slash command output (/context, /compact, /memory)
  slashCommand?: string;  // The command that produced this output (e.g., "/context")
}

// Draft state for prompt persistence across agent switches
export interface DraftState {
  text: string;
  attachments: Attachment[];
}

// Props for ChatView component
export interface ChatViewProps {
  agentId: string;
  agentName?: string;
  folder: string;
  sessionId: string;
  onSessionCreated?: (newSessionId: string, initialMessage: string) => void;
  initialMessage?: string;
  isExternallyCreatingSession?: boolean;  // True when SessionsDialog is creating a new session
  draftsRef?: React.MutableRefObject<Map<string, DraftState>>;  // Persists across ChatView remounts
}
