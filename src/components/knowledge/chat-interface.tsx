'use client';

import { useState, useRef, useEffect } from 'react';
import { Send, Loader2, FileText, Users, GitBranch, Clock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import type { Citation, GraphNeighborhood, RankedChunk } from '@/types';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  citations?: Citation[];
  graphContext?: GraphNeighborhood;
}

interface ChatInterfaceProps {
  onGraphSelect?: (entityId: string) => void;
}

export function ChatInterface({ onGraphSelect }: ChatInterfaceProps) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [contextChunks, setContextChunks] = useState<RankedChunk[]>([]);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isLoading) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: input,
    };

    setMessages((prev) => [...prev, userMessage]);
    setInput('');
    setIsLoading(true);

    const assistantMessage: Message = {
      id: (Date.now() + 1).toString(),
      role: 'assistant',
      content: '',
    };
    setMessages((prev) => [...prev, assistantMessage]);

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: input, sessionId }),
      });

      const reader = response.body?.getReader();
      const decoder = new TextDecoder();

      if (!reader) throw new Error('No response body');

      let currentContent = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value);
        const lines = chunk.split('\n');

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            try {
              const data = JSON.parse(line.slice(6));

              if (data.type === 'context') {
                  setContextChunks(data.chunks || []);
                  assistantMessage.graphContext = data.graph;
                } else if (data.type === 'token') {
                  currentContent += data.content;
                  setMessages((prev) =>
                    prev.map((m) =>
                      m.id === assistantMessage.id
                        ? { ...m, content: currentContent }
                        : m
                    )
                  );
                } else if (data.type === 'error') {
                  currentContent = data.error || 'An error occurred';
                  setMessages((prev) =>
                    prev.map((m) =>
                      m.id === assistantMessage.id
                        ? { ...m, content: currentContent }
                        : m
                    )
                  );
                } else if (data.type === 'session') {
                setSessionId(data.sessionId);
              } else if (data.type === 'done') {
                const citations: Citation[] = contextChunks.slice(0, 5).map((chunk) => ({
                  documentId: chunk.documentId,
                  documentTitle: 'Document',
                  chunkId: chunk.chunkId,
                  excerpt: chunk.content.substring(0, 200),
                  relevance: chunk.score,
                }));
                setMessages((prev) =>
                  prev.map((m) =>
                    m.id === assistantMessage.id
                      ? { ...m, citations }
                      : m
                  )
                );
              }
            } catch {
              // Skip invalid JSON
            }
          }
        }
      }
    } catch (error) {
      console.error('Chat error:', error);
      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantMessage.id
            ? { ...m, content: 'Sorry, there was an error processing your request.' }
            : m
        )
      );
    } finally {
      setIsLoading(false);
    }
  };

  const exampleQueries = [
    "Why did we choose Kafka over RabbitMQ in the payments service?",
    "Who took the architecture decision for checkout service redesign?",
    "What decisions were made about database sharding last year?",
    "What are the main risks identified in the recent security audit?",
  ];

  return (
    <div className="flex flex-col h-full">
      <ScrollArea className="flex-1 p-4" ref={scrollRef}>
        {messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full space-y-8 py-12">
            <div className="text-center space-y-4">
              <h2 className="text-3xl font-bold bg-gradient-to-r from-emerald-400 to-cyan-400 bg-clip-text text-transparent">
                Knowledge Graph Search
              </h2>
              <p className="text-muted-foreground max-w-md">
                Ask questions about your organization&apos;s knowledge, decisions, and architecture.
                I&apos;ll search through documents, conversations, and the knowledge graph.
              </p>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-w-2xl w-full">
              {exampleQueries.map((query, index) => (
                <button
                  key={index}
                  onClick={() => setInput(query)}
                  className="p-4 text-left text-sm border border-border/50 rounded-lg hover:bg-accent/50 hover:border-emerald-500/30 transition-all group"
                >
                  <span className="text-muted-foreground group-hover:text-foreground transition-colors">
                    {query}
                  </span>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            {messages.map((message) => (
              <div
                key={message.id}
                className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] ${
                    message.role === 'user'
                      ? 'bg-emerald-600 text-white rounded-2xl rounded-br-md px-4 py-3'
                      : 'space-y-4'
                  }`}
                >
                  {message.role === 'user' ? (
                    <p className="whitespace-pre-wrap">{message.content}</p>
                  ) : (
                    <>
                      <div className="prose prose-invert max-w-none">
                        <p className="whitespace-pre-wrap text-foreground leading-relaxed">
                          {message.content || (
                            <span className="flex items-center gap-2 text-muted-foreground">
                              <Loader2 className="h-4 w-4 animate-spin" />
                              Thinking...
                            </span>
                          )}
                        </p>
                      </div>

                      {message.citations && message.citations.length > 0 && (
                        <Card className="bg-card/50 border-border/50">
                          <CardHeader className="py-3 px-4">
                            <CardTitle className="text-sm font-medium flex items-center gap-2">
                              <FileText className="h-4 w-4 text-emerald-400" />
                              Sources
                            </CardTitle>
                          </CardHeader>
                          <CardContent className="py-2 px-4">
                            <div className="space-y-2">
                              {message.citations.slice(0, 3).map((citation, idx) => (
                                <div
                                  key={idx}
                                  className="text-xs p-2 rounded bg-muted/30 hover:bg-muted/50 cursor-pointer transition-colors"
                                >
                                  <p className="font-medium text-emerald-400">
                                    {citation.documentTitle}
                                  </p>
                                  <p className="text-muted-foreground line-clamp-2 mt-1">
                                    {citation.excerpt}
                                  </p>
                                </div>
                              ))}
                            </div>
                          </CardContent>
                        </Card>
                      )}

                      {message.graphContext && message.graphContext.nodes.length > 0 && (
                        <Card className="bg-card/50 border-border/50">
                          <CardHeader className="py-3 px-4">
                            <CardTitle className="text-sm font-medium flex items-center gap-2">
                              <GitBranch className="h-4 w-4 text-cyan-400" />
                              Related Entities
                            </CardTitle>
                          </CardHeader>
                          <CardContent className="py-2 px-4">
                            <div className="flex flex-wrap gap-2">
                              {message.graphContext.nodes.slice(0, 8).map((node) => (
                                <Badge
                                  key={node.id}
                                  variant="outline"
                                  className="cursor-pointer hover:bg-accent transition-colors"
                                  onClick={() => onGraphSelect?.(node.id)}
                                >
                                  {node.name}
                                  <span className="ml-1 text-muted-foreground text-[10px]">
                                    ({node.type})
                                  </span>
                                </Badge>
                              ))}
                            </div>
                          </CardContent>
                        </Card>
                      )}
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </ScrollArea>

      <div className="border-t border-border/50 p-4 bg-background/80 backdrop-blur-sm">
        <form onSubmit={handleSubmit} className="flex gap-3">
          <Textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about decisions, architecture, or search your knowledge base..."
            className="min-h-[60px] max-h-[200px] resize-none bg-muted/30 border-border/50 focus:border-emerald-500/50"
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSubmit(e);
              }
            }}
          />
          <Button
            type="submit"
            disabled={isLoading || !input.trim()}
            className="bg-emerald-600 hover:bg-emerald-700 h-auto px-6"
          >
            {isLoading ? (
              <Loader2 className="h-5 w-5 animate-spin" />
            ) : (
              <Send className="h-5 w-5" />
            )}
          </Button>
        </form>
      </div>
    </div>
  );
}
