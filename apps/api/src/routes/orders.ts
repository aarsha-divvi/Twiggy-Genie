import { Router } from 'express';
import {
  CommerceError,
  cancelOrder,
  listUserOrders,
  placeOrder,
  trackOrder,
} from '@twiggy/database';
import { requireAuth, type AuthedRequest } from '../middleware/auth.js';
import { advanceActiveOrders, orderEvents } from '../services/orderSimulator.js';

export const ordersRouter = Router();

ordersRouter.get('/', requireAuth, async (req: AuthedRequest, res) => {
  try {
    const orders = await listUserOrders(req.user!.id);
    res.json({ orders });
  } catch (err) {
    res.status(500).json({ error: 'ORDERS_ERROR', message: 'Failed to load orders.' });
  }
});

ordersRouter.post('/', requireAuth, async (req: AuthedRequest, res) => {
  try {
    const { confirmation_id, high_value_approved } = req.body ?? {};
    const order = await placeOrder(req.user!, {
      confirmation_id: String(confirmation_id || ''),
      high_value_approved: Boolean(high_value_approved),
    });
    orderEvents.emit(`user:${req.user!.id}`, {
      order_id: order.order_id,
      order_number: order.order_number,
      status: order.status,
      note: 'Order placed!',
      timestamp: new Date().toISOString(),
    });
    res.status(201).json(order);
  } catch (err) {
    if (err instanceof CommerceError) {
      res.status(err.statusCode).json({ error: err.code, message: err.message, details: err.details });
      return;
    }
    res.status(500).json({ error: 'ORDER_ERROR', message: 'Failed to place order.' });
  }
});

// Live SSE stream for user's order updates
ordersRouter.get('/stream', requireAuth, (req: AuthedRequest, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  const userId = req.user!.id;
  const handler = (event: unknown) => {
    res.write(`data: ${JSON.stringify(event)}\n\n`);
  };
  orderEvents.on(`user:${userId}`, handler);

  const ping = setInterval(() => res.write(': ping\n\n'), 15000);
  req.on('close', () => {
    clearInterval(ping);
    orderEvents.off(`user:${userId}`, handler);
  });
});

ordersRouter.get('/:id', requireAuth, async (req: AuthedRequest, res) => {
  try {
    const order = await trackOrder(req.user!, String(req.params.id));
    res.json(order);
  } catch (err) {
    if (err instanceof CommerceError) {
      res.status(err.statusCode).json({ error: err.code, message: err.message });
      return;
    }
    res.status(500).json({ error: 'ORDER_ERROR', message: 'Failed to fetch order.' });
  }
});

ordersRouter.get('/:id/stream', requireAuth, async (req: AuthedRequest, res) => {
  try {
    const initial = await trackOrder(req.user!, String(req.params.id));
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();
    res.write(`data: ${JSON.stringify({ type: 'snapshot', order: initial })}\n\n`);

    const handler = (event: unknown) => {
      res.write(`data: ${JSON.stringify({ type: 'update', ...((event as object) || {}) })}\n\n`);
    };
    orderEvents.on(`order:${initial.order_id}`, handler);
    const ping = setInterval(() => res.write(': ping\n\n'), 15000);
    req.on('close', () => {
      clearInterval(ping);
      orderEvents.off(`order:${initial.order_id}`, handler);
    });
  } catch (err) {
    if (err instanceof CommerceError) {
      res.status(err.statusCode).json({ error: err.code, message: err.message });
      return;
    }
    res.status(500).json({ error: 'STREAM_ERROR', message: 'Failed to start order stream.' });
  }
});

ordersRouter.post('/:id/cancel', requireAuth, async (req: AuthedRequest, res) => {
  try {
    const result = await cancelOrder(
      req.user!,
      String(req.params.id),
      typeof req.body?.reason === 'string' ? req.body.reason : undefined,
    );
    res.json(result);
  } catch (err) {
    if (err instanceof CommerceError) {
      res.status(err.statusCode).json({ error: err.code, message: err.message });
      return;
    }
    res.status(500).json({ error: 'ORDER_ERROR', message: 'Failed to cancel order.' });
  }
});

// Trigger one simulator tick on demand (for live demos & automated lifecycle tests)
ordersRouter.post('/simulator/advance', requireAuth, async (_req, res) => {
  const advanced = await advanceActiveOrders();
  res.json({ advanced });
});
