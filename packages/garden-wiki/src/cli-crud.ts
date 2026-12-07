import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { createSeededWikiStore } from "./seed.js";
import { CrudWikiMcpServer } from "./crud-server.js";

async function main() {
  const store = createSeededWikiStore();
  const server = new CrudWikiMcpServer(store);
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("[crud-mcp] LumenCloud Company Brain CRUD MCP baseline running over stdio");
}

main().catch((err) => {
  console.error("[crud-mcp] Fatal error:", err);
  process.exit(1);
});
