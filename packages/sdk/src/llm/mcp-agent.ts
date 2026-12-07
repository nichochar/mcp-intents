import type { Client } from "@modelcontextprotocol/sdk/client/index.js";
import {
  LlmMessage,
  LlmProvider,
  LlmToolDefinition,
  TokenUsage,
  addTokenUsage,
  estimateTokens,
  zeroTokenUsage,
} from "./types.js";

export interface McpToolTraceStep {
  turn: number;
  toolName: string;
  arguments: Record<string, unknown>;
  resultText: string;
  isError: boolean;
  durationMs: number;
}

export interface RunMcpAgentParams {
  provider: LlmProvider;
  mcpClient: Client;
  systemPrompt: string;
  userTask: string;
  maxTurns?: number;
}

export interface RunMcpAgentResult {
  finalText: string;
  toolTrace: McpToolTraceStep[];
  usage: TokenUsage;
  toolSchemaTokens: number;
  turns: number;
  totalLatencyMs: number;
}

/**
 * Runs any LlmProvider (Anthropic, OpenAI, or simulated) against any stock MCP
 * server (either CRUD MCP or an ICP Intent Authority via the Day-1 bridge), recording full
 * tool traces, tool-schema prompt overhead, latency, and token usage.
 */
export async function runMcpAgentLoop(
  params: RunMcpAgentParams,
): Promise<RunMcpAgentResult> {
  const start = Date.now();
  const maxTurns = params.maxTurns ?? 10;

  const listed = await params.mcpClient.listTools();
  const tools: LlmToolDefinition[] = listed.tools.map((t) => ({
    name: t.name,
    description: t.description ?? "",
    inputSchema: t.inputSchema as Record<string, unknown>,
  }));

  const serverInstructions = params.mcpClient.getInstructions();
  const combinedSystem = serverInstructions
    ? `${params.systemPrompt}\n\n---\nServer Instructions:\n${serverInstructions}`
    : params.systemPrompt;

  const toolSchemaTokens = estimateTokens(JSON.stringify(tools));

  const messages: LlmMessage[] = [
    { role: "system", content: combinedSystem },
    { role: "user", content: params.userTask },
  ];

  const toolTrace: McpToolTraceStep[] = [];
  let totalUsage = zeroTokenUsage();
  let finalText = "";
  let turns = 0;

  for (let turn = 1; turn <= maxTurns; turn += 1) {
    turns = turn;
    const response = await params.provider.generate({
      messages,
      tools,
      temperature: 0,
    });
    totalUsage = addTokenUsage(totalUsage, response.usage);

    messages.push({
      role: "assistant",
      content: response.text,
      toolCalls: response.toolCalls.length > 0 ? response.toolCalls : undefined,
    });

    if (response.toolCalls.length === 0) {
      finalText = response.text;
      break;
    }

    for (const tc of response.toolCalls) {
      const toolStart = Date.now();
      let resultText = "";
      let isError = false;

      try {
        const res = await params.mcpClient.callTool({
          name: tc.name,
          arguments: tc.arguments,
        });
        isError = Boolean((res as { isError?: boolean }).isError);
        const content = (res as { content?: Array<{ type: string; text?: string }> }).content ?? [];
        resultText = content
          .filter((c) => c.type === "text" && typeof c.text === "string")
          .map((c) => c.text!)
          .join("\n");
      } catch (err) {
        isError = true;
        resultText = `Error invoking tool ${tc.name}: ${err instanceof Error ? err.message : String(err)}`;
      }

      toolTrace.push({
        turn,
        toolName: tc.name,
        arguments: tc.arguments,
        resultText,
        isError,
        durationMs: Date.now() - toolStart,
      });

      messages.push({
        role: "tool",
        toolCallId: tc.id,
        name: tc.name,
        content: resultText,
      });
    }
  }

  return {
    finalText,
    toolTrace,
    usage: totalUsage,
    toolSchemaTokens,
    turns,
    totalLatencyMs: Date.now() - start,
  };
}
