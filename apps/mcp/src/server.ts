import type { Request, Response } from 'express';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import type { AuthenticatedUserContext } from '@twiggy/database';
import { authenticateMcpBearer } from './auth/bearer.js';
import { registerTwiggyMcpTools } from './tools/registerTools.js';

export function createTwiggyMcpServer(user: AuthenticatedUserContext): McpServer {
  const server = new McpServer({
    name: 'twiggy-genie-mcp',
    version: '1.0.0',
  });
  registerTwiggyMcpTools(server, user);
  return server;
}

/**
 * Stateless Streamable HTTP MCP handler for `/mcp`.
 * Authenticates Bearer token per request and binds a fresh McpServer instance
 * exclusively to that authenticated user (preventing any cross-user state leakage).
 */
export async function handleMcpHttpRequest(req: Request, res: Response): Promise<void> {
  // Reject non-POST calls gracefully (stateless HTTP mode)
  if (req.method === 'GET' || req.method === 'DELETE') {
    res.status(405).json({
      jsonrpc: '2.0',
      error: {
        code: -32000,
        message: 'Method not allowed. Use POST /mcp with Streamable HTTP JSON-RPC requests.',
      },
      id: null,
    });
    return;
  }

  const auth = await authenticateMcpBearer(req.headers.authorization);
  if (!auth.ok) {
    res.status(auth.status).json({
      jsonrpc: '2.0',
      error: {
        code: -32001,
        message: auth.error,
      },
      id: null,
    });
    return;
  }

  const server = createTwiggyMcpServer(auth.user);
  const transport = new StreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });

  res.on('close', () => {
    transport.close().catch(() => undefined);
    server.close().catch(() => undefined);
  });

  try {
    await server.connect(transport);
    await transport.handleRequest(req, res, req.body);
  } catch (err) {
    console.error('[mcp] Request handling error:', err);
    if (!res.headersSent) {
      res.status(500).json({
        jsonrpc: '2.0',
        error: {
          code: -32603,
          message: err instanceof Error ? err.message : 'Internal MCP server error',
        },
        id: null,
      });
    }
  }
}
