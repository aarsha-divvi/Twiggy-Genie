import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';

export interface McpToolCallOutput {
  isError: boolean;
  data: Record<string, unknown>;
  rawText: string;
  durationMs: number;
}

/**
 * Real MCP client connecting to the remote Twiggy Genie `/mcp` endpoint
 * over Streamable HTTP with Bearer-token authentication.
 */
export class TwiggyMcpClient {
  private client: Client;
  private transport: StreamableHTTPClientTransport;
  private connected = false;

  constructor(
    private readonly mcpUrl: string,
    private readonly bearerToken: string,
  ) {
    this.client = new Client({
      name: 'twiggy-genie-agent',
      version: '1.0.0',
    });
    this.transport = new StreamableHTTPClientTransport(new URL(this.mcpUrl), {
      requestInit: {
        headers: {
          Authorization: `Bearer ${this.bearerToken}`,
        },
      },
    });
  }

  async connect(): Promise<void> {
    if (this.connected) return;
    await this.client.connect(this.transport);
    this.connected = true;
  }

  async listTools() {
    await this.connect();
    return this.client.listTools();
  }

  async callTool(name: string, args: Record<string, unknown> = {}): Promise<McpToolCallOutput> {
    await this.connect();
    const start = Date.now();
    const result = await this.client.callTool({ name, arguments: args });
    const durationMs = Date.now() - start;

    const textBlock = Array.isArray(result.content)
      ? result.content.find((c) => c.type === 'text')
      : undefined;
    const rawText = textBlock && 'text' in textBlock ? String(textBlock.text) : '{}';

    let data: Record<string, unknown> = {};
    try {
      data = JSON.parse(rawText);
    } catch {
      data = { raw: rawText };
    }

    return {
      isError: Boolean(result.isError),
      data,
      rawText,
      durationMs,
    };
  }

  async close(): Promise<void> {
    try {
      await this.client.close();
    } catch {
      // Ignore transport close errors
    }
    try {
      await this.transport.close();
    } catch {
      // Ignore transport close errors
    }
    this.connected = false;
  }
}
