import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import { prisma } from '@twiggy/database';
import { handleMcpHttpRequest } from '@twiggy/mcp';
import { authRouter } from './routes/auth.js';
import { cartRouter } from './routes/cart.js';
import { chatRouter } from './routes/chat.js';
import { evalRouter } from './routes/eval.js';
import { groupRouter } from './routes/group.js';
import { ordersRouter } from './routes/orders.js';
import { restaurantsRouter } from './routes/restaurants.js';
import { startOrderSimulator, stopOrderSimulator } from './services/orderSimulator.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });
dotenv.config();

const app = express();

const allowedOrigins = (process.env.CORS_ORIGINS || 'http://localhost:3000,http://127.0.0.1:3000')
  .split(',')
  .map((o) => o.trim().replace(/\/+$/, ''))
  .filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      const normalized = origin?.replace(/\/+$/, '');
      if (!normalized || allowedOrigins.includes('*') || allowedOrigins.includes(normalized)) {
        callback(null, true);
      } else {
        callback(null, false);
      }
    },
    credentials: true,
    allowedHeaders: ['Content-Type', 'Authorization', 'Mcp-Session-Id', 'Accept'],
    exposedHeaders: ['Mcp-Session-Id'],
  }),
);

app.use(express.json({ limit: '2mb' }));

// Health check endpoints
app.get('/health', async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({
      status: 'ok',
      service: 'twiggy-genie-api',
      database: 'connected',
      mcp_endpoint: '/mcp',
      eval_token_endpoint: '/api/eval/token',
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    res.status(503).json({
      status: 'error',
      service: 'twiggy-genie-api',
      database: 'disconnected',
      message: err instanceof Error ? err.message : 'Database unreachable',
    });
  }
});

// Exact automated evaluation contract
app.use('/api/eval', evalRouter);

// Commerce & AI Chat REST APIs
app.use('/api/auth', authRouter);
app.use('/api/restaurants', restaurantsRouter);
app.use('/api/cart', cartRouter);
app.use('/api/orders', ordersRouter);
app.use('/api/chat', chatRouter);
app.use('/api/group', groupRouter);

// Mount real remote MCP Streamable HTTP endpoint directly on `/mcp`
// so both same-origin (`:4000/mcp`) and standalone (`:4001/mcp`) work seamlessly.
app.all('/mcp', handleMcpHttpRequest);

// Global error handler
app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('[api] Unhandled error:', err);
  if (!res.headersSent) {
    res.status(500).json({ error: 'INTERNAL_ERROR', message: 'An unexpected server error occurred.' });
  }
});

const PORT = Number(process.env.API_PORT || 4000);
const isDirectRun = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`[twiggy-api] Commerce API running on http://localhost:${PORT}`);
    console.log(`[twiggy-api] Eval token endpoint: POST http://localhost:${PORT}/api/eval/token`);
    console.log(`[twiggy-api] Remote MCP endpoint: POST http://localhost:${PORT}/mcp`);
    startOrderSimulator();
  });

  const shutdown = () => {
    stopOrderSimulator();
    server.close(() => {
      prisma.$disconnect().finally(() => process.exit(0));
    });
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

export { app };
