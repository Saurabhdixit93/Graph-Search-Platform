'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/hooks/use-auth';
import { ChatInterface } from '@/components/knowledge/chat-interface';
import { GraphVisualization } from '@/components/graph/graph-visualization';
import { DocumentExplorer } from '@/components/knowledge/document-explorer';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  MessageSquare,
  GitBranch,
  FileText,
  Settings,
  LogOut,
  Search,
  Sparkles,
  Database,
  Users,
  TrendingUp,
} from 'lucide-react';

export default function Home() {
  const { user, loading, logout } = useAuth();
  const [selectedEntityId, setSelectedEntityId] = useState<string>();
  const [activeTab, setActiveTab] = useState('chat');

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-4">
          <div className="relative">
            <div className="h-16 w-16 rounded-full border-4 border-emerald-500/20 border-t-emerald-500 animate-spin" />
            <Sparkles className="h-6 w-6 text-emerald-400 absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2" />
          </div>
          <p className="text-muted-foreground">Loading knowledge base...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen flex flex-col">
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-emerald-500/10 rounded-full blur-3xl animate-float" />
          <div className="absolute bottom-1/4 right-1/4 w-80 h-80 bg-cyan-500/10 rounded-full blur-3xl animate-float" style={{ animationDelay: '2s' }} />
          <div className="absolute top-1/2 right-1/3 w-64 h-64 bg-blue-500/10 rounded-full blur-3xl animate-float" style={{ animationDelay: '4s' }} />
        </div>

        <header className="relative z-10 flex items-center justify-between px-8 py-6">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-emerald-500 to-cyan-500 flex items-center justify-center">
              <GitBranch className="h-5 w-5 text-white" />
            </div>
            <span className="text-xl font-bold">KnowledgeGraph</span>
          </div>
          <div className="flex items-center gap-4">
            <Link href="/login">
              <Button variant="ghost">Sign In</Button>
            </Link>
            <Link href="/register">
              <Button className="bg-emerald-600 hover:bg-emerald-700">Get Started</Button>
            </Link>
          </div>
        </header>

        <main className="flex-1 flex flex-col items-center justify-center px-8 text-center relative z-10">
          <div className="max-w-4xl space-y-8">
            <h1 className="text-5xl md:text-7xl font-bold leading-tight">
              <span className="text-gradient">AI-Powered</span>
              <br />
              Enterprise Knowledge Graph
            </h1>
            
            <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
              Transform unstructured organizational knowledge into a queryable graph.
              Ask questions, discover decisions, and trace the evolution of your architecture.
            </p>

            <div className="flex flex-wrap gap-4 justify-center">
              <Link href="/register">
                <Button size="lg" className="bg-emerald-600 hover:bg-emerald-700 glow-emerald">
                  <Sparkles className="mr-2 h-5 w-5" />
                  Start Free Trial
                </Button>
              </Link>
              <Button size="lg" variant="outline">
                <Search className="mr-2 h-5 w-5" />
                View Demo
              </Button>
            </div>

            <div className="pt-12 grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="glass rounded-xl p-6 text-left">
                <Database className="h-8 w-8 text-emerald-400 mb-4" />
                <h3 className="font-semibold text-lg mb-2">Multi-Source Ingestion</h3>
                <p className="text-sm text-muted-foreground">
                  Import from PDFs, Slack, GitHub PRs, Confluence, and more. Automatically extract entities and relationships.
                </p>
              </div>
              <div className="glass rounded-xl p-6 text-left">
                <GitBranch className="h-8 w-8 text-cyan-400 mb-4" />
                <h3 className="font-semibold text-lg mb-2">Knowledge Graph</h3>
                <p className="text-sm text-muted-foreground">
                  Visualize connections between services, decisions, teams, and documents. Explore your architecture interactively.
                </p>
              </div>
              <div className="glass rounded-xl p-6 text-left">
                <MessageSquare className="h-8 w-8 text-blue-400 mb-4" />
                <h3 className="font-semibold text-lg mb-2">Conversational Q&A</h3>
                <p className="text-sm text-muted-foreground">
                  Ask natural language questions and get answers with citations, decision trails, and related topics.
                </p>
              </div>
            </div>

            <div className="pt-8 space-y-4">
              <p className="text-sm text-muted-foreground">Example questions you can ask:</p>
              <div className="flex flex-wrap gap-2 justify-center">
                {[
                  "Why did we choose Kafka over RabbitMQ?",
                  "Who owns the payments service?",
                  "What decisions were made about sharding?",
                ].map((q, i) => (
                  <span key={i} className="px-3 py-1.5 text-sm bg-muted/30 rounded-full border border-border/50">
                    {q}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </main>

        <footer className="relative z-10 py-8 text-center text-sm text-muted-foreground">
          <p>Built for enterprise teams who value their organizational knowledge</p>
        </footer>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col">
      <header className="flex items-center justify-between px-6 py-4 border-b border-border/50 bg-card/50 backdrop-blur-sm">
        <div className="flex items-center gap-3">
          <div className="h-9 w-9 rounded-lg bg-gradient-to-br from-emerald-500 to-cyan-500 flex items-center justify-center">
            <GitBranch className="h-4 w-4 text-white" />
          </div>
          <span className="text-lg font-semibold">KnowledgeGraph</span>
        </div>
        
        <div className="flex items-center gap-4">
          <span className="text-sm text-muted-foreground">
            {user.name}
          </span>
          <Button variant="ghost" size="icon" onClick={logout}>
            <LogOut className="h-4 w-4" />
          </Button>
        </div>
      </header>

      <div className="flex-1 flex">
        <aside className="w-16 border-r border-border/50 bg-card/30 flex flex-col items-center py-4 gap-2">
          <Button
            variant={activeTab === 'chat' ? 'secondary' : 'ghost'}
            size="icon"
            onClick={() => setActiveTab('chat')}
            className="w-10 h-10"
          >
            <MessageSquare className="h-5 w-5" />
          </Button>
          <Button
            variant={activeTab === 'graph' ? 'secondary' : 'ghost'}
            size="icon"
            onClick={() => setActiveTab('graph')}
            className="w-10 h-10"
          >
            <GitBranch className="h-5 w-5" />
          </Button>
          <Button
            variant={activeTab === 'documents' ? 'secondary' : 'ghost'}
            size="icon"
            onClick={() => setActiveTab('documents')}
            className="w-10 h-10"
          >
            <FileText className="h-5 w-5" />
          </Button>
        </aside>

        <main className="flex-1 flex">
          {activeTab === 'chat' && (
            <div className="flex-1 flex">
              <div className="flex-1 border-r border-border/50">
                <ChatInterface onGraphSelect={setSelectedEntityId} />
              </div>
              <div className="w-[400px] hidden xl:block">
                <GraphVisualization 
                  entityId={selectedEntityId}
                  onNodeSelect={(node) => setSelectedEntityId(node.id)}
                />
              </div>
            </div>
          )}
          
          {activeTab === 'graph' && (
            <div className="flex-1">
              <GraphVisualization 
                entityId={selectedEntityId}
                onNodeSelect={(node) => setSelectedEntityId(node.id)}
              />
            </div>
          )}
          
          {activeTab === 'documents' && (
            <div className="flex-1">
              <DocumentExplorer />
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
