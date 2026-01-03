import neo4j, { Driver, Session, Result } from 'neo4j-driver';
import { config } from '@/lib/config';
import type { EntityType, RelationshipType, GraphNode, GraphEdge, GraphNeighborhood } from '@/types';

let driver: Driver | null = null;

export function getNeo4jDriver(): Driver {
  if (!driver) {
    driver = neo4j.driver(
      config.neo4j.uri,
      neo4j.auth.basic(config.neo4j.user, config.neo4j.password)
    );
  }
  return driver;
}

export async function closeNeo4jConnection(): Promise<void> {
  if (driver) {
    await driver.close();
    driver = null;
  }
}

export async function runQuery<T>(
  cypher: string,
  params: Record<string, unknown> = {}
): Promise<T[]> {
  const session: Session = getNeo4jDriver().session();
  try {
    const result: Result = await session.run(cypher, params);
    return result.records.map((record) => record.toObject() as T);
  } finally {
    await session.close();
  }
}

export async function initializeGraphSchema(): Promise<void> {
  const constraints = [
    'CREATE CONSTRAINT entity_id IF NOT EXISTS FOR (e:Entity) REQUIRE e.id IS UNIQUE',
    'CREATE INDEX entity_type IF NOT EXISTS FOR (e:Entity) ON (e.type)',
    'CREATE INDEX entity_name IF NOT EXISTS FOR (e:Entity) ON (e.name)',
    'CREATE INDEX entity_org IF NOT EXISTS FOR (e:Entity) ON (e.orgId)',
  ];

  for (const constraint of constraints) {
    try {
      await runQuery(constraint);
    } catch {
      // Constraint might already exist
    }
  }
}

export async function createEntity(
  orgId: string,
  entity: {
    id: string;
    type: EntityType;
    name: string;
    properties?: Record<string, unknown>;
    documentIds?: string[];
  }
): Promise<GraphNode> {
  const cypher = `
    MERGE (e:Entity {id: $id})
    SET e.type = $type,
        e.name = $name,
        e.orgId = $orgId,
        e.properties = $properties,
        e.documentIds = $documentIds,
        e.updatedAt = datetime(),
        e.createdAt = coalesce(e.createdAt, datetime())
    RETURN e
  `;
  
  const result = await runQuery<{ e: { properties: GraphNode } }>(cypher, {
    id: entity.id,
    type: entity.type,
    name: entity.name,
    orgId,
    properties: JSON.stringify(entity.properties || {}),
    documentIds: entity.documentIds || [],
  });

  return result[0]?.e?.properties as GraphNode;
}

export async function createRelationship(
  orgId: string,
  relationship: {
    id: string;
    sourceId: string;
    targetId: string;
    type: RelationshipType;
    properties?: Record<string, unknown>;
    documentIds?: string[];
    weight?: number;
  }
): Promise<GraphEdge> {
  const cypher = `
    MATCH (source:Entity {id: $sourceId, orgId: $orgId})
    MATCH (target:Entity {id: $targetId, orgId: $orgId})
    MERGE (source)-[r:RELATES_TO {id: $id}]->(target)
    SET r.type = $type,
        r.properties = $properties,
        r.documentIds = $documentIds,
        r.weight = $weight,
        r.createdAt = datetime()
    RETURN r
  `;

  const result = await runQuery<{ r: { properties: GraphEdge } }>(cypher, {
    id: relationship.id,
    sourceId: relationship.sourceId,
    targetId: relationship.targetId,
    type: relationship.type,
    orgId,
    properties: JSON.stringify(relationship.properties || {}),
    documentIds: relationship.documentIds || [],
    weight: relationship.weight || 1.0,
  });

  return result[0]?.r?.properties as GraphEdge;
}

export async function getEntityById(orgId: string, entityId: string): Promise<GraphNode | null> {
  const cypher = `
    MATCH (e:Entity {id: $entityId, orgId: $orgId})
    RETURN e
  `;
  
  const result = await runQuery<{ e: GraphNode }>(cypher, { entityId, orgId });
  return result[0]?.e || null;
}

