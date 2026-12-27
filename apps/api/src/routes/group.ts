import crypto from 'node:crypto';
import { Router } from 'express';
import { prisma } from '@twiggy/database';
import { requireAuth, type AuthedRequest } from '../middleware/auth.js';

export const groupRouter = Router();

// Bonus feature: Group ordering shared cart link
groupRouter.post('/', requireAuth, async (req: AuthedRequest, res) => {
  const title = typeof req.body?.title === 'string' && req.body.title.trim()
    ? req.body.title.trim().slice(0, 80)
    : `${req.user!.name}'s Group Order`;
  const shareCode = crypto.randomBytes(4).toString('hex').toUpperCase();
  const group = await prisma.groupCart.create({
    data: {
      shareCode,
      hostUserId: req.user!.id,
      title,
    },
  });
  res.status(201).json({ group });
});

groupRouter.get('/:shareCode', async (req, res) => {
  const group = await prisma.groupCart.findUnique({
    where: { shareCode: String(req.params.shareCode).toUpperCase() },
    include: {
      items: {
        include: { dish: { include: { restaurant: true } } },
        orderBy: { createdAt: 'asc' },
      },
    },
  });
  if (!group) {
    res.status(404).json({ error: 'GROUP_NOT_FOUND', message: 'Shared group cart not found.' });
    return;
  }
  const subtotal = group.items.reduce((sum, i) => sum + i.dish.price * i.quantity, 0);
  res.json({ group, subtotal });
});

groupRouter.post('/:shareCode/items', async (req, res) => {
  const { member_name, dish_id, quantity } = req.body ?? {};
  const group = await prisma.groupCart.findUnique({
    where: { shareCode: String(req.params.shareCode).toUpperCase() },
  });
  if (!group || group.isLocked) {
    res.status(400).json({ error: 'GROUP_CLOSED', message: 'Group order is closed or does not exist.' });
    return;
  }
  const dish = await prisma.dish.findUnique({ where: { id: String(dish_id || '') } });
  if (!dish) {
    res.status(404).json({ error: 'DISH_NOT_FOUND', message: 'Dish not found.' });
    return;
  }
  const item = await prisma.groupCartItem.create({
    data: {
      groupCartId: group.id,
      memberName: String(member_name || 'Guest').slice(0, 60),
      dishId: dish.id,
      quantity: Math.max(1, Math.min(20, Number(quantity) || 1)),
    },
    include: { dish: true },
  });
  res.status(201).json({ item });
});
