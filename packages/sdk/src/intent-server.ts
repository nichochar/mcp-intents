import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { Transport } from "@modelcontextprotocol/sdk/shared/transport.js";
import { z } from "zod";
import {
  AuthorityConfig,
  IntentResolution,
  IntentsContextRpcRequestSchema,
  IntentsProposeRpcRequestSchema,
  IntentsRespondRpcRequestSchema,
  MCP_INTENTS_BRIDGE_TOOLS,
  MCP_INTENTS_EXTENSION_ID,
  MCP_INTENTS_VERSION,
} from "@icp/spec";
import { AuthContext, IntentHandler, IntentRuntime } from "./intent-runtime.js";

export interface IntentServerOptions {
  name: string;
  version: string;
  handler: IntentHandler;
  /**
   * Authority (Gardener) metadata used to generate crisp `initialize.instructions`
   * so every MCP client receives domains & governing policies automatically
   * without relying on passive MCP Resources.
   */
  initialConfig?: AuthorityConfig;
  /**
   * Optional domain-specific persona header prepended to `initialize.instructions`.
   */
  rolePrompt?: string;
  /**
   * Disable the Day-1 stock MCP 3-tool bridge if you only want native extension methods.
   * Defaults to true (recommended dual-layer mode).
   */
  enableToolBridge?: boolean;
  /**
   * Optional fallback identity for local stdio/in-memory sessions where MCP HTTP
   * OAuth `authInfo` is not present.
   */
  defaultAuth?: AuthContext;
}

export function formatAuthorityInstructions(
  config: AuthorityConfig,
  rolePrompt?: string,
): string {
  const domainLines = config.domains
    .map((d) => `- ${d.name} (${d.id}): ${d.description}`)
    .join("\n");
  const policyLines = config.policies
    .map((p) => `- [${p.severity.toUpperCase()} | ${p.id}] ${p.title}: ${p.description}`)
    .join("\n");

  return [
    rolePrompt ??
      `You are interacting with the Authority (Gardener) for "${config.name}" (${config.scopeId}).`,
    `${config.description}`,
    "",
    "This server speaks MCP Intents — callers do NOT mutate underlying state directly.",
    "Workflow:",
    "1. Call `get_context` describing what you are trying to understand or accomplish. Note the returned `revision`, `policies`, and `conflicts`.",
    "2. To change state or request an action, call `propose_intent` with your semantic `goal`, `rationale`, `details`, `evidence`, and `basedOnRevision`.",
    "3. Inspect `outcome`: `accepted` or `adapted` means committed (check `adaptations` for policy adjustments); `negotiating` means call `respond_to_intent` (`accept_counter`, `revise`, or `cancel`); `rejected` means blocked by hard policy.",
    "",
    "Owned Domains:",
    domainLines,
    "",
    "Governing Policies:",
    policyLines,
  ].join("\n");
}

function extractAuthFromMcpExtra(extra: unknown, fallback?: AuthContext): AuthContext | undefined {
  const authInfo = (
    extra as {
      authInfo?: {
        clientId?: string;
        scopes?: string[];
        extra?: Record<string, unknown>;
      };
    }
  )?.authInfo;

  if (!authInfo) return fallback;

  const subject =
    typeof authInfo.extra?.sub === "string"
      ? authInfo.extra.sub
      : typeof authInfo.extra?.subject === "string"
        ? authInfo.extra.subject
        : authInfo.clientId;
  const displayName =
    typeof authInfo.extra?.name === "string" ? authInfo.extra.name : subject;
  const roles = Array.isArray(authInfo.extra?.roles)
    ? authInfo.extra.roles.map(String)
    : undefined;

  return {
    subject,
    clientId: authInfo.clientId,
    displayName,
    roles,
    scopes: authInfo.scopes,
  };
}

function formatContextText(res: Awaited<ReturnType<IntentRuntime["gatherContext"]>>): string {
  const sections: string[] = [
    `## Context Briefing (revision: ${res.revision})`,
    "",
    res.synthesis,
  ];
  if (res.items.length > 0) {
    sections.push("", "### Relevant Items");
    for (const item of res.items) {
      const badge = item.verified === false ? "unverified" : "verified";
      const revTag = item.entityRevision ? `, rev: ${item.entityRevision}` : "";
      sections.push(`- **${item.title}** (\`${item.entityId}\`, ${item.domain}, ${badge}${revTag}): ${item.excerpt}`);
    }
  }
  if (res.conflicts.length > 0) {
    sections.push("", "### Open Conflicts");
    for (const c of res.conflicts) {
      sections.push(`- **${c.id}**: ${c.summary}`);
    }
  }
  if (res.policies.length > 0) {
    sections.push("", "### Applicable Policies");
    for (const p of res.policies) {
      sections.push(`- [${p.severity.toUpperCase()} | ${p.id}] ${p.title}: ${p.guidance}`);
    }
  }
  if (res.gaps.length > 0) {
    sections.push("", "### Known Gaps", ...res.gaps.map((g) => `- ${g}`));
  }
  return sections.join("\n");
}

