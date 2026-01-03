import OpenAI from 'openai';
import { config } from '@/lib/config';

let aiClient: OpenAI | null = null;

export function getAIClient(): OpenAI {
  if (!aiClient) {
    aiClient = new OpenAI({
      apiKey: config.ai.apiKey,
      baseURL: config.ai.baseUrl,
    });
  }
  return aiClient;
}

export async function generateEmbedding(text: string): Promise<number[]> {
  const client = getAIClient();
  
  const response = await client.embeddings.create({
    model: config.ai.embeddingModel,
    input: text,
  });

  return response.data[0].embedding;
}

export async function generateEmbeddings(texts: string[]): Promise<number[][]> {
  const client = getAIClient();
  
  const response = await client.embeddings.create({
    model: config.ai.embeddingModel,
    input: texts,
  });

  return response.data.map((d) => d.embedding);
}

export async function chatCompletion(
  messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>,
  options?: {
    temperature?: number;
    maxTokens?: number;
    stream?: boolean;
  }
): Promise<string> {
  const client = getAIClient();
  
  const response = await client.chat.completions.create({
    model: config.ai.model,
    messages,
    temperature: options?.temperature ?? 0.7,
    max_tokens: options?.maxTokens ?? 2000,
  });

  return response.choices[0]?.message?.content || '';
}

export async function* streamChatCompletion(
  messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>,
  options?: {
    temperature?: number;
    maxTokens?: number;
  }
): AsyncGenerator<string> {
  const client = getAIClient();
  
  const stream = await client.chat.completions.create({
    model: config.ai.model,
    messages,
    temperature: options?.temperature ?? 0.7,
    max_tokens: options?.maxTokens ?? 2000,
    stream: true,
  });

  for await (const chunk of stream) {
    const content = chunk.choices[0]?.delta?.content;
    if (content) {
      yield content;
    }
  }
}

export function estimateTokenCount(text: string): number {
  return Math.ceil(text.length / 4);
}
