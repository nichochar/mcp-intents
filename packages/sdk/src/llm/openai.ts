import OpenAI from "openai";
import type {
  ChatCompletionMessageParam,
  ChatCompletionTool,
} from "openai/resources/chat/completions.js";
import { LlmGenerateParams, LlmGenerateResult, LlmProvider, LlmToolCall } from "./types.js";

export interface OpenAiProviderOptions {
  apiKey?: string;
  model: string;
  defaultMaxTokens?: number;
}

export class OpenAiProvider implements LlmProvider {
  readonly providerName = "openai" as const;
  readonly model: string;
  private readonly client: OpenAI;
  private readonly defaultMaxTokens: number;

  constructor(options: OpenAiProviderOptions) {
    const apiKey = options.apiKey ?? process.env.OPENAI_API_KEY;
    if (!apiKey) {
      throw new Error("OPENAI_API_KEY is required to instantiate OpenAiProvider.");
    }
    this.model = options.model;
    this.defaultMaxTokens = options.defaultMaxTokens ?? 2048;
    this.client = new OpenAI({ apiKey });
  }

  async generate(params: LlmGenerateParams): Promise<LlmGenerateResult> {
    const start = Date.now();
    const messages: ChatCompletionMessageParam[] = params.messages.map((msg) => {
      if (msg.role === "system") {
        return { role: "system", content: msg.content };
      }
      if (msg.role === "user") {
        return { role: "user", content: msg.content };
      }
      if (msg.role === "tool") {
        return {
          role: "tool",
          tool_call_id: msg.toolCallId,
          content: msg.content,
        };
      }
      return {
        role: "assistant",
        content: msg.content || null,
        tool_calls: msg.toolCalls?.map((tc) => ({
          id: tc.id,
          type: "function" as const,
          function: {
            name: tc.name,
            arguments: JSON.stringify(tc.arguments),
          },
        })),
      };
    });

    const tools: ChatCompletionTool[] | undefined = params.tools?.map((t) => ({
      type: "function",
      function: {
        name: t.name,
        description: t.description,
        parameters: t.inputSchema,
      },
    }));

    const response = await this.client.chat.completions.create({
      model: this.model,
      messages,
      tools,
      temperature: params.temperature ?? 0,
      max_completion_tokens: params.maxTokens ?? this.defaultMaxTokens,
      response_format: params.jsonMode ? { type: "json_object" } : undefined,
    });

    const choice = response.choices[0];
    const message = choice?.message;
    const toolCalls: LlmToolCall[] = (message?.tool_calls ?? [])
      .filter((tc) => tc.type === "function")
      .map((tc) => {
        let parsed: Record<string, unknown> = {};
        try {
          parsed = JSON.parse(tc.function.arguments || "{}");
        } catch {
          parsed = {};
        }
        return {
          id: tc.id,
          name: tc.function.name,
          arguments: parsed,
        };
      });

    const inputTokens = response.usage?.prompt_tokens ?? 0;
    const outputTokens = response.usage?.completion_tokens ?? 0;

    return {
      text: message?.content ?? "",
      toolCalls,
      usage: {
        inputTokens,
        outputTokens,
        totalTokens: response.usage?.total_tokens ?? inputTokens + outputTokens,
      },
      latencyMs: Date.now() - start,
      stopReason:
        choice?.finish_reason === "tool_calls"
          ? "tool_use"
          : choice?.finish_reason === "length"
            ? "max_tokens"
            : "end_turn",
    };
  }
}
