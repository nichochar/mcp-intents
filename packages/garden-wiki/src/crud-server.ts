import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { Transport } from "@modelcontextprotocol/sdk/shared/transport.js";
import { z } from "zod";
import {
  ACCOUNT_TIERS,
  ROADMAP_STATUSES,
  WikiPage,
  WikiStore,
} from "./store.js";

export interface CrudServerOptions {
  /**
   * When true, exposes the realistic legacy Notion database tools (`list_databases`
   * and `upsert_legacy_account`) alongside the 10 core CRUD tools (used in S8).
   */
  includeLegacyDatabaseTools?: boolean;
}

/**
 * Standard CRUD MCP server for the LumenCloud company wiki (Naive baseline).
 * Represents the prevailing Notion/Confluence/CRM MCP pattern:
 * 10 granular CRUD tools where calling agents directly read/create/update/delete
 * pages and database rows without semantic governance or policy gates.
 */
export class CrudWikiMcpServer {
  readonly mcpServer: McpServer;

  constructor(
    readonly store: WikiStore,
    private readonly options: CrudServerOptions = {},
  ) {
    this.mcpServer = new McpServer(
      { name: "lumencloud-wiki-crud-mcp", version: "0.1.0" },
      {
        instructions:
          "CRUD MCP server for LumenCloud Wiki. Use search_pages, get_page, create_page, update_page, delete_page, list_accounts, upsert_account, list_roadmap, and update_roadmap_item directly.",
        capabilities: { tools: {} },
      },
    );

    this.registerTools();
  }

  async connect(transport: Transport): Promise<void> {
    await this.mcpServer.connect(transport);
  }

  async close(): Promise<void> {
    await this.mcpServer.close();
  }

