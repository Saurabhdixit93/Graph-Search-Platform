import { NextRequest } from 'next/server';
import { getUserFromToken } from '@/lib/services/auth';
import { hybridSearch, generateAnswer } from '@/lib/services/retrieval';
import { connectToMongoDB, ChatSession } from '@/lib/db/mongodb';
import { v4 as uuidv4 } from 'uuid';

export async function POST(request: NextRequest) {
  const token = request.cookies.get('token')?.value;
  if (!token) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const user = await getUserFromToken(token);
  if (!user) {
    return new Response(JSON.stringify({ error: 'Invalid token' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const { query, sessionId, filters } = await request.json();

  if (!query) {
    return new Response(JSON.stringify({ error: 'Query is required' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const encoder = new TextEncoder();

      const stream = new ReadableStream({
        async start(controller) {
          try {
            console.log('[Chat] Starting hybrid search for query:', query);
            const { rankedChunks, graphNeighborhood } = await hybridSearch(
              user.orgId,
              query,
              { filters }
            );
            console.log('[Chat] Found', rankedChunks.length, 'chunks');

          controller.enqueue(
          encoder.encode(
            `data: ${JSON.stringify({
              type: 'context',
              chunks: rankedChunks.slice(0, 5),
              graph: graphNeighborhood,
            })}\n\n`
          )
        );

          let fullAnswer = '';
          for await (const chunk of generateAnswer(
            user.orgId,
            query,
            rankedChunks,
            graphNeighborhood
          )) {
            fullAnswer += chunk;
            controller.enqueue(
              encoder.encode(
                `data: ${JSON.stringify({ type: 'token', content: chunk })}\n\n`
              )
            );
          }

        await connectToMongoDB();
        
        const messageId = uuidv4();
        const userMessage = {
          id: uuidv4(),
          role: 'user' as const,
          content: query,
          timestamp: new Date(),
        };
        const assistantMessage = {
          id: messageId,
          role: 'assistant' as const,
          content: fullAnswer,
          citations: rankedChunks.slice(0, 5).map((chunk) => ({
            documentId: chunk.documentId,
            documentTitle: 'Document',
            chunkId: chunk.chunkId,
            excerpt: chunk.content.substring(0, 200),
            relevance: chunk.score,
          })),
          timestamp: new Date(),
        };

        if (sessionId) {
          await ChatSession.findByIdAndUpdate(sessionId, {
            $push: {
              messages: { $each: [userMessage, assistantMessage] },
            },
            updatedAt: new Date(),
          });
        } else {
          const newSession = await ChatSession.create({
            orgId: user.orgId,
            userId: user.id,
            title: query.substring(0, 50) + (query.length > 50 ? '...' : ''),
            messages: [userMessage, assistantMessage],
          });

          controller.enqueue(
            encoder.encode(
              `data: ${JSON.stringify({
                type: 'session',
                sessionId: newSession._id.toString(),
              })}\n\n`
            )
          );
        }

        controller.enqueue(
          encoder.encode(
            `data: ${JSON.stringify({ type: 'done', messageId })}\n\n`
          )
        );
        controller.close();
        } catch (error) {
          console.error('[Chat] Error:', error);
          const message = error instanceof Error ? error.message : 'Chat failed';
          controller.enqueue(
            encoder.encode(
              `data: ${JSON.stringify({ type: 'error', error: message })}\n\n`
            )
          );
          controller.enqueue(
            encoder.encode(
              `data: ${JSON.stringify({ type: 'done', messageId: 'error' })}\n\n`
            )
          );
          controller.close();
        }
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      'Connection': 'keep-alive',
      'X-Accel-Buffering': 'no',
    },
  });
}

export async function GET(request: NextRequest) {
  try {
    const token = request.cookies.get('token')?.value;
    if (!token) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const user = await getUserFromToken(token);
    if (!user) {
      return new Response(JSON.stringify({ error: 'Invalid token' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    await connectToMongoDB();

    const sessions = await ChatSession.find({ orgId: user.orgId, userId: user.id })
      .select('title createdAt updatedAt')
      .sort({ updatedAt: -1 })
      .limit(50)
      .lean();

    return new Response(JSON.stringify({ sessions }), {
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to get sessions';
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
}