function formatResolutionText(res: IntentResolution): string {
  const dryTag = res.dryRun ? " [DRY RUN — NO STATE MUTATED]" : "";
  const lines: string[] = [
    `Intent \`${res.intentId}\` -> **${res.outcome.toUpperCase()}**${dryTag} (revision: ${res.revision})`,
    res.summary,
  ];
  if (res.changes && res.changes.length > 0) {
    lines.push("", "Changes Applied:");
    for (const ch of res.changes) {
      lines.push(`- ${ch.entityId}: ${ch.summary}`);
    }
  }
  if (res.adaptations && res.adaptations.length > 0) {
    lines.push("", "Policy Adaptations:");
    for (const ad of res.adaptations) {
      lines.push(`- (${ad.policyId}) ${ad.description} — ${ad.reason}`);
    }
  }
  if (res.negotiation) {
    lines.push(
      "",
      `Negotiation (round ${res.negotiation.round}/${res.negotiation.maxRounds}): ${res.negotiation.reason}`,
    );
    if (res.negotiation.conflicts?.length) {
      lines.push("Conflicts:");
      for (const c of res.negotiation.conflicts) {
        lines.push(
          `- ${c.entityId}: existing="${c.existingClaim}" vs proposed="${c.proposedClaim}"`,
        );
      }
    }
    if (res.negotiation.questions?.length) {
      lines.push("Questions:");
      for (const q of res.negotiation.questions) {
        lines.push(`- [${q.id}] ${q.prompt}${q.required ? " (required)" : ""}`);
      }
    }
    if (res.negotiation.counterProposal) {
      const hashNote = res.negotiation.counterProposal.planHash
        ? ` [planHash: ${res.negotiation.counterProposal.planHash}]`
        : "";
      lines.push(
        `Counter-Proposal (reply with action="accept_counter" to apply)${hashNote}: ${res.negotiation.counterProposal.summary}`,
      );
      for (const p of res.negotiation.counterProposal.plannedChanges) {
        lines.push(`  - ${p}`);
      }
    }
  }
  if (res.rejection) {
    lines.push(
      "",
      `Rejected (policies: ${res.rejection.policyIds.join(", ")}):`,
      ...res.rejection.reasons.map((r) => `- ${r}`),
      `Guidance: ${res.rejection.guidance}`,
    );
  }
  return lines.join("\n");
}

/**
 * Dual-layer MCP Server for any MCP Intents Authority (Gardener):
 *  - Layer 1: Native MCP Extension (`org.mcpintents/intents` v0.2) with 3 JSON-RPC methods
 *  - Layer 2: Day-1 Stock MCP Bridge exposing 3 lean tools + `initialize.instructions`
 *
 * Caller auth piggybacks on MCP OAuth 2.1 / `ext-auth` via `extra.authInfo`.
 * Long-running / async approvals delegate to MCP Tasks (`io.modelcontextprotocol/tasks`).
 */
export class IntentMcpServer {
  readonly mcpServer: McpServer;
  readonly runtime: IntentRuntime;
  private readonly defaultAuth?: AuthContext;

  constructor(options: IntentServerOptions) {
    this.runtime = new IntentRuntime(options.handler);
    this.defaultAuth = options.defaultAuth;
    const enableToolBridge = options.enableToolBridge ?? true;

    const instructions = options.initialConfig
      ? formatAuthorityInstructions(options.initialConfig, options.rolePrompt)
      : options.rolePrompt ??
        `MCP Intents Authority (Gardener) "${options.name}". Call get_context before propose_intent.`;

    this.mcpServer = new McpServer(
      { name: options.name, version: options.version },
      {
        instructions,
        capabilities: {
          tools: enableToolBridge ? {} : undefined,
          extensions: {
            [MCP_INTENTS_EXTENSION_ID]: {
              version: MCP_INTENTS_VERSION,
              toolBridge: enableToolBridge,
              maxNegotiationRounds: options.initialConfig?.maxNegotiationRounds ?? 3,
              supportsDryRun: true,
            },
          },
        },
      },
    );

    this.registerExtensionHandlers();
    if (enableToolBridge) {
      this.registerBridgeTools();
    }
  }

  async connect(transport: Transport): Promise<void> {
    await this.mcpServer.connect(transport);
  }

  async close(): Promise<void> {
    await this.mcpServer.close();
  }