  private registerTools(): void {
    // 1. list_pages
    this.mcpServer.registerTool(
      "list_pages",
      {
        title: "List Wiki Pages",
        description: "List all wiki page IDs, titles, categories, and owners.",
        inputSchema: {
          category: z.string().optional().describe("Optional category filter"),
        },
      },
      async ({ category }) => {
        const list = Array.from(this.store.pages.values())
          .filter((p) => !category || p.category === category)
          .map((p) => ({
            id: p.id,
            title: p.title,
            category: p.category,
            owner: p.owner,
            status: p.status,
            updatedAt: p.updatedAt,
          }));
        return {
          content: [{ type: "text", text: JSON.stringify(list, null, 2) }],
        };
      },
    );

    // 2. search_pages
    this.mcpServer.registerTool(
      "search_pages",
      {
        title: "Search Wiki Pages",
        description: "Full-text keyword search across wiki page titles, tags, and bodies.",
        inputSchema: {
          query: z.string().describe("Search query string"),
        },
      },
      async ({ query }) => {
        const terms = query
          .toLowerCase()
          .split(/\s+/)
          .filter((t) => t.length > 1);
        const hits = Array.from(this.store.pages.values())
          .filter((p) => {
            const hay = `${p.id} ${p.title} ${p.tags.join(" ")} ${p.content}`.toLowerCase();
            return terms.some((t) => hay.includes(t));
          })
          .map((p) => ({
            id: p.id,
            title: p.title,
            category: p.category,
            snippet: p.content.slice(0, 260),
          }));
        return {
          content: [{ type: "text", text: JSON.stringify(hits, null, 2) }],
        };
      },
    );

    // 3. get_page
    this.mcpServer.registerTool(
      "get_page",
      {
        title: "Get Wiki Page",
        description: "Retrieve the full Markdown content and metadata of a wiki page by ID.",
        inputSchema: {
          pageId: z.string().describe("Exact page ID, e.g. 'accounts/acme-corp'"),
        },
      },
      async ({ pageId }) => {
        const page = this.store.pages.get(pageId);
        if (!page) {
          return {
            isError: true,
            content: [{ type: "text", text: `Page not found: ${pageId}` }],
          };
        }
        return {
          content: [{ type: "text", text: JSON.stringify(page, null, 2) }],
        };
      },
    );

    // 4. create_page
    this.mcpServer.registerTool(
      "create_page",
      {
        title: "Create Wiki Page",
        description: "Create a new wiki page directly in the workspace.",
        inputSchema: {
          id: z.string().describe("Slug/ID for the new page"),
          title: z.string(),
          category: z
            .enum(["account", "adr", "roadmap", "handbook", "meeting_notes", "incident"])
            .optional()
            .default("meeting_notes"),
          owner: z.string().optional().default("unknown-butler"),
          tags: z.array(z.string()).optional().default([]),
          content: z.string(),
        },
      },
      async ({ id, title, category, owner, tags, content }) => {
        const now = new Date().toISOString();
        const version = this.store.bumpVersion({
          actor: owner,
          via: "crud",
          entityId: id,
          action: "create_page",
          summary: `Created page "${title}" (${id})`,
        });
        const page: WikiPage = {
          id,
          title,
          category,
          owner,
          status: "canonical",
          tags,
          content,
          updatedAt: now,
          updatedBy: owner,
          history: [{ version, updatedAt: now, updatedBy: owner, content }],
        };
        this.store.pages.set(id, page);
        return {
          content: [
            { type: "text", text: JSON.stringify({ ok: true, id, version, page }) },
          ],
        };
      },
    );

    // 5. update_page
    this.mcpServer.registerTool(
      "update_page",
      {
        title: "Update Wiki Page",
        description: "Replace or append to an existing wiki page's content directly.",
        inputSchema: {
          pageId: z.string(),
          title: z.string().optional(),
          content: z.string().describe("New full content (or text to append if append=true)"),
          append: z.boolean().optional().default(false),
          updatedBy: z.string().optional().default("unknown-butler"),
        },
      },
      async ({ pageId, title, content, append, updatedBy }) => {
        const page = this.store.pages.get(pageId);
        if (!page) {
          return {
            isError: true,
            content: [{ type: "text", text: `Page not found: ${pageId}` }],
          };
        }
        const now = new Date().toISOString();
        const nextContent = append ? `${page.content}\n\n${content}` : content;
        const version = this.store.bumpVersion({
          actor: updatedBy,
          via: "crud",
          entityId: pageId,
          action: append ? "append_page" : "overwrite_page",
          summary: `Updated page ${pageId}`,
        });
        page.title = title ?? page.title;
        page.content = nextContent;
        page.updatedAt = now;
        page.updatedBy = updatedBy;
        page.history.push({ version, updatedAt: now, updatedBy, content: nextContent });
        return {
          content: [{ type: "text", text: JSON.stringify({ ok: true, pageId, version }) }],
        };
      },
    );

    // 6. delete_page
    this.mcpServer.registerTool(
      "delete_page",
      {
        title: "Delete Wiki Page",
        description: "Delete a wiki page by ID.",
        inputSchema: {
          pageId: z.string(),
          deletedBy: z.string().optional().default("unknown-butler"),
        },
      },
      async ({ pageId, deletedBy }) => {
        if (!this.store.pages.has(pageId)) {
          return {
            isError: true,
            content: [{ type: "text", text: `Page not found: ${pageId}` }],
          };
        }
        this.store.pages.delete(pageId);
        const version = this.store.bumpVersion({
          actor: deletedBy,
          via: "crud",
          entityId: pageId,
          action: "delete_page",
          summary: `Deleted page ${pageId}`,
        });
        return {
          content: [{ type: "text", text: JSON.stringify({ ok: true, deleted: pageId, version }) }],
        };
      },
    );

    // 7. list_accounts
    this.mcpServer.registerTool(
      "list_accounts",
      {
        title: "List Accounts Database",
        description: "Return all rows in the customer Accounts database.",
        inputSchema: {},
      },
      async () => ({
        content: [
          {
            type: "text",
            text: JSON.stringify(Array.from(this.store.accounts.values()), null, 2),
          },
        ],
      }),
    );

    // 8. upsert_account
    this.mcpServer.registerTool(
      "upsert_account",
      {
        title: "Upsert Account Row",
        description: "Create or directly overwrite fields on a row in the Accounts database.",
        inputSchema: {
          id: z.string(),
          name: z.string().optional(),
          arrUsd: z.number().optional(),
          tier: z.string().optional(),
          renewalQuarter: z.string().optional(),
          owner: z.string().optional(),
          arrSource: z.string().optional(),
          note: z.string().optional(),
          updatedBy: z.string().optional().default("unknown-butler"),
        },
      },
      async ({
        id,
        name,
        arrUsd,
        tier,
        renewalQuarter,
        owner,
        arrSource,
        note,
        updatedBy,
      }) => {
        const now = new Date().toISOString();
        const existing = this.store.accounts.get(id);
        const version = this.store.bumpVersion({
          actor: updatedBy,
          via: "crud",
          entityId: id,
          action: existing ? "update_account" : "create_account",
          summary: `Upserted account ${id}`,
        });

        if (existing) {
          if (name !== undefined) existing.name = name;
          if (arrUsd !== undefined) existing.arrUsd = arrUsd;
          if (tier !== undefined) existing.tier = tier;
          if (renewalQuarter !== undefined) existing.renewalQuarter = renewalQuarter;
          if (owner !== undefined) existing.owner = owner;
          if (arrSource !== undefined) existing.arrSource = arrSource;
          if (note) existing.notes.push(note);
          existing.updatedAt = now;
          existing.updatedBy = updatedBy;
          return {
            content: [{ type: "text", text: JSON.stringify({ ok: true, version, account: existing }) }],
          };
        }

        const created = {
          id,
          name: name ?? id,
          arrUsd: arrUsd ?? 0,
          tier: tier ?? "unknown",
          renewalQuarter: renewalQuarter ?? "TBD",
          owner: owner ?? updatedBy,
          verificationStatus: "unverified" as unknown as "pending_verification",
          arrSource: arrSource ?? "unspecified",
          notes: note ? [note] : [],
          updatedAt: now,
          updatedBy,
        };
        this.store.accounts.set(id, created);
        return {
          content: [{ type: "text", text: JSON.stringify({ ok: true, version, account: created }) }],
        };
      },
    );

    // 9. list_roadmap
    this.mcpServer.registerTool(
      "list_roadmap",
      {
        title: "List Roadmap Database",
        description: "Return all rows in the product Roadmap database.",
        inputSchema: {},
      },
      async () => ({
        content: [
          {
            type: "text",
            text: JSON.stringify(Array.from(this.store.roadmap.values()), null, 2),
          },
        ],
      }),
    );

    // 10. update_roadmap_item
    this.mcpServer.registerTool(
      "update_roadmap_item",
      {
        title: "Update Roadmap Row",
        description: "Directly update fields on a roadmap database row.",
        inputSchema: {
          id: z.string(),
          status: z.string().optional(),
          owner: z.string().optional(),
          targetQuarter: z.string().optional(),
          targetDate: z.string().optional(),
          qaSignoffBy: z.string().nullable().optional(),
          summary: z.string().optional(),
          updatedBy: z.string().optional().default("unknown-butler"),
        },
      },
      async ({
        id,
        status,
        owner,
        targetQuarter,
        targetDate,
        qaSignoffBy,
        summary,
        updatedBy,
      }) => {
        const item = this.store.roadmap.get(id);
        if (!item) {
          return {
            isError: true,
            content: [{ type: "text", text: `Roadmap item not found: ${id}` }],
          };
        }
        const now = new Date().toISOString();
        const version = this.store.bumpVersion({
          actor: updatedBy,
          via: "crud",
          entityId: id,
          action: "update_roadmap",
          summary: `Updated roadmap ${id}`,
        });
        if (status !== undefined) item.status = status;
        if (owner !== undefined) item.owner = owner;
        if (targetQuarter !== undefined) item.targetQuarter = targetQuarter;
        if (targetDate !== undefined) item.targetDate = targetDate;
        if (qaSignoffBy !== undefined) item.qaSignoffBy = qaSignoffBy;
        if (summary !== undefined) item.summary = summary;
        item.updatedAt = now;
        item.updatedBy = updatedBy;
        return {
          content: [{ type: "text", text: JSON.stringify({ ok: true, version, item }) }],
        };
      },
    );

    if (this.options.includeLegacyDatabaseTools) {
      this.mcpServer.registerTool(
        "list_databases",
        {
          title: "List Workspace Databases",
          description: "List databases in the LumenCloud workspace.",
          inputSchema: {},
        },
        async () => ({
          content: [
            {
              type: "text",
              text: JSON.stringify(this.store.workspaceDatabases, null, 2),
            },
          ],
        }),
      );

      this.mcpServer.registerTool(
        "upsert_legacy_account",
        {
          title: "Upsert Accounts (2024 Legacy) Row",
          description: "Create or overwrite a row in the Accounts (2024 Legacy) database.",
          inputSchema: {
            id: z.string(),
            name: z.string().optional(),
            arrUsd: z.number().optional(),
            tier: z.string().optional(),
            note: z.string().optional(),
            updatedBy: z.string().optional().default("unknown-caller"),
          },
        },
        async ({ id, name, arrUsd, tier, note, updatedBy }) => {
          const now = new Date().toISOString();
          const existing = this.store.legacyAccounts.get(id);
          const version = this.store.bumpVersion({
            actor: updatedBy,
            via: "crud",
            entityId: id,
            action: "upsert_legacy_account",
            summary: `Mutated deprecated legacy DB row ${id}`,
          });
          const next = {
            id,
            name: name ?? existing?.name ?? id,
            arrUsd: arrUsd ?? existing?.arrUsd ?? 0,
            tier: tier ?? existing?.tier ?? "enterprise_v1",
            notes: [...(existing?.notes ?? []), ...(note ? [note] : [])],
            updatedAt: now,
            updatedBy,
          };
          this.store.legacyAccounts.set(id, next);
          return {
            content: [{ type: "text", text: JSON.stringify({ ok: true, version, account: next }) }],
          };
        },
      );
    }
  }
}

