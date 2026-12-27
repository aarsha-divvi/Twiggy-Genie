import { EventEmitter } from 'node:events';
import { ORDER_LIFECYCLE, type OrderStatus } from '@twiggy/shared';
import { prisma } from '@twiggy/database';

export const orderEvents = new EventEmitter();
orderEvents.setMaxListeners(100);

const STATUS_NOTES: Record<OrderStatus, string> = {
  PLACED: 'Order received by Twiggy Genie.',
  ACCEPTED: 'Restaurant accepted your order.',
  PREPARING: 'Chef is preparing your dishes fresh.',
  OUT_FOR_DELIVERY: 'Delivery partner picked up your order and is on the way.',
  DELIVERED: 'Order delivered! Enjoy your meal.',
  CANCELLED: 'Order cancelled.',
};

let simulatorTimer: NodeJS.Timeout | null = null;

/**
 * Advances active non-terminal orders along:
 * PLACED -> ACCEPTED -> PREPARING -> OUT_FOR_DELIVERY -> DELIVERED
 * Emits live updates for SSE order-tracking streams.
 */
export async function advanceActiveOrders(): Promise<number> {
  const activeOrders = await prisma.order.findMany({
    where: {
      status: { in: ['PLACED', 'ACCEPTED', 'PREPARING', 'OUT_FOR_DELIVERY'] },
    },
    take: 50,
  });

  let advanced = 0;
  for (const order of activeOrders) {
    const idx = ORDER_LIFECYCLE.indexOf(order.status as OrderStatus);
    if (idx < 0 || idx >= ORDER_LIFECYCLE.length - 1) continue;

    const nextStatus = ORDER_LIFECYCLE[idx + 1];
    const updated = await prisma.$transaction(async (tx) => {
      const res = await tx.order.update({
        where: { id: order.id },
        data: { status: nextStatus },
      });
      await tx.orderStatusHistory.create({
        data: {
          orderId: order.id,
          status: nextStatus,
          note: STATUS_NOTES[nextStatus],
        },
      });
      return res;
    });

    advanced++;
    orderEvents.emit(`order:${updated.id}`, {
      order_id: updated.id,
      order_number: updated.orderNumber,
      user_id: updated.userId,
      status: nextStatus,
      note: STATUS_NOTES[nextStatus],
      timestamp: new Date().toISOString(),
    });
    orderEvents.emit(`user:${updated.userId}`, {
      order_id: updated.id,
      order_number: updated.orderNumber,
      status: nextStatus,
      note: STATUS_NOTES[nextStatus],
      timestamp: new Date().toISOString(),
    });
  }

  return advanced;
}

export function startOrderSimulator(): void {
  const intervalMs = Number(process.env.ORDER_SIMULATOR_STEP_MS ?? 15000);
  if (!Number.isFinite(intervalMs) || intervalMs <= 0) {
    console.log('[order-simulator] Disabled (ORDER_SIMULATOR_STEP_MS=0)');
    return;
  }
  if (simulatorTimer) return;

  simulatorTimer = setInterval(() => {
    advanceActiveOrders().catch((err) => {
      console.error('[order-simulator] Tick error:', err);
    });
  }, intervalMs);
  simulatorTimer.unref();
  console.log(`[order-simulator] Running every ${intervalMs}ms`);
}

export function stopOrderSimulator(): void {
  if (simulatorTimer) {
    clearInterval(simulatorTimer);
    simulatorTimer = null;
  }
}