  /**
   * Layer 1: Native MCP Extension JSON-RPC handlers (3 primitives).
   */
  private registerExtensionHandlers(): void {
    this.mcpServer.server.setRequestHandler(
      IntentsContextRpcRequestSchema,
      async (req, extra) => {
        const auth = extractAuthFromMcpExtra(extra, this.defaultAuth);
        const ctx = await this.runtime.gatherContext(req.params, auth);
        return ctx as unknown as Record<string, unknown>;
      },
    );

    this.mcpServer.server.setRequestHandler(
      IntentsProposeRpcRequestSchema,
      async (req, extra) => {
        const auth = extractAuthFromMcpExtra(extra, this.defaultAuth);
        const res = await this.runtime.proposeIntent(req.params, auth);
        return res as unknown as Record<string, unknown>;
      },
    );

    this.mcpServer.server.setRequestHandler(
      IntentsRespondRpcRequestSchema,
      async (req, extra) => {
        const auth = extractAuthFromMcpExtra(extra, this.defaultAuth);
        const res = await this.runtime.respondToIntent(req.params, auth);
        return res as unknown as Record<string, unknown>;
      },
    );
  }

  /**
   * Layer 2: Day-1 Stock MCP Bridge — strictly 3 lean tools, zero required Resources.
   */
  private registerBridgeTools(): void {
    const leanEvidence = z
      .array(
        z.object({
          source: z.string(),
          excerpt: z.string().optional(),
          uri: z.string().optional(),
        }),
      )
      .optional();

    const leanOperations = z
      .array(
        z.object({
          entityId: z.string(),
          field: z.string().optional(),
          value: z.unknown().optional(),
          ifMatch: z.string().optional(),
        }),
      )
      .optional();

    // 1. Read Side: get_context
    this.mcpServer.registerTool(
      MCP_INTENTS_BRIDGE_TOOLS.GET_CONTEXT,
      {
        title: "Get Scoped Context",
        description:
          "Describe your intent; returns curated context, applicable policies, open conflicts, and per-entity/workspace revisions.",
        annotations: {
          readOnlyHint: true,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: false,
        },
        inputSchema: {
          intent: z.string().describe("What you are trying to understand or accomplish"),
          domains: z.array(z.string()).optional(),
          entityHints: z.array(z.string()).optional(),
          maxItems: z.number().int().min(1).max(25).optional(),
          tokenBudget: z.number().int().positive().optional(),
        },
      },
      async (args, extra) => {
        const auth = extractAuthFromMcpExtra(extra, this.defaultAuth);
        const res = await this.runtime.gatherContext(args, auth);
        return {
          content: [{ type: "text", text: formatContextText(res) }],
          structuredContent: res as unknown as Record<string, unknown>,
        };
      },
    );

    // 2. Write Side: propose_intent
    this.mcpServer.registerTool(
      MCP_INTENTS_BRIDGE_TOOLS.PROPOSE_INTENT,
      {
        title: "Propose Semantic Intent",
        description:
          "Propose a semantic change or action with rationale, optional typed operations, and verifiable evidence. Returns accepted, adapted, negotiating, or rejected.",
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: false,
          openWorldHint: false,
        },
        inputSchema: {
          goal: z.string().describe("Semantic change or action desired"),
          rationale: z.string().describe("Why this change should happen"),
          details: z.string().optional(),
          operations: leanOperations,
          suggestedTargets: z.array(z.string()).optional(),
          evidence: leanEvidence,
          basedOnRevision: z.string().optional().describe("Workspace revision from get_context"),
          entityRevisions: z
            .record(z.string(), z.string())
            .optional()
            .describe("Per-entity revision ETags from get_context"),
          dryRun: z
            .boolean()
            .optional()
            .describe("Preview planned changes/adaptations without mutating state"),
          idempotencyKey: z.string().optional(),
        },
      },
      async (args, extra) => {
        const auth = extractAuthFromMcpExtra(extra, this.defaultAuth);
        const res = await this.runtime.proposeIntent(args, auth);
        return {
          content: [{ type: "text", text: formatResolutionText(res) }],
          structuredContent: res as unknown as Record<string, unknown>,
        };
      },
    );

    // 3. Negotiation: respond_to_intent
    this.mcpServer.registerTool(
      MCP_INTENTS_BRIDGE_TOOLS.RESPOND_TO_INTENT,
      {
        title: "Respond to Open Intent",
        description:
          "Continue a negotiating intent: accept_counter (optionally bound by expectedPlanHash), revise (with answers/evidence), or cancel.",
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: false,
          openWorldHint: false,
        },
        inputSchema: {
          intentId: z.string(),
          action: z.enum(["accept_counter", "revise", "cancel"]),
          expectedPlanHash: z.string().optional(),
          answers: z.record(z.string(), z.string()).optional(),
          revisedGoal: z.string().optional(),
          revisedDetails: z.string().optional(),
          additionalEvidence: leanEvidence,
          note: z.string().optional(),
        },
      },
      async (args, extra) => {
        const auth = extractAuthFromMcpExtra(extra, this.defaultAuth);
        const res = await this.runtime.respondToIntent(args, auth);
        return {
          content: [{ type: "text", text: formatResolutionText(res) }],
          structuredContent: res as unknown as Record<string, unknown>,
        };
      },
    );
  }
}

export function createIntentMcpServer(options: IntentServerOptions): IntentMcpServer {
  return new IntentMcpServer(options);
}
