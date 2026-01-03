'use client';

import { useState, useEffect, useCallback } from 'react';
import { Upload, FileText, Filter, Search, Trash2, ExternalLink, Clock, CheckCircle, XCircle, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import type { SourceType } from '@/types';

interface Document {
  _id: string;
  title: string;
  sourceType: SourceType;
  status: string;
  metadata?: {
    wordCount?: number;
  };
  createdAt: string;
  processedAt?: string;
}

const SOURCE_ICONS: Record<SourceType, string> = {
  pdf: '📄',
  markdown: '📝',
  txt: '📃',
  google_doc: '📑',
  slack_thread: '💬',
  slack_channel: '📢',
  github_pr: '🔀',
  confluence: '📚',
  jira: '🎫',
  linear: '📋',
};

const STATUS_COLORS: Record<string, string> = {
  pending: 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30',
  processing: 'bg-blue-500/20 text-blue-400 border-blue-500/30',
  chunking: 'bg-cyan-500/20 text-cyan-400 border-cyan-500/30',
  extracting: 'bg-purple-500/20 text-purple-400 border-purple-500/30',
  embedding: 'bg-indigo-500/20 text-indigo-400 border-indigo-500/30',
  indexing: 'bg-teal-500/20 text-teal-400 border-teal-500/30',
  completed: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30',
  failed: 'bg-red-500/20 text-red-400 border-red-500/30',
};

export function DocumentExplorer() {
  const [documents, setDocuments] = useState<Document[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [sourceFilter, setSourceFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [selectedDoc, setSelectedDoc] = useState<Document | null>(null);
  const [uploading, setUploading] = useState(false);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const fetchDocuments = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: page.toString(), limit: '20' });
      if (searchQuery) params.set('search', searchQuery);
      if (sourceFilter !== 'all') params.set('sourceType', sourceFilter);
      if (statusFilter !== 'all') params.set('status', statusFilter);

      const res = await fetch(`/api/documents?${params}`);
      if (res.ok) {
        const data = await res.json();
        setDocuments(data.documents);
        setTotalPages(data.pagination.totalPages);
      }
    } catch (error) {
      console.error('Failed to fetch documents:', error);
    } finally {
      setLoading(false);
    }
  }, [page, searchQuery, sourceFilter, statusFilter]);

  useEffect(() => {
    fetchDocuments();
  }, [fetchDocuments]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files?.length) return;

    setUploading(true);
    try {
      for (const file of Array.from(files)) {
        const formData = new FormData();
        formData.append('file', file);
        
        await fetch('/api/ingest', {
          method: 'POST',
          body: formData,
        });
      }
      fetchDocuments();
    } catch (error) {
      console.error('Upload failed:', error);
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (docId: string) => {
    try {
      await fetch(`/api/documents/${docId}`, { method: 'DELETE' });
      fetchDocuments();
      setSelectedDoc(null);
    } catch (error) {
      console.error('Delete failed:', error);
    }
  };

  const formatDate = (date: string) => {
    return new Date(date).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  return (
    <div className="flex flex-col h-full">
      <div className="p-4 border-b border-border/50 space-y-4">
        <div className="flex items-center gap-3">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search documents..."
              className="pl-9 bg-muted/30"
            />
          </div>
          
          <Select value={sourceFilter} onValueChange={setSourceFilter}>
            <SelectTrigger className="w-[140px] bg-muted/30">
              <SelectValue placeholder="Source" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Sources</SelectItem>
              <SelectItem value="pdf">PDF</SelectItem>
              <SelectItem value="markdown">Markdown</SelectItem>
              <SelectItem value="slack_thread">Slack</SelectItem>
              <SelectItem value="github_pr">GitHub PR</SelectItem>
            </SelectContent>
          </Select>

          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-[140px] bg-muted/30">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Status</SelectItem>
              <SelectItem value="completed">Completed</SelectItem>
              <SelectItem value="processing">Processing</SelectItem>
              <SelectItem value="failed">Failed</SelectItem>
            </SelectContent>
          </Select>

          <label className="cursor-pointer">
            <input
              type="file"
              multiple
              accept=".pdf,.md,.txt"
              onChange={handleFileUpload}
              className="hidden"
            />
            <Button disabled={uploading} asChild>
              <span>
                {uploading ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <Upload className="h-4 w-4 mr-2" />
                )}
                Upload
              </span>
            </Button>
          </label>
        </div>
      </div>

      <ScrollArea className="flex-1">
        {loading ? (
          <div className="flex items-center justify-center h-64">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        ) : documents.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-64 text-muted-foreground">
            <FileText className="h-12 w-12 mb-4 opacity-50" />
            <p>No documents found</p>
            <p className="text-sm">Upload PDFs, Markdown, or connect integrations</p>
          </div>
        ) : (
          <div className="p-4 space-y-2">
            {documents.map((doc) => (
              <Card
                key={doc._id}
                className={`cursor-pointer transition-all hover:border-emerald-500/30 ${
                  selectedDoc?._id === doc._id ? 'border-emerald-500/50 bg-emerald-500/5' : 'bg-card/50'
                }`}
                onClick={() => setSelectedDoc(doc)}
              >
                <CardContent className="p-4">
                  <div className="flex items-start gap-3">
                    <span className="text-2xl">{SOURCE_ICONS[doc.sourceType]}</span>
                    
                    <div className="flex-1 min-w-0">
                      <h3 className="font-medium truncate">{doc.title}</h3>
                      <div className="flex items-center gap-3 mt-1 text-sm text-muted-foreground">
                        <span className="flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {formatDate(doc.createdAt)}
                        </span>
                        {doc.metadata?.wordCount && (
                          <span>{doc.metadata.wordCount.toLocaleString()} words</span>
                        )}
                      </div>
                    </div>

                    <Badge
                      variant="outline"
                      className={STATUS_COLORS[doc.status] || ''}
                    >
                      {doc.status === 'completed' && <CheckCircle className="h-3 w-3 mr-1" />}
                      {doc.status === 'failed' && <XCircle className="h-3 w-3 mr-1" />}
                      {['processing', 'chunking', 'extracting', 'embedding', 'indexing'].includes(doc.status) && (
                        <Loader2 className="h-3 w-3 mr-1 animate-spin" />
                      )}
                      {doc.status}
                    </Badge>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </ScrollArea>

      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2 p-4 border-t border-border/50">
          <Button
            variant="outline"
            size="sm"
            disabled={page === 1}
            onClick={() => setPage((p) => p - 1)}
          >
            Previous
          </Button>
          <span className="text-sm text-muted-foreground">
            Page {page} of {totalPages}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={page === totalPages}
            onClick={() => setPage((p) => p + 1)}
          >
            Next
          </Button>
        </div>
      )}

      <Dialog open={!!selectedDoc} onOpenChange={(open) => !open && setSelectedDoc(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <span className="text-xl">{SOURCE_ICONS[selectedDoc?.sourceType || 'txt']}</span>
              {selectedDoc?.title}
            </DialogTitle>
            <DialogDescription>
              Document details and extracted entities
            </DialogDescription>
          </DialogHeader>
          
          {selectedDoc && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <p className="text-muted-foreground">Source Type</p>
                  <p className="font-medium capitalize">{selectedDoc.sourceType.replace('_', ' ')}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Status</p>
                  <Badge variant="outline" className={STATUS_COLORS[selectedDoc.status]}>
                    {selectedDoc.status}
                  </Badge>
                </div>
                <div>
                  <p className="text-muted-foreground">Created</p>
                  <p className="font-medium">{formatDate(selectedDoc.createdAt)}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Word Count</p>
                  <p className="font-medium">{selectedDoc.metadata?.wordCount?.toLocaleString() || 'N/A'}</p>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-4 border-t">
                <Button variant="outline" onClick={() => setSelectedDoc(null)}>
                  Close
                </Button>
                <Button
                  variant="destructive"
                  onClick={() => handleDelete(selectedDoc._id)}
                >
                  <Trash2 className="h-4 w-4 mr-2" />
                  Delete
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
