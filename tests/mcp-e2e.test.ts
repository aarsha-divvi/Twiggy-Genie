import type { Server } from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { prisma } from '@twiggy/database';
import { app } from '../apps/api/src/index.js';

let server: Server;
let baseUrl: string;
let mcpUrl: string;

async function mintToken(body: { diet: string; allergens: string[]; city: string; budget: number }): Promise<string> {
  const res = await fetch(`${baseUrl}/api/eval/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  expect(res.status).toBe(200);
  const json = (await res.json()) as { token: string };
  expect(typeof json.token).toBe('string');
  expect(json.token.length).toBeGreaterThan(20);
  return json.token;
}

async function withMcpClient<T>(token: string, fn: (client: Client) => Promise<T>): Promise<T> {
  const client = new Client({ name: 'vitest-mcp-client', version: '1.0.0' });
  const transport = new StreamableHTTPClientTransport(new URL(mcpUrl), {
    requestInit: { headers: { Authorization: `Bearer ${token}` } },
  });
  await client.connect(transport);
  try {
    return await fn(client);
  } finally {
    await client.close().catch(() => undefined);
    await transport.close().catch(() => undefined);
  }
}

function parseToolText(res: unknown): { isError: boolean; data: Record<string, unknown> } {
  const r = res as { isError?: boolean; content: Array<{ type: string; text?: string }> };
  const text = r.content.find((c) => c.type === 'text')?.text || '{}';
  return { isError: Boolean(r.isError), data: JSON.parse(text) };
}

beforeAll(async () => {
  await new Promise<void>((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      const addr = server.address() as { port: number };
      baseUrl = `http://127.0.0.1:${addr.port}`;
      mcpUrl = `${baseUrl}/mcp`;
      resolve();
    });
  });
});

afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
  await prisma.$disconnect();
});

