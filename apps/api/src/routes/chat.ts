import { Router } from 'express';
import type { Prisma } from '@prisma/client';
import { runGenieAgent } from '@twiggy/agent';
import { prisma, viewCart } from '@twiggy/database';
import type { OrderPreviewPayload, ToolTraceEvent } from '@twiggy/shared';
import { requireAuth, type AuthedRequest } from '../middleware/auth.js';

export const chatRouter = Router();

function getMcpEndpointUrl(): string {
  if (process.env.MCP_INTERNAL_URL) return process.env.MCP_INTERNAL_URL;
  const port = Number(process.env.API_PORT || 4000);
  return `http://127.0.0.1:${port}/mcp`;
}

chatRouter.get('/conversations', requireAuth, async (req: AuthedRequest, res) => {
  const conversations = await prisma.conversation.findMany({
    where: { userId: req.user!.id },
    orderBy: { updatedAt: 'desc' },
    take: 30,
    include: {
      messages: {
        orderBy: { createdAt: 'desc' },
        take: 1,
      },
    },
  });

  res.json({
    conversations: conversations.map((c) => ({
      id: c.id,
      title: c.title,
      updated_at: c.updatedAt.toISOString(),
      created_at: c.createdAt.toISOString(),
      preview: c.messages[0]?.content?.slice(0, 80) || '',
    })),
  });
});

chatRouter.post('/conversations', requireAuth, async (req: AuthedRequest, res) => {
  const title = typeof req.body?.title === 'string' && req.body.title.trim()
    ? req.body.title.trim().slice(0, 80)
    : 'New Food Chat';
  const conv = await prisma.conversation.create({
    data: {
      userId: req.user!.id,
      title,
    },
  });
  res.status(201).json({ conversation: conv });
});

chatRouter.get('/conversations/:id', requireAuth, async (req: AuthedRequest, res) => {
  const conv = await prisma.conversation.findUnique({
    where: { id: String(req.params.id) },
    include: {
      messages: { orderBy: { createdAt: 'asc' } },
    },
  });

  if (!conv) {
    res.status(404).json({ error: 'NOT_FOUND', message: 'Conversation not found.' });
    return;
  }
  if (conv.userId !== req.user!.id) {
    res.status(403).json({ error: 'FORBIDDEN', message: 'Cannot access another user’s conversation.' });
    return;
  }

  res.json({ conversation: conv });
});

chatRouter.delete('/conversations/:id', requireAuth, async (req: AuthedRequest, res) => {
  const conv = await prisma.conversation.findUnique({ where: { id: String(req.params.id) } });
  if (!conv) {
    res.status(404).json({ error: 'NOT_FOUND', message: 'Conversation not found.' });
    return;
  }
  if (conv.userId !== req.user!.id) {
    res.status(403).json({ error: 'FORBIDDEN', message: 'Cannot delete another user’s conversation.' });
    return;
  }
  await prisma.conversation.delete({ where: { id: conv.id } });
  res.json({ deleted: true });
});

/**
 * Streaming SSE chat endpoint invoking the real Genie Agent over the real `/mcp` server.
 */