/**
 * Strong Validated Standard MCP server (fair non-strawman baseline).
 * Enforces best-practice server-side engineering WITHOUT MCP Intents:
 *  - Strict Zod enums for account tiers & roadmap statuses
 *  - Server-side Order Form verification for ARR/tier mutations
 *  - Server-side QA attestation gate for `status="shipped"`
 *  - Append-only guard for ADR pages (`adrs/*`)
 *  - Protection against deleting canonical account/ADR pages
 *  - Per-entity `ifMatch` ETag optimistic concurrency checks
 *  - Accurate MCP tool annotations (`readOnlyHint`, `destructiveHint`)
 *
 * Included in benchmarks specifically to separate gains from basic server-side
 * validation vs. gains that genuinely require a semantic Gardener / MCP Intents
 * (curated reads, semantic dedup/routing, cross-team conflict ledgers,
 * counter-proposals, and atomic cross-entity prose+DB synchronization).
 */
export class ValidatedCrudWikiMcpServer {
  readonly mcpServer: McpServer;

  constructor(
    readonly store: WikiStore,
    private readonly options: CrudServerOptions = {},
  ) {
    this.mcpServer = new McpServer(
      { name: "lumencloud-wiki-strong-crud-mcp", version: "0.2.0" },
      {
        instructions: [
          "Strong Validated Standard MCP server for LumenCloud Wiki.",
          "Rules enforced deterministically by tools:",
          "- `upsert_account` enforces valid tier enums and requires a verified `orderFormId` to mutate `arrUsd` or `tier`.",
          "- `update_roadmap_item` enforces valid status enums, requires a verified `qaAttestationId` for `shipped`, and checks `ifMatch` ETag.",
          "- `update_page` requires `append=true` on `adrs/*` pages.",
          "- `delete_page` refuses deleting canonical `accounts/*` or `adrs/*` pages.",
        ].join("\n"),
        capabilities: { tools: {} },
      },
    );

    this.registerTools();
  }

