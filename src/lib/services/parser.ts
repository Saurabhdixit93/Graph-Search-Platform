import type { SourceType, DocumentMetadata } from '@/types';

export interface ParsedDocument {
  title: string;
  content: string;
  metadata: DocumentMetadata;
}

export async function parseDocument(
  data: Buffer | string,
  sourceType: SourceType,
  filename?: string
): Promise<ParsedDocument> {
  switch (sourceType) {
    case 'pdf':
      return parsePDF(data as Buffer, filename);
    case 'markdown':
    case 'txt':
      return parseText(data.toString(), filename);
    case 'slack_thread':
    case 'slack_channel':
      return parseSlackData(JSON.parse(data.toString()));
    case 'github_pr':
      return parseGitHubPR(JSON.parse(data.toString()));
    default:
      return parseText(data.toString(), filename);
  }
}

async function parsePDF(buffer: Buffer, filename?: string): Promise<ParsedDocument> {
  try {
    const { extractText } = await import('unpdf');
    const uint8Array = new Uint8Array(buffer);
    const { text, totalPages } = await extractText(uint8Array);
    
    const content = Array.isArray(text) ? text.join('\n') : String(text);
    
    return {
      title: filename?.replace('.pdf', '') || 'Untitled PDF',
      content: content.trim(),
      metadata: {
        pageCount: totalPages,
        wordCount: content.split(/\s+/).length,
      },
    };
  } catch (error) {
    console.error('PDF parsing failed:', error);
    return {
      title: filename || 'Untitled PDF',
      content: '',
      metadata: {},
    };
  }
}

function parseText(text: string, filename?: string): ParsedDocument {
  const lines = text.split('\n');
  let title = filename?.replace(/\.(md|txt)$/, '') || 'Untitled';
  
  if (lines[0]?.startsWith('# ')) {
    title = lines[0].replace('# ', '');
  }

  return {
    title,
    content: text,
    metadata: {
      wordCount: text.split(/\s+/).length,
    },
  };
}

interface SlackMessage {
  user?: string;
  text: string;
  ts: string;
  thread_ts?: string;
  reactions?: Array<{ name: string; count: number }>;
}

interface SlackData {
  channel?: { name: string };
  messages: SlackMessage[];
  thread_ts?: string;
}

function parseSlackData(data: SlackData): ParsedDocument {
  const messages = data.messages || [];
  const channel = data.channel?.name || 'Unknown Channel';
  
  let content = '';
  const participants = new Set<string>();
  
  for (const msg of messages) {
    if (msg.user) {
      participants.add(msg.user);
    }
    content += `[${msg.user || 'unknown'}]: ${msg.text}\n`;
  }

  return {
    title: `Slack: ${channel} - ${data.thread_ts || 'channel'}`,
    content,
    metadata: {
      channel,
      thread: data.thread_ts,
      participants: Array.from(participants),
    },
  };
}

interface GitHubPRData {
  title: string;
  body?: string;
  user?: { login: string };
  comments?: Array<{ user?: { login: string }; body: string }>;
  reviews?: Array<{ user?: { login: string }; body?: string; state: string }>;
  created_at?: string;
  merged_at?: string;
}

function parseGitHubPR(data: GitHubPRData): ParsedDocument {
  const participants = new Set<string>();
  
  if (data.user?.login) {
    participants.add(data.user.login);
  }
  
  let content = `# ${data.title}\n\n`;
  content += `Author: ${data.user?.login || 'unknown'}\n\n`;
  content += `## Description\n${data.body || 'No description'}\n\n`;
  
  if (data.comments && data.comments.length > 0) {
    content += '## Comments\n';
    for (const comment of data.comments) {
      if (comment.user?.login) {
        participants.add(comment.user.login);
      }
      content += `[${comment.user?.login || 'unknown'}]: ${comment.body}\n\n`;
    }
  }
  
  if (data.reviews && data.reviews.length > 0) {
    content += '## Reviews\n';
    for (const review of data.reviews) {
      if (review.user?.login) {
        participants.add(review.user.login);
      }
      content += `[${review.user?.login || 'unknown'}] (${review.state}): ${review.body || 'No comment'}\n\n`;
    }
  }

  return {
    title: `PR: ${data.title}`,
    content,
    metadata: {
      author: data.user?.login,
      createdDate: data.created_at ? new Date(data.created_at) : undefined,
      participants: Array.from(participants),
    },
  };
}

export function normalizeText(text: string): string {
  return text
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/\t/g, '  ')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[^\S\n]+/g, ' ')
    .trim();
}

export function extractTitle(text: string, maxLength: number = 100): string {
  const lines = text.split('\n');
  
  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed && trimmed.length > 3) {
      if (trimmed.startsWith('#')) {
        return trimmed.replace(/^#+\s*/, '').substring(0, maxLength);
      }
      return trimmed.substring(0, maxLength);
    }
  }
  
  return 'Untitled Document';
}
