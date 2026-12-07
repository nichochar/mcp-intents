import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { AnthropicProvider, OpenAiProvider, LlmProvider } from "@icp/sdk";
import { createSeededWikiStore } from "./seed.js";
import { createWikiGardenerServer } from "./gardener-wiki.js";

function maybeCreateLlmProvider(): LlmProvider | undefined {
  if (process.env.ANTHROPIC_API_KEY) {
    return new AnthropicProvider({
      model: process.env.ICP_GARDENER_MODEL ?? "claude-sonnet-4-5-20250929",
    });
  }
  if (process.env.OPENAI_API_KEY) {
    return new OpenAiProvider({
      model: process.env.ICP_GARDENER_MODEL ?? "gpt-4o",
    });
  }
  return undefined;
}

async function main() {
  const store = createSeededWikiStore();
  const llmProvider = maybeCreateLlmProvider();
  const { server } = createWikiGardenerServer(store, { llmProvider });
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error(
    `[mcp-intents] LumenCloud Company Brain Authority (Gardener) running over stdio (engine: ${llmProvider ? `${llmProvider.providerName}:${llmProvider.model}` : "deterministic-hybrid"})`,
  );
}

main().catch((err) => {
  console.error("[icp-gardener] Fatal error:", err);
  process.exit(1);
});
