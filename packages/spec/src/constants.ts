/**
 * Formal MCP Extension identifier following MCP SEP-2133 reverse-domain naming.
 * Designed to migrate cleanly to `io.modelcontextprotocol/intents` if adopted upstream.
 */
export const MCP_INTENTS_EXTENSION_ID = "org.mcpintents/intents" as const;

export const MCP_INTENTS_VERSION = "0.2" as const;

/**
 * Layer 1: Native MCP Extension JSON-RPC method names (3-primitive core).
 * Discovery uses `initialize.instructions` (and optional MCP Server Cards).
 * Async / long-running approvals delegate to MCP Tasks (`io.modelcontextprotocol/tasks`).
 */
export const MCP_INTENTS_METHODS = {
  GET_CONTEXT: "intents/get_context",
  PROPOSE: "intents/propose",
  RESPOND: "intents/respond",
} as const;

/**
 * Layer 2: Day-1 Stock MCP Bridge tool names.
 * Any existing MCP client can interact with an MCP Intents Authority (Gardener)
 * using only these 3 lean tools — no MCP Resources required.
 */
export const MCP_INTENTS_BRIDGE_TOOLS = {
  GET_CONTEXT: "get_context",
  PROPOSE_INTENT: "propose_intent",
  RESPOND_TO_INTENT: "respond_to_intent",
} as const;
