import { config } from '@/lib/config';
import type { DocumentChunk } from '@/types';
import { v4 as uuidv4 } from 'uuid';
import { estimateTokenCount } from './openai';

export interface ChunkingOptions {
  maxChunkSize?: number;
  chunkOverlap?: number;
  minChunkSize?: number;
}

export function chunkText(
  text: string,
  options: ChunkingOptions = {}
): DocumentChunk[] {
  const maxSize = options.maxChunkSize || config.chunking.maxChunkSize;
  const overlap = options.chunkOverlap || config.chunking.chunkOverlap;
  const minSize = options.minChunkSize || config.chunking.minChunkSize;

  const cleanedText = text
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  if (cleanedText.length <= maxSize) {
    return [{
      id: uuidv4(),
      content: cleanedText,
      startIndex: 0,
      endIndex: cleanedText.length,
      tokenCount: estimateTokenCount(cleanedText),
    }];
  }

  const chunks: DocumentChunk[] = [];
  const paragraphs = cleanedText.split(/\n\n+/);
  
  let currentChunk = '';
  let currentStart = 0;
  let textPosition = 0;

  for (const paragraph of paragraphs) {
    const paragraphWithSpace = paragraph + '\n\n';
    
    if (currentChunk.length + paragraphWithSpace.length <= maxSize) {
      currentChunk += paragraphWithSpace;
    } else {
      if (currentChunk.length >= minSize) {
        chunks.push({
          id: uuidv4(),
          content: currentChunk.trim(),
          startIndex: currentStart,
          endIndex: textPosition,
          tokenCount: estimateTokenCount(currentChunk),
        });
        
        const overlapText = currentChunk.slice(-overlap);
        currentStart = textPosition - overlap;
        currentChunk = overlapText + paragraphWithSpace;
      } else {
        currentChunk += paragraphWithSpace;
      }
    }
    
    textPosition += paragraphWithSpace.length;
  }

  if (currentChunk.trim().length >= minSize) {
    chunks.push({
      id: uuidv4(),
      content: currentChunk.trim(),
      startIndex: currentStart,
      endIndex: cleanedText.length,
      tokenCount: estimateTokenCount(currentChunk),
    });
  } else if (chunks.length > 0) {
    const lastChunk = chunks[chunks.length - 1];
    lastChunk.content += '\n\n' + currentChunk.trim();
    lastChunk.endIndex = cleanedText.length;
    lastChunk.tokenCount = estimateTokenCount(lastChunk.content);
  }

  return chunks;
}

export function chunkBySentences(
  text: string,
  options: ChunkingOptions = {}
): DocumentChunk[] {
  const maxSize = options.maxChunkSize || config.chunking.maxChunkSize;
  const overlap = options.chunkOverlap || config.chunking.chunkOverlap;
  const minSize = options.minChunkSize || config.chunking.minChunkSize;

  const sentences = text.match(/[^.!?]+[.!?]+/g) || [text];
  const chunks: DocumentChunk[] = [];
  
  let currentChunk = '';
  let currentStart = 0;
  let textPosition = 0;
  const overlapSentences: string[] = [];

  for (const sentence of sentences) {
    const trimmedSentence = sentence.trim() + ' ';
    
    if (currentChunk.length + trimmedSentence.length <= maxSize) {
      currentChunk += trimmedSentence;
      overlapSentences.push(trimmedSentence);
      if (overlapSentences.length > 3) {
        overlapSentences.shift();
      }
    } else {
      if (currentChunk.length >= minSize) {
        chunks.push({
          id: uuidv4(),
          content: currentChunk.trim(),
          startIndex: currentStart,
          endIndex: textPosition,
          tokenCount: estimateTokenCount(currentChunk),
        });
        
        const overlapText = overlapSentences.join('');
        currentStart = textPosition - overlapText.length;
        currentChunk = overlapText + trimmedSentence;
      } else {
        currentChunk += trimmedSentence;
      }
    }
    
    textPosition += trimmedSentence.length;
  }

  if (currentChunk.trim().length >= minSize || chunks.length === 0) {
    chunks.push({
      id: uuidv4(),
      content: currentChunk.trim(),
      startIndex: currentStart,
      endIndex: text.length,
      tokenCount: estimateTokenCount(currentChunk),
    });
  }

  return chunks;
}

export function chunkCode(
  code: string,
  options: ChunkingOptions = {}
): DocumentChunk[] {
  const maxSize = options.maxChunkSize || config.chunking.maxChunkSize;
  
  const functionPattern = /(?:^|\n)((?:export\s+)?(?:async\s+)?(?:function|class|const|let|var)\s+\w+[\s\S]*?(?:\n(?=(?:export\s+)?(?:async\s+)?(?:function|class|const|let|var)\s+\w+)|\n$))/g;
  
  const matches = code.match(functionPattern) || [code];
  const chunks: DocumentChunk[] = [];
  let textPosition = 0;

  for (const match of matches) {
    if (match.length <= maxSize) {
      chunks.push({
        id: uuidv4(),
        content: match.trim(),
        startIndex: textPosition,
        endIndex: textPosition + match.length,
        tokenCount: estimateTokenCount(match),
      });
    } else {
      const subChunks = chunkBySentences(match, options);
      for (const subChunk of subChunks) {
        chunks.push({
          ...subChunk,
          startIndex: textPosition + subChunk.startIndex,
          endIndex: textPosition + subChunk.endIndex,
        });
      }
    }
    
    textPosition += match.length;
  }

  return chunks;
}

export function detectContentType(text: string): 'code' | 'prose' | 'mixed' {
  const codeIndicators = [
    /function\s+\w+\s*\(/,
    /class\s+\w+/,
    /import\s+.*from/,
    /const\s+\w+\s*=/,
    /=>\s*\{/,
    /\{\s*\n\s*return/,
  ];

  const codeScore = codeIndicators.reduce((score, pattern) => {
    return score + (pattern.test(text) ? 1 : 0);
  }, 0);

  if (codeScore >= 3) return 'code';
  if (codeScore >= 1) return 'mixed';
  return 'prose';
}

export function smartChunk(
  text: string,
  options: ChunkingOptions = {}
): DocumentChunk[] {
  const contentType = detectContentType(text);
  
  switch (contentType) {
    case 'code':
      return chunkCode(text, options);
    case 'prose':
      return chunkText(text, options);
    case 'mixed':
      return chunkText(text, options);
    default:
      return chunkText(text, options);
  }
}