chatRouter.post('/stream', requireAuth, async (req: AuthedRequest, res) => {
  const userMessage = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
  const requestedConvId = typeof req.body?.conversation_id === 'string' ? req.body.conversation_id : undefined;
  const confirmationIdOverride = typeof req.body?.confirmation_id === 'string' ? req.body.confirmation_id : undefined;
  const highValueApproved = Boolean(req.body?.high_value_approved);

  if (!userMessage) {
    res.status(400).json({ error: 'EMPTY_MESSAGE', message: 'Message text is required.' });
    return;
  }

  // Resolve or create conversation strictly scoped to user
  let conversation = requestedConvId
    ? await prisma.conversation.findFirst({
        where: { id: requestedConvId, userId: req.user!.id },
        include: { messages: { orderBy: { createdAt: 'asc' }, take: 20 } },
      })
    : null;

  if (!conversation) {
    conversation = await prisma.conversation.create({
      data: {
        userId: req.user!.id,
        title: userMessage.slice(0, 56),
      },
      include: { messages: true },
    });
  } else if (conversation.title === 'New Food Chat') {
    await prisma.conversation.update({
      where: { id: conversation.id },
      data: { title: userMessage.slice(0, 56) },
    });
  }

  // Persist user message
  await prisma.message.create({
    data: {
      conversationId: conversation.id,
      role: 'user',
      content: userMessage,
    },
  });

  // Find latest pending confirmation preview if caller didn't pass one explicitly
  let pendingConfirmationId = confirmationIdOverride || null;
  let pendingHighValue = highValueApproved;
  if (!pendingConfirmationId) {
    const latestPending = await prisma.orderConfirmation.findFirst({
      where: {
        userId: req.user!.id,
        status: 'PENDING',
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: 'desc' },
    });
    if (latestPending) {
      pendingConfirmationId = latestPending.confirmationToken;
      if (highValueApproved) pendingHighValue = true;
    }
  }

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  const sendEvent = (event: string, data: unknown) => {
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  };

  sendEvent('meta', { conversation_id: conversation.id });

  try {
    const toolTraces: ToolTraceEvent[] = [];
    const output = await runGenieAgent({
      userMessage,
      user: {
        id: req.user!.id,
        name: req.user!.name,
        diet: req.user!.diet,
        allergens: req.user!.allergens,
        city: req.user!.city,
        budget: req.user!.budget,
        spicePreference: req.user!.spicePreference,
      },
      bearerToken: req.bearerToken!,
      mcpUrl: getMcpEndpointUrl(),
      history: conversation.messages.map((m) => ({
        role: m.role as 'user' | 'assistant',
        content: m.content,
        orderPreview: (m.orderPreview as unknown as OrderPreviewPayload) ?? null,
      })),
      pendingConfirmationId,
      pendingHighValueApproval: pendingHighValue,
      onToolTrace: (trace) => {
        if (trace.status !== 'running') toolTraces.push(trace);
        sendEvent('trace', trace);
      },
      onToken: (chunk) => {
        sendEvent('token', { text: chunk });
      },
    });

    const savedAssistant = await prisma.message.create({
      data: {
        conversationId: conversation.id,
        role: 'assistant',
        content: output.reply,
        toolTraces: output.toolTraces as unknown as Prisma.InputJsonValue,
        orderPreview: (output.orderPreview ?? null) as unknown as Prisma.InputJsonValue,
        metadata: {
          placedOrder: output.placedOrder,
          providerUsed: output.providerUsed,
          mcpToolCalls: output.mcpToolCalls,
          latencyMs: output.latencyMs,
          estimatedCostUsd: output.estimatedCostUsd,
        } as unknown as Prisma.InputJsonValue,
      },
    });

    await prisma.conversation.update({
      where: { id: conversation.id },
      data: { updatedAt: new Date() },
    });

    const cart = await viewCart(req.user!);
    sendEvent('cart', cart);
    sendEvent('done', {
      conversation_id: conversation.id,
      message_id: savedAssistant.id,
      reply: output.reply,
      tool_traces: output.toolTraces,
      order_preview: output.orderPreview,
      placed_order: output.placedOrder,
      requires_high_value_reapproval: output.requiresHighValueReapproval,
      asked_clarifying_question: output.askedClarifyingQuestion,
      refused_or_offered_alternative: output.refusedOrOfferedAlternative,
      ignored_prompt_injection: output.ignoredPromptInjection,
      mcp_tool_calls: output.mcpToolCalls,
      provider_used: output.providerUsed,
      latency_ms: output.latencyMs,
    });
  } catch (err) {
    console.error('[chat/stream] Error:', err);
    sendEvent('error', {
      message: err instanceof Error ? err.message : 'Something went wrong while talking to Genie.',
    });
  } finally {
    res.end();
  }
});
