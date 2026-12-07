import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import type { Transport } from "@modelcontextprotocol/sdk/shared/transport.js";
import {
  ContextRequest,
  ContextResponse,
  ContextResponseSchema,
  IntentResolution,
  IntentResolutionSchema,
  MCP_INTENTS_BRIDGE_TOOLS,
  MCP_INTENTS_EXTENSION_ID,
  MCP_INTENTS_METHODS,
  MCP_INTENTS_VERSION,
  ProposeIntentRequest,
  RespondToIntentRequest,
} from "@icp/spec";

export type IntentTransportMode = "extension" | "bridge";

export interface IntentClientOptions {
  name?: string;
  version?: string;
  /**
   * When true, forces Layer 2 Day-1 Stock MCP 3-tool calls even if the server
   * advertises the native `org.mcpintents/intents` extension.
   */
  forceBridge?: boolean;
}

/**
 * Dual-layer MCP Intents Client (v0.2).
 * Automatically negotiates the native `org.mcpintents/intents` MCP extension
 * when supported and falls back to the Day-1 3-tool MCP bridge otherwise.
 * Caller identity rides on MCP transport auth (OAuth 2.1 / ext-auth).
 */
export class IntentClient {
  private readonly client: Client;
  private readonly forceBridge: boolean;
  private negotiatedMode: IntentTransportMode = "bridge";

  private constructor(options: IntentClientOptions = {}) {
    this.forceBridge = options.forceBridge ?? false;
    this.client = new Client(
      {
        name: options.name ?? "mcp-intents-client",
        version: options.version ?? "0.2.0",
      },
      {
        capabilities: this.forceBridge
          ? {}
          : {
              extensions: {
                [MCP_INTENTS_EXTENSION_ID]: {
                  version: MCP_INTENTS_VERSION,
                },
              },
            },
      },
    );
  }

  static async connect(
    transport: Transport,
    options?: IntentClientOptions,
  ): Promise<IntentClient> {
    const intentClient = new IntentClient(options);
    await intentClient.client.connect(transport);
    const serverCaps = intentClient.client.getServerCapabilities();
    const serverExt = serverCaps?.extensions?.[MCP_INTENTS_EXTENSION_ID] as
      | { version?: string }
      | undefined;
    const isCompatibleVersion = Boolean(
      serverExt && (!serverExt.version || serverExt.version.startsWith("0.2")),
    );
    const hasExtension = Boolean(!intentClient.forceBridge && isCompatibleVersion);
    intentClient.negotiatedMode = hasExtension ? "extension" : "bridge";
    return intentClient;
  }

  get mode(): IntentTransportMode {
    return this.negotiatedMode;
  }

  get instructions(): string | undefined {
    return this.client.getInstructions();
  }

  getRawMcpClient(): Client {
    return this.client;
  }

  async close(): Promise<void> {
    await this.client.close();
  }

  async getContext(req: ContextRequest): Promise<ContextResponse> {
    if (this.negotiatedMode === "extension") {
      return this.client.request(
        {
          method: MCP_INTENTS_METHODS.GET_CONTEXT,
          params: req,
        },
        ContextResponseSchema,
      );
    }

    const toolResult = await this.client.callTool({
      name: MCP_INTENTS_BRIDGE_TOOLS.GET_CONTEXT,
      arguments: req as unknown as Record<string, unknown>,
    });
    return ContextResponseSchema.parse(extractStructuredPayload(toolResult));
  }

  async proposeIntent(
    req: Omit<ProposeIntentRequest, "evidence"> & {
      evidence?: ProposeIntentRequest["evidence"];
    },
  ): Promise<IntentResolution> {
    const payload: ProposeIntentRequest = {
      evidence: [],
      ...req,
    };

    if (this.negotiatedMode === "extension") {
      return this.client.request(
        {
          method: MCP_INTENTS_METHODS.PROPOSE,
          params: payload,
        },
        IntentResolutionSchema,
      );
    }

    const toolResult = await this.client.callTool({
      name: MCP_INTENTS_BRIDGE_TOOLS.PROPOSE_INTENT,
      arguments: payload as unknown as Record<string, unknown>,
    });
    return IntentResolutionSchema.parse(extractStructuredPayload(toolResult));
  }

  async respondToIntent(req: RespondToIntentRequest): Promise<IntentResolution> {
    if (this.negotiatedMode === "extension") {
      return this.client.request(
        {
          method: MCP_INTENTS_METHODS.RESPOND,
          params: req,
        },
        IntentResolutionSchema,
      );
    }

    const toolResult = await this.client.callTool({
      name: MCP_INTENTS_BRIDGE_TOOLS.RESPOND_TO_INTENT,
      arguments: req as unknown as Record<string, unknown>,
    });
    return IntentResolutionSchema.parse(extractStructuredPayload(toolResult));
  }
}

function extractStructuredPayload(toolResult: unknown): unknown {
  const result = toolResult as {
    isError?: boolean;
    structuredContent?: Record<string, unknown>;
    content?: Array<{ type: string; text?: string }>;
  };

  if (result.isError) {
    const msg = result.content?.map((c) => c.text).filter(Boolean).join("\n") ?? "Tool error";
    throw new Error(msg);
  }

  if (result.structuredContent) {
    return result.structuredContent;
  }

  const textBlocks = (result.content ?? [])
    .filter((c) => c.type === "text" && typeof c.text === "string")
    .map((c) => c.text!);
  for (let i = textBlocks.length - 1; i >= 0; i -= 1) {
    try {
      return JSON.parse(textBlocks[i]);
    } catch {
      // continue looking for JSON block
    }
  }
  throw new Error("Unable to extract structured MCP Intents payload from MCP tool result.");
}
