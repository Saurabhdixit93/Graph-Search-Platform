import type { SourceType } from '@/types';

export async function fetchSlackThread(
  channelId: string,
  threadTs: string,
  botToken: string
): Promise<{
  channel: { name: string };
  messages: Array<{ user: string; text: string; ts: string }>;
  thread_ts: string;
}> {
  const response = await fetch(
    `https://slack.com/api/conversations.replies?channel=${channelId}&ts=${threadTs}`,
    {
      headers: {
        Authorization: `Bearer ${botToken}`,
        'Content-Type': 'application/json',
      },
    }
  );

  const data = await response.json();
  if (!data.ok) {
    throw new Error(data.error || 'Failed to fetch Slack thread');
  }

  const channelResponse = await fetch(
    `https://slack.com/api/conversations.info?channel=${channelId}`,
    {
      headers: {
        Authorization: `Bearer ${botToken}`,
        'Content-Type': 'application/json',
      },
    }
  );

  const channelData = await channelResponse.json();

  return {
    channel: { name: channelData.channel?.name || channelId },
    messages: data.messages,
    thread_ts: threadTs,
  };
}

export async function fetchSlackChannel(
  channelId: string,
  botToken: string,
  limit: number = 100
): Promise<{
  channel: { name: string };
  messages: Array<{ user: string; text: string; ts: string }>;
}> {
  const response = await fetch(
    `https://slack.com/api/conversations.history?channel=${channelId}&limit=${limit}`,
    {
      headers: {
        Authorization: `Bearer ${botToken}`,
        'Content-Type': 'application/json',
      },
    }
  );

  const data = await response.json();
  if (!data.ok) {
    throw new Error(data.error || 'Failed to fetch Slack channel');
  }

  const channelResponse = await fetch(
    `https://slack.com/api/conversations.info?channel=${channelId}`,
    {
      headers: {
        Authorization: `Bearer ${botToken}`,
        'Content-Type': 'application/json',
      },
    }
  );

  const channelData = await channelResponse.json();

  return {
    channel: { name: channelData.channel?.name || channelId },
    messages: data.messages.reverse(),
  };
}

export async function fetchGitHubPR(
  owner: string,
  repo: string,
  prNumber: number,
  token: string
): Promise<{
  title: string;
  body: string;
  user: { login: string };
  comments: Array<{ user: { login: string }; body: string }>;
  reviews: Array<{ user: { login: string }; body: string; state: string }>;
  created_at: string;
  merged_at: string | null;
}> {
  const headers = {
    Authorization: `Bearer ${token}`,
    Accept: 'application/vnd.github.v3+json',
  };

  const [prResponse, commentsResponse, reviewsResponse] = await Promise.all([
    fetch(`https://api.github.com/repos/${owner}/${repo}/pulls/${prNumber}`, { headers }),
    fetch(`https://api.github.com/repos/${owner}/${repo}/issues/${prNumber}/comments`, { headers }),
    fetch(`https://api.github.com/repos/${owner}/${repo}/pulls/${prNumber}/reviews`, { headers }),
  ]);

  const pr = await prResponse.json();
  const comments = await commentsResponse.json();
  const reviews = await reviewsResponse.json();

  return {
    title: pr.title,
    body: pr.body || '',
    user: { login: pr.user?.login || 'unknown' },
    comments: comments.map((c: { user: { login: string }; body: string }) => ({
      user: { login: c.user?.login || 'unknown' },
      body: c.body,
    })),
    reviews: reviews.map((r: { user: { login: string }; body: string; state: string }) => ({
      user: { login: r.user?.login || 'unknown' },
      body: r.body || '',
      state: r.state,
    })),
    created_at: pr.created_at,
    merged_at: pr.merged_at,
  };
}

export function parseSlackUrl(url: string): { channelId: string; threadTs?: string } | null {
  const archiveMatch = url.match(/\/archives\/([A-Z0-9]+)(?:\/p(\d+))?/);
  if (archiveMatch) {
    const channelId = archiveMatch[1];
    const threadTs = archiveMatch[2] 
      ? archiveMatch[2].slice(0, 10) + '.' + archiveMatch[2].slice(10)
      : undefined;
    return { channelId, threadTs };
  }
  return null;
}

export function parseGitHubPRUrl(url: string): { owner: string; repo: string; prNumber: number } | null {
  const match = url.match(/github\.com\/([^/]+)\/([^/]+)\/pull\/(\d+)/);
  if (match) {
    return {
      owner: match[1],
      repo: match[2],
      prNumber: parseInt(match[3], 10),
    };
  }
  return null;
}