export async function getEntitiesByType(
  orgId: string,
  type: EntityType,
  limit: number = 100
): Promise<GraphNode[]> {
  const cypher = `
    MATCH (e:Entity {type: $type, orgId: $orgId})
    RETURN e
    LIMIT $limit
  `;
  
  const result = await runQuery<{ e: GraphNode }>(cypher, { type, orgId, limit: neo4j.int(limit) });
  return result.map((r) => r.e);
}

export async function searchEntities(
  orgId: string,
  searchTerm: string,
  types?: EntityType[],
  limit: number = 50
): Promise<GraphNode[]> {
  let cypher = `
    MATCH (e:Entity)
    WHERE e.orgId = $orgId
      AND toLower(e.name) CONTAINS toLower($searchTerm)
  `;
  
  if (types && types.length > 0) {
    cypher += ` AND e.type IN $types`;
  }
  
  cypher += `
    RETURN e
    ORDER BY e.name
    LIMIT $limit
  `;
  
  const result = await runQuery<{ e: GraphNode }>(cypher, {
    orgId,
    searchTerm,
    types: types || [],
    limit: neo4j.int(limit),
  });
  
  return result.map((r) => r.e);
}

export async function getGraphNeighborhood(
  orgId: string,
  entityId: string,
  depth: number = 2,
  limit: number = 50
): Promise<GraphNeighborhood> {
  const cypher = `
    MATCH (center:Entity {id: $entityId, orgId: $orgId})
    CALL {
      WITH center
      MATCH path = (center)-[r*1..${depth}]-(neighbor:Entity)
      WHERE neighbor.orgId = $orgId
      RETURN neighbor, r
      LIMIT $limit
    }
    WITH center, collect(DISTINCT neighbor) as neighbors, collect(r) as rels
    RETURN center, neighbors, rels
  `;

  const result = await runQuery<{
    center: GraphNode;
    neighbors: GraphNode[];
    rels: GraphEdge[][];
  }>(cypher, {
    entityId,
    orgId,
    limit: neo4j.int(limit),
  });

  if (!result[0]) {
    return {
      centerNode: { id: entityId, type: 'topic', name: '', properties: {}, documentIds: [], createdAt: new Date(), updatedAt: new Date() },
      nodes: [],
      edges: [],
      depth,
    };
  }

  const { center, neighbors, rels } = result[0];
  const edges = rels.flat().filter(Boolean);

  return {
    centerNode: center,
    nodes: neighbors || [],
    edges: edges,
    depth,
  };
}

export async function getRelatedEntities(
  orgId: string,
  entityId: string,
  relationshipType?: RelationshipType
): Promise<{ entity: GraphNode; relationship: GraphEdge }[]> {
  let cypher = `
    MATCH (e:Entity {id: $entityId, orgId: $orgId})-[r:RELATES_TO]-(related:Entity)
    WHERE related.orgId = $orgId
  `;
  
  if (relationshipType) {
    cypher += ` AND r.type = $relationshipType`;
  }
  
  cypher += `
    RETURN related as entity, r as relationship
    ORDER BY r.weight DESC
  `;
  
  return runQuery<{ entity: GraphNode; relationship: GraphEdge }>(cypher, {
    entityId,
    orgId,
    relationshipType,
  });
}

export async function findShortestPath(
  orgId: string,
  sourceId: string,
  targetId: string,
  maxDepth: number = 5
): Promise<{ nodes: GraphNode[]; edges: GraphEdge[] }> {
  const cypher = `
    MATCH (source:Entity {id: $sourceId, orgId: $orgId}),
          (target:Entity {id: $targetId, orgId: $orgId})
    MATCH path = shortestPath((source)-[*..${maxDepth}]-(target))
    RETURN nodes(path) as nodes, relationships(path) as edges
  `;
  
  const result = await runQuery<{ nodes: GraphNode[]; edges: GraphEdge[] }>(cypher, {
    sourceId,
    targetId,
    orgId,
  });
  
  return result[0] || { nodes: [], edges: [] };
}

