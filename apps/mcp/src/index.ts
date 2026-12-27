import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import { handleMcpHttpRequest } from './server.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });
dotenv.config();

const app = express();
const allowedOrigins = (process.env.CORS_ORIGINS || 'http://localhost:3000,http://127.0.0.1:3000')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes('*') || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(null, true); // Allow MCP remote desktop/inspector clients without browser origin match
      }
    },
    allowedHeaders: ['Content-Type', 'Authorization', 'Mcp-Session-Id', 'Accept'],
    exposedHeaders: ['Mcp-Session-Id'],
  }),
);
app.use(express.json({ limit: '2mb' }));

app.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'twiggy-genie-mcp',
    transport: 'streamable-http',
    endpoint: '/mcp',
    tools: [
      'search_restaurants',
      'get_menu',
      'add_to_cart',
      'view_cart',
      'preview_order',
      'place_order',
      'track_order',
      'cancel_order',
    ],
  });
});

app.all('/mcp', handleMcpHttpRequest);

const PORT = Number(process.env.MCP_PORT || 4001);
const isDirectRun = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[twiggy-mcp] Remote MCP server listening on http://localhost:${PORT}/mcp`);
  });
}

export { createTwiggyMcpServer, handleMcpHttpRequest } from './server.js';
export { authenticateMcpBearer } from './auth/bearer.js';
export { registerTwiggyMcpTools } from './tools/registerTools.js';
export { app };
