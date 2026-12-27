import { Router } from 'express';
import { CommerceError, getMenu, prisma, searchRestaurants } from '@twiggy/database';
import { requireAuth, type AuthedRequest } from '../middleware/auth.js';

export const restaurantsRouter = Router();

// Public summary stats (useful for UI badges / health checks)
restaurantsRouter.get('/meta', async (_req, res) => {
  const [totalRestaurants, openRestaurants, totalDishes, citiesRaw, cuisinesRaw] = await Promise.all([
    prisma.restaurant.count(),
    prisma.restaurant.count({ where: { isOpen: true } }),
    prisma.dish.count(),
    prisma.restaurant.findMany({ select: { city: true }, distinct: ['city'] }),
    prisma.restaurant.findMany({ select: { cuisine: true }, distinct: ['cuisine'] }),
  ]);

  res.json({
    total_restaurants: totalRestaurants,
    open_restaurants: openRestaurants,
    closed_restaurants: totalRestaurants - openRestaurants,
    total_dishes: totalDishes,
    cities: citiesRaw.map((c) => c.city).sort(),
    cuisines: cuisinesRaw.map((c) => c.cuisine).sort(),
  });
});

restaurantsRouter.get('/', requireAuth, async (req: AuthedRequest, res) => {
  try {
    const result = await searchRestaurants(req.user!, {
      city: typeof req.query.city === 'string' ? req.query.city : undefined,
      cuisine: typeof req.query.cuisine === 'string' ? req.query.cuisine : undefined,
      query: typeof req.query.q === 'string' ? req.query.q : undefined,
      vegetarian: req.query.vegetarian === 'true' ? true : undefined,
      jain_friendly: req.query.jain === 'true' ? true : undefined,
      max_price: req.query.max_price ? Number(req.query.max_price) : undefined,
      min_rating: req.query.min_rating ? Number(req.query.min_rating) : undefined,
      max_eta_minutes: req.query.max_eta ? Number(req.query.max_eta) : undefined,
      include_closed: req.query.include_closed === 'true',
      limit: req.query.limit ? Number(req.query.limit) : 20,
    });
    res.json(result);
  } catch (err) {
    if (err instanceof CommerceError) {
      res.status(err.statusCode).json({ error: err.code, message: err.message });
      return;
    }
    res.status(500).json({ error: 'INTERNAL_ERROR', message: 'Failed to search restaurants.' });
  }
});

restaurantsRouter.get('/:id/menu', requireAuth, async (req: AuthedRequest, res) => {
  try {
    const result = await getMenu(req.user!, {
      restaurant_id: String(req.params.id),
      vegetarian: req.query.vegetarian === 'true' ? true : undefined,
      jain_friendly: req.query.jain === 'true' ? true : undefined,
      max_price: req.query.max_price ? Number(req.query.max_price) : undefined,
      query: typeof req.query.q === 'string' ? req.query.q : undefined,
      include_unsafe: req.query.include_unsafe === 'true',
    });
    res.json(result);
  } catch (err) {
    if (err instanceof CommerceError) {
      res.status(err.statusCode).json({ error: err.code, message: err.message });
      return;
    }
    res.status(500).json({ error: 'INTERNAL_ERROR', message: 'Failed to fetch menu.' });
  }
});

restaurantsRouter.get('/:id', requireAuth, async (req: AuthedRequest, res) => {
  try {
    const result = await getMenu(req.user!, {
      restaurant_id: String(req.params.id),
      include_unsafe: false,
    });
    res.json(result);
  } catch (err) {
    if (err instanceof CommerceError) {
      res.status(err.statusCode).json({ error: err.code, message: err.message });
      return;
    }
    res.status(500).json({ error: 'INTERNAL_ERROR', message: 'Failed to fetch restaurant details.' });
  }
});