export async function getDecisionTrail(
  orgId: string,
  entityId: string
): Promise<{ decisions: GraphNode[]; relationships: GraphEdge[] }> {
  const cypher = `
    MATCH (e:Entity {id: $entityId, orgId: $orgId})
    MATCH path = (decision:Entity {type: 'decision'})-[r*1..3]-(e)
    WHERE decision.orgId = $orgId
    RETURN collect(DISTINCT decision) as decisions, collect(r) as relationships
  `;
  
  const result = await runQuery<{ decisions: GraphNode[]; relationships: GraphEdge[][] }>(cypher, {
    entityId,
    orgId,
  });
  
  return {
    decisions: result[0]?.decisions || [],
    relationships: (result[0]?.relationships || []).flat(),
  };
}

export async function getEntityStats(orgId: string): Promise<{
  totalEntities: number;
  byType: Record<string, number>;
  totalRelationships: number;
}> {
  const entityCountCypher = `
    MATCH (e:Entity {orgId: $orgId})
    RETURN count(e) as total, e.type as type
  `;
  
  const relCountCypher = `
    MATCH (e:Entity {orgId: $orgId})-[r:RELATES_TO]-()
    RETURN count(r) as total
  `;
  
  const [entityResults, relResults] = await Promise.all([
    runQuery<{ total: { low: number }; type: string }>(entityCountCypher, { orgId }),
    runQuery<{ total: { low: number } }>(relCountCypher, { orgId }),
  ]);
  
  const byType: Record<string, number> = {};
  let totalEntities = 0;
  
  for (const result of entityResults) {
    const count = typeof result.total === 'object' ? result.total.low : result.total;
    byType[result.type] = count;
    totalEntities += count;
  }
  
  return {
    totalEntities,
    byType,
    totalRelationships: relResults[0]?.total?.low || 0,
  };
}

export async function deleteEntity(orgId: string, entityId: string): Promise<boolean> {
  const cypher = `
    MATCH (e:Entity {id: $entityId, orgId: $orgId})
    DETACH DELETE e
    RETURN count(e) as deleted
  `;
  
  const result = await runQuery<{ deleted: { low: number } }>(cypher, { entityId, orgId });
  return (result[0]?.deleted?.low || 0) > 0;
}

export async function bulkCreateEntities(
  orgId: string,
  entities: Array<{
    id: string;
    type: EntityType;
    name: string;
    properties?: Record<string, unknown>;
    documentIds?: string[];
  }>
): Promise<number> {
  const cypher = `
    UNWIND $entities as entity
    MERGE (e:Entity {id: entity.id})
    SET e.type = entity.type,
        e.name = entity.name,
        e.orgId = $orgId,
        e.properties = entity.properties,
        e.documentIds = entity.documentIds,
        e.updatedAt = datetime(),
        e.createdAt = coalesce(e.createdAt, datetime())
    RETURN count(e) as created
  `;
  
  const result = await runQuery<{ created: { low: number } }>(cypher, {
    orgId,
    entities: entities.map((e) => ({
      ...e,
      properties: JSON.stringify(e.properties || {}),
      documentIds: e.documentIds || [],
    })),
  });
  
  return result[0]?.created?.low || 0;
}

export async function bulkCreateRelationships(
  orgId: string,
  relationships: Array<{
    id: string;
    sourceId: string;
    targetId: string;
    type: RelationshipType;
    properties?: Record<string, unknown>;
    documentIds?: string[];
    weight?: number;
  }>
): Promise<number> {
  const cypher = `
    UNWIND $relationships as rel
    MATCH (source:Entity {id: rel.sourceId, orgId: $orgId})
    MATCH (target:Entity {id: rel.targetId, orgId: $orgId})
    MERGE (source)-[r:RELATES_TO {id: rel.id}]->(target)
    SET r.type = rel.type,
        r.properties = rel.properties,
        r.documentIds = rel.documentIds,
        r.weight = rel.weight,
        r.createdAt = datetime()
    RETURN count(r) as created
  `;
  
  const result = await runQuery<{ created: { low: number } }>(cypher, {
    orgId,
    relationships: relationships.map((r) => ({
      ...r,
      properties: JSON.stringify(r.properties || {}),
      documentIds: r.documentIds || [],
      weight: r.weight || 1.0,
    })),
  });
  
  return result[0]?.created?.low || 0;
}
