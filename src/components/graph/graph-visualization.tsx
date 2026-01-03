'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import { ZoomIn, ZoomOut, Maximize2, Search, Filter } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import type { GraphNode, GraphEdge, GraphNeighborhood, EntityType } from '@/types';

interface GraphVisualizationProps {
  entityId?: string;
  onNodeSelect?: (node: GraphNode) => void;
}

const ENTITY_COLORS: Record<EntityType, string> = {
  service: '#10b981',
  system: '#3b82f6',
  team: '#8b5cf6',
  module: '#06b6d4',
  decision: '#f59e0b',
  risk: '#ef4444',
  incident: '#dc2626',
  deadline: '#ec4899',
  tool: '#14b8a6',
  database: '#6366f1',
  infra: '#84cc16',
  person: '#f97316',
  topic: '#a855f7',
  epic: '#0ea5e9',
  project: '#22c55e',
};

interface D3Node extends GraphNode {
  x?: number;
  y?: number;
  fx?: number | null;
  fy?: number | null;
  vx?: number;
  vy?: number;
}

interface D3Link {
  source: D3Node;
  target: D3Node;
  type: string;
}

export function GraphVisualization({ entityId, onNodeSelect }: GraphVisualizationProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [neighborhood, setNeighborhood] = useState<GraphNeighborhood | null>(null);
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedNode, setSelectedNode] = useState<GraphNode | null>(null);
  const [transform, setTransform] = useState({ x: 0, y: 0, scale: 1 });
  const [nodes, setNodes] = useState<D3Node[]>([]);
  const [links, setLinks] = useState<D3Link[]>([]);
  const animationRef = useRef<number>();

  const fetchNeighborhood = useCallback(async (id: string) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/graph?entityId=${id}&depth=2`);
      if (res.ok) {
        const data = await res.json();
        setNeighborhood(data.neighborhood);
      }
    } catch (error) {
      console.error('Failed to fetch graph:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  const searchEntities = useCallback(async () => {
    if (!searchQuery.trim()) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/graph?search=${encodeURIComponent(searchQuery)}`);
      if (res.ok) {
        const data = await res.json();
        if (data.entities?.length > 0) {
          fetchNeighborhood(data.entities[0].id);
        }
      }
    } catch (error) {
      console.error('Search failed:', error);
    } finally {
      setLoading(false);
    }
  }, [searchQuery, fetchNeighborhood]);

  useEffect(() => {
    if (entityId) {
      fetchNeighborhood(entityId);
    }
  }, [entityId, fetchNeighborhood]);

  useEffect(() => {
    if (!neighborhood) return;

    const width = containerRef.current?.clientWidth || 800;
    const height = containerRef.current?.clientHeight || 600;

    const allNodes: D3Node[] = [
      { ...neighborhood.centerNode, x: width / 2, y: height / 2 },
      ...neighborhood.nodes.map((n, i) => ({
        ...n,
        x: width / 2 + Math.cos((i / neighborhood.nodes.length) * 2 * Math.PI) * 200,
        y: height / 2 + Math.sin((i / neighborhood.nodes.length) * 2 * Math.PI) * 200,
      })),
    ];

    const nodeMap = new Map(allNodes.map((n) => [n.id, n]));
    const allLinks: D3Link[] = neighborhood.edges
      .filter((e) => nodeMap.has(e.sourceId) && nodeMap.has(e.targetId))
      .map((e) => ({
        source: nodeMap.get(e.sourceId)!,
        target: nodeMap.get(e.targetId)!,
        type: e.type,
      }));

    setNodes(allNodes);
    setLinks(allLinks);
  }, [neighborhood]);

  useEffect(() => {
    if (nodes.length === 0) return;

    const simulate = () => {
      const alpha = 0.1;
      const repulsion = 100;
      const attraction = 0.05;

      nodes.forEach((node) => {
        if (!node.vx) node.vx = 0;
        if (!node.vy) node.vy = 0;

        nodes.forEach((other) => {
          if (node.id === other.id) return;
          const dx = (node.x || 0) - (other.x || 0);
          const dy = (node.y || 0) - (other.y || 0);
          const dist = Math.sqrt(dx * dx + dy * dy) || 1;
          const force = repulsion / (dist * dist);
          node.vx! += (dx / dist) * force * alpha;
          node.vy! += (dy / dist) * force * alpha;
        });
      });

      links.forEach((link) => {
        const dx = (link.target.x || 0) - (link.source.x || 0);
        const dy = (link.target.y || 0) - (link.source.y || 0);
        const dist = Math.sqrt(dx * dx + dy * dy) || 1;
        const force = (dist - 150) * attraction;
        
        link.source.vx! += (dx / dist) * force;
        link.source.vy! += (dy / dist) * force;
        link.target.vx! -= (dx / dist) * force;
        link.target.vy! -= (dy / dist) * force;
      });

      const width = containerRef.current?.clientWidth || 800;
      const height = containerRef.current?.clientHeight || 600;

      nodes.forEach((node) => {
        if (node.fx != null) {
          node.x = node.fx;
          node.vx = 0;
        } else {
          node.vx! *= 0.9;
          node.x = Math.max(50, Math.min(width - 50, (node.x || 0) + (node.vx || 0)));
        }
        
        if (node.fy != null) {
          node.y = node.fy;
          node.vy = 0;
        } else {
          node.vy! *= 0.9;
          node.y = Math.max(50, Math.min(height - 50, (node.y || 0) + (node.vy || 0)));
        }
      });

      setNodes([...nodes]);
    };

    let frame = 0;
    const animate = () => {
      if (frame < 100) {
        simulate();
        frame++;
        animationRef.current = requestAnimationFrame(animate);
      }
    };
    animate();

    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, [links.length]);

  const handleNodeClick = (node: D3Node) => {
    setSelectedNode(node);
    onNodeSelect?.(node);
    fetchNeighborhood(node.id);
  };

  const handleZoom = (delta: number) => {
    setTransform((prev) => ({
      ...prev,
      scale: Math.max(0.1, Math.min(3, prev.scale + delta)),
    }));
  };

  const handleReset = () => {
    setTransform({ x: 0, y: 0, scale: 1 });
  };

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center gap-3 p-4 border-b border-border/50">
        <div className="flex-1 flex gap-2">
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search entities..."
            className="max-w-xs bg-muted/30"
            onKeyDown={(e) => e.key === 'Enter' && searchEntities()}
          />
          <Button variant="outline" size="icon" onClick={searchEntities}>
            <Search className="h-4 w-4" />
          </Button>
        </div>
        
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon" onClick={() => handleZoom(0.2)}>
            <ZoomIn className="h-4 w-4" />
          </Button>
          <Button variant="ghost" size="icon" onClick={() => handleZoom(-0.2)}>
            <ZoomOut className="h-4 w-4" />
          </Button>
          <Button variant="ghost" size="icon" onClick={handleReset}>
            <Maximize2 className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <div className="flex-1 relative overflow-hidden" ref={containerRef}>
        {loading && (
          <div className="absolute inset-0 flex items-center justify-center bg-background/50 z-10">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-500" />
          </div>
        )}

        {nodes.length === 0 && !loading ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center text-muted-foreground">
            <svg className="h-16 w-16 mb-4 opacity-50" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
              <circle cx="12" cy="12" r="3" />
              <circle cx="4" cy="8" r="2" />
              <circle cx="20" cy="8" r="2" />
              <circle cx="4" cy="16" r="2" />
              <circle cx="20" cy="16" r="2" />
              <line x1="9.5" y1="10.5" x2="5.5" y2="8.5" />
              <line x1="14.5" y1="10.5" x2="18.5" y2="8.5" />
              <line x1="9.5" y1="13.5" x2="5.5" y2="15.5" />
              <line x1="14.5" y1="13.5" x2="18.5" y2="15.5" />
            </svg>
            <p>Search for an entity or select one from chat</p>
          </div>
        ) : (
          <svg
            ref={svgRef}
            className="w-full h-full"
            style={{
              transform: `translate(${transform.x}px, ${transform.y}px) scale(${transform.scale})`,
              transformOrigin: 'center',
            }}
          >
            <defs>
              <marker
                id="arrowhead"
                markerWidth="10"
                markerHeight="7"
                refX="20"
                refY="3.5"
                orient="auto"
              >
                <polygon points="0 0, 10 3.5, 0 7" fill="#666" />
              </marker>
            </defs>

            {links.map((link, i) => (
              <g key={i}>
                <line
                  x1={link.source.x}
                  y1={link.source.y}
                  x2={link.target.x}
                  y2={link.target.y}
                  stroke="#444"
                  strokeWidth="1.5"
                  markerEnd="url(#arrowhead)"
                  opacity="0.6"
                />
                <text
                  x={((link.source.x || 0) + (link.target.x || 0)) / 2}
                  y={((link.source.y || 0) + (link.target.y || 0)) / 2}
                  fill="#888"
                  fontSize="10"
                  textAnchor="middle"
                  dy="-5"
                >
                  {link.type}
                </text>
              </g>
            ))}

            {nodes.map((node) => (
              <g
                key={node.id}
                transform={`translate(${node.x || 0}, ${node.y || 0})`}
                onClick={() => handleNodeClick(node)}
                className="cursor-pointer"
              >
                <circle
                  r={selectedNode?.id === node.id ? 28 : 24}
                  fill={ENTITY_COLORS[node.type] || '#888'}
                  stroke={selectedNode?.id === node.id ? '#fff' : 'transparent'}
                  strokeWidth="3"
                  opacity="0.9"
                />
                <text
                  fill="white"
                  fontSize="10"
                  textAnchor="middle"
                  dy="3"
                  fontWeight="500"
                >
                  {node.name?.substring(0, 8)}
                </text>
                <text
                  fill="#ccc"
                  fontSize="9"
                  textAnchor="middle"
                  dy="35"
                >
                  {node.type}
                </text>
              </g>
            ))}
          </svg>
        )}
      </div>

      {selectedNode && (
        <div className="border-t border-border/50 p-4">
          <Card className="bg-card/50">
            <CardHeader className="py-3 px-4">
              <CardTitle className="text-sm flex items-center gap-2">
                <div
                  className="w-3 h-3 rounded-full"
                  style={{ backgroundColor: ENTITY_COLORS[selectedNode.type] }}
                />
                {selectedNode.name}
              </CardTitle>
            </CardHeader>
            <CardContent className="py-2 px-4">
              <div className="flex flex-wrap gap-2">
                <Badge variant="secondary">{selectedNode.type}</Badge>
                {selectedNode.documentIds?.length > 0 && (
                  <Badge variant="outline">
                    {selectedNode.documentIds.length} documents
                  </Badge>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      <div className="border-t border-border/50 p-3">
        <div className="flex flex-wrap gap-2 justify-center">
          {Object.entries(ENTITY_COLORS).slice(0, 8).map(([type, color]) => (
            <div key={type} className="flex items-center gap-1 text-xs text-muted-foreground">
              <div className="w-2 h-2 rounded-full" style={{ backgroundColor: color }} />
              {type}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
