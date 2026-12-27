import { Router } from 'express';
import {
  CommerceError,
  addToCart,
  clearCart,
  previewOrder,
  updateCartItemQuantity,
  viewCart,
} from '@twiggy/database';
import { requireAuth, type AuthedRequest } from '../middleware/auth.js';

export const cartRouter = Router();

cartRouter.get('/', requireAuth, async (req: AuthedRequest, res) => {
  try {
    const cart = await viewCart(req.user!);
    res.json(cart);
  } catch (err) {
    res.status(500).json({ error: 'CART_ERROR', message: err instanceof Error ? err.message : 'Unable to load cart.' });
  }
});

cartRouter.post('/items', requireAuth, async (req: AuthedRequest, res) => {
  try {
    const { dish_id, quantity, max_budget, allow_over_budget_override } = req.body ?? {};
    const result = await addToCart(req.user!, {
      dish_id: String(dish_id || ''),
      quantity: quantity !== undefined ? Number(quantity) : 1,
      max_budget: max_budget !== undefined ? Number(max_budget) : undefined,
      allow_over_budget_override: Boolean(allow_over_budget_override),
    });
    res.status(200).json(result);
  } catch (err) {
    if (err instanceof CommerceError) {
      res.status(err.statusCode).json({ error: err.code, message: err.message, details: err.details });
      return;
    }
    res.status(500).json({ error: 'CART_ERROR', message: 'Failed to add item to cart.' });
  }
});

cartRouter.patch('/items/:dishId', requireAuth, async (req: AuthedRequest, res) => {
  try {
    const quantity = Number(req.body?.quantity);
    const cart = await updateCartItemQuantity(req.user!, String(req.params.dishId), quantity, {
      allow_over_budget_override: Boolean(req.body?.allow_over_budget_override),
    });
    res.json({ cart });
  } catch (err) {
    if (err instanceof CommerceError) {
      res.status(err.statusCode).json({ error: err.code, message: err.message, details: err.details });
      return;
    }
    res.status(500).json({ error: 'CART_ERROR', message: 'Failed to update cart item.' });
  }
});

cartRouter.delete('/items/:dishId', requireAuth, async (req: AuthedRequest, res) => {
  try {
    const cart = await updateCartItemQuantity(req.user!, String(req.params.dishId), 0);
    res.json({ cart });
  } catch (err) {
    if (err instanceof CommerceError) {
      res.status(err.statusCode).json({ error: err.code, message: err.message });
      return;
    }
    res.status(500).json({ error: 'CART_ERROR', message: 'Failed to remove item.' });
  }
});

cartRouter.delete('/', requireAuth, async (req: AuthedRequest, res) => {
  try {
    const cart = await clearCart(req.user!);
    res.json({ cart });
  } catch (err) {
    res.status(500).json({ error: 'CART_ERROR', message: 'Failed to clear cart.' });
  }
});

cartRouter.post('/preview', requireAuth, async (req: AuthedRequest, res) => {
  try {
    const preview = await previewOrder(req.user!, {
      max_budget: req.body?.max_budget !== undefined ? Number(req.body.max_budget) : undefined,
      delivery_note: typeof req.body?.delivery_note === 'string' ? req.body.delivery_note : undefined,
    });
    res.json(preview);
  } catch (err) {
    if (err instanceof CommerceError) {
      res.status(err.statusCode).json({ error: err.code, message: err.message, details: err.details });
      return;
    }
    res.status(500).json({ error: 'PREVIEW_ERROR', message: 'Failed to preview order.' });
  }
});
