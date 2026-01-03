import { chatCompletion } from './openai';
import type { EntityType, RelationshipType, ExtractedEntity, ExtractedRelationship } from '@/types';
import { v4 as uuidv4 } from 'uuid';

const ENTITY_EXTRACTION_PROMPT = `You are an expert at extracting entities from technical documents, conversations, and architectural discussions.

Given the following text, extract all relevant entities. Focus on:
- Services, systems, and modules (software components)
- Teams and people (who owns what, who made decisions)
- Decisions (technical choices, architectural decisions)
- Tools and databases (technologies used)
- Risks and incidents (problems, issues)
- Topics, epics, and projects (organizational units)

For each entity, provide:
1. type: one of [service, system, team, module, decision, risk, incident, deadline, tool, database, infra, person, topic, epic, project]
2. name: the entity name (normalized, e.g., "Kafka" not "Apache Kafka message queue")
3. confidence: 0.0 to 1.0 indicating how confident you are

Return a JSON array of entities. Example:
[
  {"type": "service", "name": "PaymentService", "confidence": 0.95},
  {"type": "decision", "name": "Chose Kafka over RabbitMQ", "confidence": 0.88},
  {"type": "person", "name": "John Smith", "confidence": 0.92}
]

Only return valid JSON, no other text.`;

const RELATIONSHIP_EXTRACTION_PROMPT = `You are an expert at extracting relationships between entities in technical documents.

Given the following text and extracted entities, identify relationships between them. Focus on:
- AFFECTS: decision affects module/service
- OWNS: person/team owns service/project
- RESPONSIBLE_FOR: team responsible for service
- RELATED_TO: general relationship
- DEPENDS_ON: service depends on another
- DECIDED_BY: decision made by person/team
- IMPLEMENTED_BY: feature implemented by person/team
- DOCUMENTED_IN: entity documented in resource
- DISCUSSED_IN: entity discussed in conversation
- PART_OF: module part of service
- CREATED_BY: entity created by person/team
- REPLACED: new entity replaced old one
- CAUSED: incident caused by something

For each relationship provide:
1. sourceEntity: name of source entity
2. targetEntity: name of target entity  
3. type: one of the relationship types above
4. confidence: 0.0 to 1.0
5. evidence: brief quote from text supporting this relationship

Return a JSON array. Only return valid JSON, no other text.`;

export async function extractEntities(
  text: string,
  chunkId: string
): Promise<ExtractedEntity[]> {
  const response = await chatCompletion([
    { role: 'system', content: ENTITY_EXTRACTION_PROMPT },
    { role: 'user', content: `Extract entities from this text:\n\n${text}` },
  ], { temperature: 0.3 });

  try {
      const cleanResponse = response.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
      const parsed = JSON.parse(cleanResponse);
      return parsed.map((entity: { type: EntityType; name: string; confidence: number }) => ({
      id: uuidv4(),
      type: entity.type,
      name: entity.name,
      confidence: entity.confidence,
      mentions: [{
        chunkId,
        startOffset: 0,
        endOffset: text.length,
        context: text.substring(0, 200),
      }],
    }));
  } catch {
    console.error('Failed to parse entity extraction response:', response);
    return [];
  }
}

export async function extractRelationships(
  text: string,
  entities: ExtractedEntity[],
  documentId: string,
  chunkId: string
): Promise<ExtractedRelationship[]> {
  const entityList = entities.map((e) => `- ${e.name} (${e.type})`).join('\n');
  
  const response = await chatCompletion([
    { role: 'system', content: RELATIONSHIP_EXTRACTION_PROMPT },
    { 
      role: 'user', 
      content: `Text:\n${text}\n\nEntities found:\n${entityList}\n\nExtract relationships between these entities.` 
    },
  ], { temperature: 0.3 });

  try {
      const cleanResponse = response.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
      const parsed = JSON.parse(cleanResponse);
      const entityMap = new Map(entities.map((e) => [e.name.toLowerCase(), e]));
    
    return parsed
      .filter((rel: { sourceEntity: string; targetEntity: string }) => {
        const source = entityMap.get(rel.sourceEntity.toLowerCase());
        const target = entityMap.get(rel.targetEntity.toLowerCase());
        return source && target;
      })
      .map((rel: { 
        sourceEntity: string; 
        targetEntity: string; 
        type: RelationshipType; 
        confidence: number;
        evidence: string;
      }) => {
        const source = entityMap.get(rel.sourceEntity.toLowerCase())!;
        const target = entityMap.get(rel.targetEntity.toLowerCase())!;
        return {
          id: uuidv4(),
          sourceEntityId: source.id,
          targetEntityId: target.id,
          type: rel.type,
          confidence: rel.confidence,
          evidence: rel.evidence,
          documentId,
          chunkId,
        };
      });
  } catch {
    console.error('Failed to parse relationship extraction response:', response);
    return [];
  }
}

export async function extractEntitiesAndRelationships(
  text: string,
  documentId: string,
  chunkId: string
): Promise<{ entities: ExtractedEntity[]; relationships: ExtractedRelationship[] }> {
  const entities = await extractEntities(text, chunkId);
  
  if (entities.length < 2) {
    return { entities, relationships: [] };
  }
  
  const relationships = await extractRelationships(text, entities, documentId, chunkId);
  
  return { entities, relationships };
}

export function mergeEntities(allEntities: ExtractedEntity[]): ExtractedEntity[] {
  const entityMap = new Map<string, ExtractedEntity>();
  
  for (const entity of allEntities) {
    const key = `${entity.type}:${entity.name.toLowerCase()}`;
    const existing = entityMap.get(key);
    
    if (existing) {
      existing.mentions.push(...entity.mentions);
      existing.confidence = Math.max(existing.confidence, entity.confidence);
    } else {
      entityMap.set(key, { ...entity });
    }
  }
  
  return Array.from(entityMap.values());
}