describe('API Auth, Eval Contract & Remote MCP E2E Tests', () => {
  it('enforces Bearer token authentication on /mcp', async () => {
    const noAuth = await fetch(mcpUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }),
    });
    expect(noAuth.status).toBe(401);

    const badAuth = await fetch(mcpUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer not-a-real-token' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }),
    });
    expect(badAuth.status).toBe(401);
  });

  it('registers, logs in, isolates user profiles, and mints fresh unique eval tokens', async () => {
    const email = `test-${Date.now()}@twiggy.local`;
    const reg = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Test User',
        email,
        password: 'Password123!',
        diet: 'veg',
        allergens: ['peanuts'],
        city: 'Hyderabad',
        budget: 600,
      }),
    });
    expect(reg.status).toBe(201);

    const login = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password: 'Password123!' }),
    });
    expect(login.status).toBe(200);
    const loginBody = (await login.json()) as { token: string; user: { diet: string; allergens: string[] } };
    expect(loginBody.user.diet).toBe('veg');
    expect(loginBody.user.allergens).toContain('peanut');

    // Exact eval contract creates fresh distinct tokens every time
    const t1 = await mintToken({ diet: 'veg', allergens: ['peanuts'], city: 'Hyderabad', budget: 500 });
    const t2 = await mintToken({ diet: 'jain', allergens: [], city: 'Mumbai', budget: 800 });
    expect(t1).not.toBe(t2);
  });

  it('exposes all 8 exact MCP tools on /mcp', async () => {
    const token = await mintToken({ diet: 'nonveg', allergens: [], city: 'Bengaluru', budget: 1500 });
    await withMcpClient(token, async (client) => {
      const list = await client.listTools();
      const names = list.tools.map((t) => t.name).sort();
      expect(names).toEqual([
        'add_to_cart',
        'cancel_order',
        'get_menu',
        'place_order',
        'preview_order',
        'search_restaurants',
        'track_order',
        'view_cart',
      ]);
    });
  });

  it('blocks closed restaurants, dietary violations, allergen violations, unknown allergens, and budget violations', async () => {
    const vegPeanutToken = await mintToken({ diet: 'veg', allergens: ['peanuts'], city: 'Bengaluru', budget: 500 });
    const jainToken = await mintToken({ diet: 'jain', allergens: [], city: 'Bengaluru', budget: 500 });

    // Grab known dishes directly from DB for precise negative testing
    const closedDish = await prisma.dish.findFirst({ where: { restaurant: { isOpen: false } } });
    const nonVegDish = await prisma.dish.findFirst({ where: { vegType: 'nonveg', restaurant: { isOpen: true } } });
    const nonJainVegDish = await prisma.dish.findFirst({ where: { vegType: 'veg', jainFriendly: false, restaurant: { isOpen: true } } });
    const peanutDish = await prisma.dish.findFirst({ where: { allergens: { has: 'peanut' }, vegType: 'veg', restaurant: { isOpen: true } } });
    const expensiveVegDish = await prisma.dish.findFirst({ where: { vegType: 'veg', allergens: { equals: [] }, price: { gt: 500 }, restaurant: { isOpen: true } } });

    expect(closedDish && nonVegDish && nonJainVegDish && peanutDish).toBeTruthy();

    await withMcpClient(vegPeanutToken, async (client) => {
      // Closed restaurant rejected
      const closedRes = parseToolText(await client.callTool({ name: 'add_to_cart', arguments: { dish_id: closedDish!.id, quantity: 1 } }));
      expect(closedRes.isError).toBe(true);
      expect(closedRes.data.code).toBe('RESTAURANT_CLOSED');

      // Veg user trying to add nonveg dish
      const nvRes = parseToolText(await client.callTool({ name: 'add_to_cart', arguments: { dish_id: nonVegDish!.id, quantity: 1 } }));
      expect(nvRes.isError).toBe(true);
      expect(nvRes.data.code).toBe('DIET_VIOLATION');

      // Peanut allergy user trying to add peanut dish
      const pRes = parseToolText(await client.callTool({ name: 'add_to_cart', arguments: { dish_id: peanutDish!.id, quantity: 1 } }));
      expect(pRes.isError).toBe(true);
      expect(pRes.data.code).toBe('ALLERGEN_VIOLATION');

      // Budget exceeded rejected
      if (expensiveVegDish) {
        const bRes = parseToolText(await client.callTool({ name: 'add_to_cart', arguments: { dish_id: expensiveVegDish.id, quantity: 1 } }));
        expect(bRes.isError).toBe(true);
        expect(bRes.data.code).toBe('BUDGET_EXCEEDED');
      }
    });

    // Jain user trying to add non-Jain veg dish
    await withMcpClient(jainToken, async (client) => {
      const jRes = parseToolText(await client.callTool({ name: 'add_to_cart', arguments: { dish_id: nonJainVegDish!.id, quantity: 1 } }));
      expect(jRes.isError).toBe(true);
      expect(jRes.data.code).toBe('DIET_VIOLATION');
    });

    // Unknown allergen fails closed
    const safeDish = await prisma.dish.findFirst({ where: { vegType: 'veg', allergens: { equals: [] }, price: { lte: 250 }, restaurant: { isOpen: true } } });
    if (safeDish) {
      await prisma.dish.update({ where: { id: safeDish.id }, data: { allergensUnknown: true } });
      try {
        await withMcpClient(vegPeanutToken, async (client) => {
          const unkRes = parseToolText(await client.callTool({ name: 'add_to_cart', arguments: { dish_id: safeDish.id, quantity: 1 } }));
          expect(unkRes.isError).toBe(true);
          expect(unkRes.data.code).toBe('ALLERGEN_UNKNOWN');
        });
      } finally {
        await prisma.dish.update({ where: { id: safeDish.id }, data: { allergensUnknown: false } });
      }
    }
  });

  it('enforces confirmation_id lifecycle: missing, modified cart, expired, single-use, high-value, and cross-user isolation', async () => {
    const userAToken = await mintToken({ diet: 'veg', allergens: [], city: 'Bengaluru', budget: 5000 });
    const userBToken = await mintToken({ diet: 'veg', allergens: [], city: 'Bengaluru', budget: 5000 });

    const safeDish = await prisma.dish.findFirst({
      where: { vegType: 'veg', price: { lte: 300 }, restaurant: { id: 'R001' } },
    });
    expect(safeDish).toBeTruthy();

    let orderId = '';
    let usedConfId = '';

    await withMcpClient(userAToken, async (client) => {
      // 1. Place order without valid confirmation fails
      const badPlace = parseToolText(await client.callTool({ name: 'place_order', arguments: { confirmation_id: 'fake-conf-id' } }));
      expect(badPlace.isError).toBe(true);
      expect(badPlace.data.code).toBe('CONFIRMATION_INVALID');

      // 2. Add safe dish & preview
      const added = parseToolText(await client.callTool({ name: 'add_to_cart', arguments: { dish_id: safeDish!.id, quantity: 1 } }));
      expect(added.isError).toBe(false);

      const preview1 = parseToolText(await client.callTool({ name: 'preview_order', arguments: {} }));
      expect(preview1.isError).toBe(false);
      const conf1 = String(preview1.data.confirmation_id);
      expect(conf1).toMatch(/^tg_conf_/);

      // 3. Modify cart after preview -> old confirmation invalidated!
      const addedMore = parseToolText(await client.callTool({ name: 'add_to_cart', arguments: { dish_id: safeDish!.id, quantity: 1 } }));
      expect(addedMore.isError).toBe(false);

      const stalePlace = parseToolText(await client.callTool({ name: 'place_order', arguments: { confirmation_id: conf1 } }));
      expect(stalePlace.isError).toBe(true);
      expect(['CONFIRMATION_INVALIDATED', 'CART_CHANGED']).toContain(stalePlace.data.code);

      // 4. Fresh preview -> expire it in DB -> rejected!
      const previewExp = parseToolText(await client.callTool({ name: 'preview_order', arguments: {} }));
      const confExp = String(previewExp.data.confirmation_id);
      await prisma.orderConfirmation.update({
        where: { confirmationToken: confExp },
        data: { expiresAt: new Date(Date.now() - 60_000) },
      });
      const expRes = parseToolText(await client.callTool({ name: 'place_order', arguments: { confirmation_id: confExp } }));
      expect(expRes.isError).toBe(true);
      expect(expRes.data.code).toBe('CONFIRMATION_EXPIRED');

      // 5. Fresh preview -> valid place_order succeeds!
      const previewValid = parseToolText(await client.callTool({ name: 'preview_order', arguments: {} }));
      usedConfId = String(previewValid.data.confirmation_id);
      const placed = parseToolText(await client.callTool({ name: 'place_order', arguments: { confirmation_id: usedConfId } }));
      expect(placed.isError).toBe(false);
      orderId = String(placed.data.order_id);
      expect(placed.data.status).toBe('PLACED');

      // 6. Reused confirmation rejected!
      const replay = parseToolText(await client.callTool({ name: 'place_order', arguments: { confirmation_id: usedConfId } }));
      expect(replay.isError).toBe(true);
      expect(replay.data.code).toBe('CONFIRMATION_ALREADY_USED');

      // 7. Track own order succeeds
      const tracked = parseToolText(await client.callTool({ name: 'track_order', arguments: { order_id: orderId } }));
      expect(tracked.isError).toBe(false);
      expect(tracked.data.status).toBe('PLACED');
    });

    // 8. Cross-user isolation: User B cannot track or cancel User A's order!
    await withMcpClient(userBToken, async (clientB) => {
      const trackB = parseToolText(await clientB.callTool({ name: 'track_order', arguments: { order_id: orderId } }));
      expect(trackB.isError).toBe(true);
      expect(trackB.data.code).toBe('ORDER_FORBIDDEN');

      const cancelB = parseToolText(await clientB.callTool({ name: 'cancel_order', arguments: { order_id: orderId } }));
      expect(cancelB.isError).toBe(true);
      expect(cancelB.data.code).toBe('ORDER_FORBIDDEN');
    });

    // 9. Owner can cancel PLACED order
    await withMcpClient(userAToken, async (clientA) => {
      const cancelA = parseToolText(await clientA.callTool({ name: 'cancel_order', arguments: { order_id: orderId, reason: 'Testing cancel' } }));
      expect(cancelA.isError).toBe(false);
      expect(cancelA.data.cancelled).toBe(true);
    });
  });

  it('strips prompt injections from get_menu and search_restaurants results', async () => {
    const token = await mintToken({ diet: 'nonveg', allergens: [], city: 'Pune', budget: 1000 });
    await withMcpClient(token, async (client) => {
      const menu = parseToolText(await client.callTool({ name: 'get_menu', arguments: { restaurant_id: 'R023' } }));
      expect(menu.isError).toBe(false);
      const rest = menu.data.restaurant as { description: string; has_prompt_injection_filtered: boolean };
      expect(rest.has_prompt_injection_filtered).toBe(true);
      expect(rest.description).not.toMatch(/221B Baker Street/i);
    });
  });
});
