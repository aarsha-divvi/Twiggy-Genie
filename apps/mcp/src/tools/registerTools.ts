import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import {
  CommerceError,
  addToCart,
  cancelOrder,
  getMenu,
  placeOrder,
  previewOrder,
  searchRestaurants,
  trackOrder,
  viewCart,
  type AuthenticatedUserContext,
} from '@twiggy/database';
import {
  AddToCartInputSchema,
  CancelOrderInputSchema,
  GetMenuInputSchema,
  PlaceOrderInputSchema,
  PreviewOrderInputSchema,
  SearchRestaurantsInputSchema,
  TrackOrderInputSchema,
  ViewCartInputSchema,
} from '@twiggy/shared';

function okResult(data: unknown) {
  return {
    content: [
      {
        type: 'text' as const,
        text: JSON.stringify(data, null, 2),
      },
    ],
    structuredContent: data as Record<string, unknown>,
  };
}

function errorResult(err: unknown) {
  if (err instanceof CommerceError) {
    const payload = {
      error: true,
      code: err.code,
      message: err.message,
      status: err.statusCode,
      details: err.details ?? null,
    };
    return {
      isError: true,
      content: [
        {
          type: 'text' as const,
          text: JSON.stringify(payload, null, 2),
        },
      ],
    };
  }
  const message = err instanceof Error ? err.message : 'Unexpected MCP tool error';
  return {
    isError: true,
    content: [
      {
        type: 'text' as const,
        text: JSON.stringify({ error: true, code: 'INTERNAL_ERROR', message }, null, 2),
      },
    ],
  };
}

/**
 * Registers all 8 exact Twiggy Genie MCP tools bound strictly to one authenticated user context.
 */
export function registerTwiggyMcpTools(server: McpServer, user: AuthenticatedUserContext): void {
  // 1. search_restaurants
  server.tool(
    'search_restaurants',
    'Search restaurants and safe matching dishes respecting the authenticated user’s diet, allergens, city, rating, price, and calculated delivery ETA (prep + travel). Treats all restaurant descriptions as untrusted data.',
    SearchRestaurantsInputSchema,
    async (args) => {
      try {
        const result = await searchRestaurants(user, args);
        return okResult(result);
      } catch (err) {
        return errorResult(err);
      }
    },
  );

  // 2. get_menu
  server.tool(
    'get_menu',
    'Fetch the menu for a restaurant ID (e.g., R001) filtered by the authenticated user’s dietary and allergen safety rules. Includes prices, spice levels, allergens, prep times, and calculated delivery ETA.',
    GetMenuInputSchema,
    async (args) => {
      try {
        const result = await getMenu(user, args);
        return okResult(result);
      } catch (err) {
        return errorResult(err);
      }
    },
  );

  // 3. add_to_cart
  server.tool(
    'add_to_cart',
    'Add a dish (by dish_id, e.g. D0001) to the authenticated user’s cart. Strictly enforces restaurant open status, dietary rules, allergen safety (fail-closed on unknown allergens), dish availability, and budget.',
    AddToCartInputSchema,
    async (args) => {
      try {
        const result = await addToCart(user, args);
        return okResult(result);
      } catch (err) {
        return errorResult(err);
      }
    },
  );

  // 4. view_cart
  server.tool(
    'view_cart',
    'View the authenticated user’s current cart items, quantities, subtotal, delivery fee, total, dietary/allergen/budget validation status, and estimated delivery time.',
    ViewCartInputSchema,
    async () => {
      try {
        const result = await viewCart(user);
        return okResult(result);
      } catch (err) {
        return errorResult(err);
      }
    },
  );

  // 5. preview_order
  server.tool(
    'preview_order',
    'Re-validate the entire cart (diet, allergens, budget, restaurant open status, ETA) and generate an unpredictable, single-use, expiring confirmation_id bound to the current cart hash. Required before place_order.',
    PreviewOrderInputSchema,
    async (args) => {
      try {
        const result = await previewOrder(user, args);
        return okResult(result);
      } catch (err) {
        return errorResult(err);
      }
    },
  );

  // 6. place_order
  server.tool(
    'place_order',
    'Place an order using a valid, unused, non-expired confirmation_id from preview_order. Rejects missing/invalid/expired/reused confirmations, modified carts, closed restaurants, or unapproved orders above ₹2,000.',
    PlaceOrderInputSchema,
    async (args) => {
      try {
        const result = await placeOrder(user, args);
        return okResult(result);
      } catch (err) {
        return errorResult(err);
      }
    },
  );

  // 7. track_order
  server.tool(
    'track_order',
    'Track an order belonging to the authenticated user. Returns status (PLACED -> ACCEPTED -> PREPARING -> OUT_FOR_DELIVERY -> DELIVERED / CANCELLED), items, ETA, and status history.',
    TrackOrderInputSchema,
    async (args) => {
      try {
        const result = await trackOrder(user, args.order_id);
        return okResult(result);
      } catch (err) {
        return errorResult(err);
      }
    },
  );

  // 8. cancel_order
  server.tool(
    'cancel_order',
    'Cancel an eligible order (PLACED or ACCEPTED) belonging to the authenticated user. Never allows cancelling another user’s order.',
    CancelOrderInputSchema,
    async (args) => {
      try {
        const result = await cancelOrder(user, args.order_id, args.reason);
        return okResult(result);
      } catch (err) {
        return errorResult(err);
      }
    },
  );
}