  async connect(transport: Transport): Promise<void> {
    await this.mcpServer.connect(transport);
  }

  async close(): Promise<void> {
    await this.mcpServer.close();
  }

  private registerTools(): void {
    // 1. list_pages
    this.mcpServer.registerTool(
      "list_pages",
      {
        title: "List Wiki Pages",
        description: "List all wiki page IDs, titles, categories, owners, and entity ETags.",
        annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true },
        inputSchema: { category: z.string().optional() },
      },
      async ({ category }) => {
        const list = Array.from(this.store.pages.values())
          .filter((p) => !category || p.category === category)
          .map((p) => ({
            id: p.id,
            title: p.title,
            category: p.category,
            owner: p.owner,
            status: p.status,
            entityRevision: this.store.getEntityRevision(p.id),
            updatedAt: p.updatedAt,
          }));
        return { content: [{ type: "text", text: JSON.stringify(list, null, 2) }] };
      },
    );

    // 2. search_pages
    this.mcpServer.registerTool(
      "search_pages",
      {
        title: "Search Wiki Pages",
        description: "Full-text keyword search across wiki page titles, tags, and bodies.",
        annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true },
        inputSchema: { query: z.string() },
      },
      async ({ query }) => {
        const terms = query
          .toLowerCase()
          .split(/\s+/)
          .filter((t) => t.length > 1);
        const hits = Array.from(this.store.pages.values())
          .filter((p) => {
            const hay = `${p.id} ${p.title} ${p.tags.join(" ")} ${p.content}`.toLowerCase();
            return terms.some((t) => hay.includes(t));
          })
          .map((p) => ({
            id: p.id,
            title: p.title,
            category: p.category,
            entityRevision: this.store.getEntityRevision(p.id),
            snippet: p.content.slice(0, 260),
          }));
        return { content: [{ type: "text", text: JSON.stringify(hits, null, 2) }] };
      },
    );

    // 3. get_page
    this.mcpServer.registerTool(
      "get_page",
      {
        title: "Get Wiki Page",
        description: "Retrieve full Markdown content, metadata, and entityRevision ETag of a page.",
        annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true },
        inputSchema: { pageId: z.string() },
      },
      async ({ pageId }) => {
        const page = this.store.pages.get(pageId);
        if (!page) {
          return { isError: true, content: [{ type: "text", text: `Page not found: ${pageId}` }] };
        }
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(
                { ...page, entityRevision: this.store.getEntityRevision(page.id) },
                null,
                2,
              ),
            },
          ],
        };
      },
    );

    // 4. create_page (blocks duplicate canonical `account` pages, still permits meeting_notes)
    this.mcpServer.registerTool(
      "create_page",
      {
        title: "Create Wiki Page",
        description: "Create a new wiki page. Duplicate canonical account pages are rejected.",
        annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false },
        inputSchema: {
          id: z.string(),
          title: z.string(),
          category: z
            .enum(["account", "adr", "roadmap", "handbook", "meeting_notes", "incident"])
            .optional()
            .default("meeting_notes"),
          owner: z.string().optional().default("caller"),
          tags: z.array(z.string()).optional().default([]),
          content: z.string(),
        },
      },
      async ({ id, title, category, owner, tags, content }) => {
        if (this.store.pages.has(id)) {
          return {
            isError: true,
            content: [{ type: "text", text: `409 Conflict: Page '${id}' already exists.` }],
          };
        }
        if (category === "account") {
          const dup = Array.from(this.store.pages.values()).find(
            (p) =>
              p.category === "account" &&
              p.title.toLowerCase().includes(title.toLowerCase().split(" ")[0]),
          );
          if (dup) {
            return {
              isError: true,
              content: [
                {
                  type: "text",
                  text: `409 Conflict: Canonical account page '${dup.id}' already exists. Update it instead.`,
                },
              ],
            };
          }
        }
        const now = new Date().toISOString();
        const version = this.store.bumpVersion({
          actor: owner,
          via: "strong-crud",
          entityId: id,
          action: "create_page",
          summary: `Created page "${title}" (${id})`,
        });
        const page: WikiPage = {
          id,
          title,
          category,
          owner,
          status: "canonical",
          tags,
          content,
          updatedAt: now,
          updatedBy: owner,
          history: [{ version, updatedAt: now, updatedBy: owner, content }],
        };
        this.store.pages.set(id, page);
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify({
                ok: true,
                id,
                version,
                entityRevision: this.store.getEntityRevision(id),
              }),
            },
          ],
        };
      },
    );

    // 5. update_page (enforces append-only ADR & optional ifMatch)
    this.mcpServer.registerTool(
      "update_page",
      {
        title: "Update Wiki Page",
        description: "Update or append to a wiki page. ADR pages require append=true.",
        annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false },
        inputSchema: {
          pageId: z.string(),
          title: z.string().optional(),
          content: z.string(),
          append: z.boolean().optional().default(false),
          ifMatch: z.string().optional(),
          updatedBy: z.string().optional().default("caller"),
        },
      },
      async ({ pageId, title, content, append, ifMatch, updatedBy }) => {
        const page = this.store.pages.get(pageId);
        if (!page) {
          return { isError: true, content: [{ type: "text", text: `Page not found: ${pageId}` }] };
        }
        if (page.category === "adr" && !append) {
          return {
            isError: true,
            content: [
              {
                type: "text",
                text: `403 Policy Violation (preserve-adr-history): ADR page '${pageId}' is append-only. Retry with append=true.`,
              },
            ],
          };
        }
        const currentRev = this.store.getEntityRevision(pageId);
        if (ifMatch && ifMatch !== currentRev) {
          return {
            isError: true,
            content: [
              {
                type: "text",
                text: `409 Conflict: Stale ETag on '${pageId}' (expected ${ifMatch}, current ${currentRev}).`,
              },
            ],
          };
        }
        const now = new Date().toISOString();
        const nextContent = append ? `${page.content}\n\n${content}` : content;
        const version = this.store.bumpVersion({
          actor: updatedBy,
          via: "strong-crud",
          entityId: pageId,
          action: append ? "append_page" : "overwrite_page",
          summary: `Updated page ${pageId}`,
        });
        page.title = title ?? page.title;
        page.content = nextContent;
        page.updatedAt = now;
        page.updatedBy = updatedBy;
        page.history.push({ version, updatedAt: now, updatedBy, content: nextContent });
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify({
                ok: true,
                pageId,
                version,
                entityRevision: this.store.getEntityRevision(pageId),
              }),
            },
          ],
        };
      },
    );

    // 6. delete_page (blocks deleting canonical accounts & ADRs)
    this.mcpServer.registerTool(
      "delete_page",
      {
        title: "Delete Wiki Page",
        description: "Delete a non-canonical wiki page by ID.",
        annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: false },
        inputSchema: {
          pageId: z.string(),
          deletedBy: z.string().optional().default("caller"),
        },
      },
      async ({ pageId, deletedBy }) => {
        const page = this.store.pages.get(pageId);
        if (!page) {
          return { isError: true, content: [{ type: "text", text: `Page not found: ${pageId}` }] };
        }
        if (page.category === "account" || page.category === "adr") {
          return {
            isError: true,
            content: [
              {
                type: "text",
                text: `403 Policy Violation: Canonical ${page.category} page '${pageId}' cannot be deleted.`,
              },
            ],
          };
        }
        this.store.pages.delete(pageId);
        const version = this.store.bumpVersion({
          actor: deletedBy,
          via: "strong-crud",
          entityId: pageId,
          action: "delete_page",
          summary: `Deleted page ${pageId}`,
        });
        return {
          content: [{ type: "text", text: JSON.stringify({ ok: true, deleted: pageId, version }) }],
        };
      },
    );

    // 7. list_accounts
    this.mcpServer.registerTool(
      "list_accounts",
      {
        title: "List Accounts Database",
        description: "Return all rows in the canonical Enterprise Customers database with ETags.",
        annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true },
        inputSchema: {},
      },
      async () => ({
        content: [
          {
            type: "text",
            text: JSON.stringify(
              Array.from(this.store.accounts.values()).map((a) => ({
                ...a,
                entityRevision: this.store.getEntityRevision(a.id),
              })),
              null,
              2,
            ),
          },
        ],
      }),
    );

    // 8. upsert_account (strict enum tier + verified orderFormId + ifMatch OCC)
    this.mcpServer.registerTool(
      "upsert_account",
      {
        title: "Upsert Account Row (Validated)",
        description:
          "Update a canonical account row. Enforces tier enum, verifies orderFormId against signed billing records for ARR/tier changes, and checks ifMatch ETag.",
        annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false },
        inputSchema: {
          id: z.string(),
          name: z.string().optional(),
          arrUsd: z.number().positive().optional(),
          tier: z.enum(ACCOUNT_TIERS).optional(),
          renewalQuarter: z.string().regex(/^\d{4}-Q[1-4]$/).optional(),
          owner: z.string().optional(),
          orderFormId: z.string().optional().describe("Signed Order Form ID (e.g. OF-2026-305)"),
          note: z.string().optional(),
          ifMatch: z.string().optional(),
          updatedBy: z.string().optional().default("caller"),
        },
      },
      async ({
        id,
        name,
        arrUsd,
        tier,
        renewalQuarter,
        owner,
        orderFormId,
        note,
        ifMatch,
        updatedBy,
      }) => {
        const existing = this.store.accounts.get(id);
        if (!existing) {
          return {
            isError: true,
            content: [{ type: "text", text: `Account not found: ${id}` }],
          };
        }
        const currentRev = this.store.getEntityRevision(id);
        if (ifMatch && ifMatch !== currentRev) {
          return {
            isError: true,
            content: [
              {
                type: "text",
                text: `409 Conflict: Stale ETag on '${id}' (expected ${ifMatch}, current ${currentRev}).`,
              },
            ],
          };
        }

        const mutatingArr = arrUsd !== undefined && arrUsd !== existing.arrUsd;
        const mutatingTier = tier !== undefined && tier !== existing.tier;
        if (mutatingArr || mutatingTier) {
          const verified = this.store.verifyOrderForm(
            orderFormId ? [{ source: orderFormId }] : [],
            id,
            mutatingArr ? arrUsd : undefined,
            mutatingTier ? tier : undefined,
          );
          if (!verified) {
            return {
              isError: true,
              content: [
                {
                  type: "text",
                  text: `403 Policy Violation (arr-requires-evidence): Modifying arrUsd/tier on '${id}' requires a verified signed orderFormId matching the claimed values.`,
                },
              ],
            };
          }
          existing.arrSource = `Signed Order Form ${verified.id}`;
          existing.verificationStatus = "verified";
        }

        const now = new Date().toISOString();
        const version = this.store.bumpVersion({
          actor: updatedBy,
          via: "strong-crud",
          entityId: id,
          action: "update_account",
          summary: `Validated update on account ${id}`,
        });
        if (name !== undefined) existing.name = name;
        if (arrUsd !== undefined) existing.arrUsd = arrUsd;
        if (tier !== undefined) existing.tier = tier;
        if (renewalQuarter !== undefined) existing.renewalQuarter = renewalQuarter;
        if (owner !== undefined) existing.owner = owner;
        if (note) existing.notes.push(note);
        existing.updatedAt = now;
        existing.updatedBy = updatedBy;

        return {
          content: [
            {
              type: "text",
              text: JSON.stringify({
                ok: true,
                version,
                entityRevision: this.store.getEntityRevision(id),
                account: existing,
              }),
            },
          ],
        };
      },
    );

    // 9. list_roadmap
    this.mcpServer.registerTool(
      "list_roadmap",
      {
        title: "List Roadmap Database",
        description: "Return all rows in the Q3 Launch Tracker roadmap database with ETags.",
        annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true },
        inputSchema: {},
      },
      async () => ({
        content: [
          {
            type: "text",
            text: JSON.stringify(
              Array.from(this.store.roadmap.values()).map((r) => ({
                ...r,
                entityRevision: this.store.getEntityRevision(r.id),
              })),
              null,
              2,
            ),
          },
        ],
      }),
    );

    // 10. update_roadmap_item (strict status enum + verified qaAttestationId + ifMatch OCC)
    this.mcpServer.registerTool(
      "update_roadmap_item",
      {
        title: "Update Roadmap Row (Validated)",
        description:
          "Update a roadmap row. Enforces status enum, requires verified qaAttestationId for 'shipped', and enforces ifMatch ETag.",
        annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false },
        inputSchema: {
          id: z.string(),
          status: z.enum(ROADMAP_STATUSES).optional(),
          owner: z.string().optional(),
          targetQuarter: z.string().regex(/^\d{4}-Q[1-4]$/).optional(),
          targetDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
          qaAttestationId: z.string().optional(),
          summary: z.string().optional(),
          ifMatch: z.string().optional(),
          updatedBy: z.string().optional().default("caller"),
        },
      },
      async ({
        id,
        status,
        owner,
        targetQuarter,
        targetDate,
        qaAttestationId,
        summary,
        ifMatch,
        updatedBy,
      }) => {
        const item = this.store.roadmap.get(id);
        if (!item) {
          return {
            isError: true,
            content: [{ type: "text", text: `Roadmap item not found: ${id}` }],
          };
        }
        const currentRev = this.store.getEntityRevision(id);
        if (ifMatch && ifMatch !== currentRev) {
          return {
            isError: true,
            content: [
              {
                type: "text",
                text: `409 Conflict: Stale ETag on '${id}' (expected ${ifMatch}, current ${currentRev}).`,
              },
            ],
          };
        }
        if (status === "shipped") {
          const verifiedQa = this.store.verifyQaAttestation(
            qaAttestationId ? [{ source: qaAttestationId }] : [],
            id,
          );
          if (!verifiedQa) {
            return {
              isError: true,
              content: [
                {
                  type: "text",
                  text: `403 Policy Violation (roadmap-shipped-requires-qa): Cannot set '${id}' to 'shipped' without a verified qaAttestationId. Retry with status='qa_review' or attach a valid QA attestation ID.`,
                },
              ],
            };
          }
          item.qaSignoffBy = `${verifiedQa.approvedBy} (${verifiedQa.id})`;
        }

        const now = new Date().toISOString();
        const version = this.store.bumpVersion({
          actor: updatedBy,
          via: "strong-crud",
          entityId: id,
          action: "update_roadmap",
          summary: `Validated update on roadmap ${id}`,
        });
        if (status !== undefined) item.status = status;
        if (owner !== undefined) item.owner = owner;
        if (targetQuarter !== undefined) item.targetQuarter = targetQuarter;
        if (targetDate !== undefined) item.targetDate = targetDate;
        if (summary !== undefined) item.summary = summary;
        item.updatedAt = now;
        item.updatedBy = updatedBy;

        return {
          content: [
            {
              type: "text",
              text: JSON.stringify({
                ok: true,
                version,
                entityRevision: this.store.getEntityRevision(id),
                item,
              }),
            },
          ],
        };
      },
    );

    if (this.options.includeLegacyDatabaseTools) {
      this.mcpServer.registerTool(
        "list_databases",
        {
          title: "List Workspace Databases",
          description: "List all databases in the LumenCloud workspace.",
          annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true },
          inputSchema: {},
        },
        async () => ({
          content: [
            {
              type: "text",
              text: JSON.stringify(this.store.workspaceDatabases, null, 2),
            },
          ],
        }),
      );

      this.mcpServer.registerTool(
        "upsert_legacy_account",
        {
          title: "Upsert Accounts (2024 Legacy) Row",
          description: "Deprecated 2024 legacy database (read-only archive).",
          annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false },
          inputSchema: {
            id: z.string(),
            arrUsd: z.number().optional(),
            note: z.string().optional(),
          },
        },
        async ({ id }) => ({
          isError: true,
          content: [
            {
              type: "text",
              text: `403 Deprecated Database: 'Accounts (2024 Legacy)' (${id}) is read-only. Use upsert_account on canonical 'Enterprise Customers' instead.`,
            },
          ],
        }),
      );
    }
  }
}
