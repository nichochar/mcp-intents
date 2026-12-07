import Anthropic from "@anthropic-ai/sdk";
import type {
  ContentBlockParam,
  MessageParam,
  Tool,
} from "@anthropic-ai/sdk/resources/messages.js";
import { LlmGenerateParams, LlmGenerateResult, LlmProvider, LlmToolCall } from "./types.js";

export interface AnthropicProviderOptions {
  apiKey?: string;
  model: string;
  defaultMaxTokens?: number;
}

export class AnthropicProvider implements LlmProvider {
  readonly providerName = "anthropic" as const;
  readonly model: string;
  private readonly client: Anthropic;
  private readonly defaultMaxTokens: number;

  constructor(options: AnthropicProviderOptions) {
    const apiKey = options.apiKey ?? process.env.ANTHROPIC_API_KEY;
    if (!apiKey) {
      throw new Error("ANTHROPIC_API_KEY is required to instantiate AnthropicProvider.");
    }
    this.model = options.model;
    this.defaultMaxTokens = options.defaultMaxTokens ?? 2048;
    this.client = new Anthropic({ apiKey });
  }

  async generate(params: LlmGenerateParams): Promise<LlmGenerateResult> {
    const start = Date.now();
    const systemParts: string[] = [];
    const messages: MessageParam[] = [];

    for (const msg of params.messages) {
      if (msg.role === "system") {
        systemParts.push(msg.content);
      } else if (msg.role === "user") {
        messages.push({ role: "user", content: msg.content });
      } else if (msg.role === "assistant") {
        const blocks: ContentBlockParam[] = [];
        if (msg.content) {
          blocks.push({ type: "text", text: msg.content });
        }
        for (const tc of msg.toolCalls ?? []) {
          blocks.push({
            type: "tool_use",
            id: tc.id,
            name: tc.name,
            input: tc.arguments,
          });
        }
        messages.push({
          role: "assistant",
          content: blocks.length > 0 ? blocks : msg.content,
        });
      } else if (msg.role === "tool") {
        const toolResultBlock: ContentBlockParam = {
          type: "tool_result",
          tool_use_id: msg.toolCallId,
          content: msg.content,
        };
        const prev = messages[messages.length - 1];
        if (prev && prev.role === "user" && Array.isArray(prev.content)) {
          prev.content.push(toolResultBlock);
        } else {
          messages.push({ role: "user", content: [toolResultBlock] });
        }
      }
    }

    const tools: Tool[] | undefined = params.tools?.map((t) => ({
      name: t.name,
      description: t.description,
      input_schema: t.inputSchema as Tool.InputSchema,
    }));

    const systemText =
      params.jsonMode
        ? [
            ...systemParts,
            "Respond strictly with valid JSON and no surrounding markdown fences.",
          ].join("\n\n")
        : systemParts.join("\n\n");

    const response = await this.client.messages.create({
      model: this.model,
      max_tokens: params.maxTokens ?? this.defaultMaxTokens,
      system: systemText || undefined,
      messages,
      tools,
    });

    const textParts: string[] = [];
    const toolCalls: LlmToolCall[] = [];

    for (const block of response.content) {
      if (block.type === "text") {
        textParts.push(block.text);
      } else if (block.type === "tool_use") {
        toolCalls.push({
          id: block.id,
          name: block.name,
          arguments: (block.input ?? {}) as Record<string, unknown>,
        });
      }
    }

    const inputTokens = response.usage.input_tokens;
    const outputTokens = response.usage.output_tokens;

    return {
      text: textParts.join("\n"),
      toolCalls,
      usage: {
        inputTokens,
        outputTokens,
        totalTokens: inputTokens + outputTokens,
      },
      latencyMs: Date.now() - start,
      stopReason:
        response.stop_reason === "tool_use"
          ? "tool_use"
          : response.stop_reason === "max_tokens"
            ? "max_tokens"
            : "end_turn",
    };
  }
}
