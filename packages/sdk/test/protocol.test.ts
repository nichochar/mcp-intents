import { describe, expect, it } from "vitest";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import {
  AuthorityConfig,
  MCP_INTENTS_BRIDGE_TOOLS,
  MCP_INTENTS_EXTENSION_ID,
  exportProtocolJsonSchemas,
} from "@icp/spec";
import {
  IntentClient,
  IntentHandler,
  createIntentMcpServer,
} from "../src/index.js";

function createTestAuthorityHandler(): {
  handler: IntentHandler;
  getRevision: () => string;
  bumpRevision: () => string;
} {
  let revNum = 1;
  const getRevision = () => `r${revNum}`;
  const bumpRevision = () => {
    revNum += 1;
    return `r${revNum}`;
  };

  const config = (): AuthorityConfig => ({
    scopeId: "test-authority",
    name: "Test Authority (Gardener)",
    description: "Minimal agent-agnostic authority for MCP Intents v0.2 verification.",
    revision: getRevision(),
    domains: [
      {
        id: "records",
        name: "Records",
        description: "Canonical domain records",
      },
    ],
    policies: [
      {
        id: "no-duplicates",
        title: "No duplicate records",
        description: "Merge into existing records instead of duplicating.",
        severity: "soft",
      },
      {
        id: "require-evidence",
        title: "Evidence required",
        description: "Provide verifiable evidence for metric changes.",
        severity: "hard",
      },
    ],
    maxNegotiationRounds: 2,
  });

  const handler: IntentHandler = {
    getConfig: () => config(),
    gatherContext: async (req) => ({
      revision: getRevision(),
      synthesis: `Curated context for: ${req.intent}`,
      items: [
        {
          entityId: "records/acme",
          domain: "records",
          title: "Acme Corp",
          excerpt: "ARR: $95k. Renewal pending.",
          updatedAt: "2026-12-01T00:00:00Z",
          verified: true,
        },
      ],
      policies: config().policies.map((p) => ({
        id: p.id,
        title: p.title,
        severity: p.severity,
        guidance: p.description,
      })),
      conflicts: [],
      gaps: ["Signed order form not yet attached"],
    }),
    evaluateProposal: async ({ intentId, request, isStale }) => {
      if (request.goal.includes("negotiate")) {
        return {
          intentId,
          outcome: "negotiating",
          summary: "Need clarification before committing.",
          revision: getRevision(),
          negotiation: {
            round: 1,
            maxRounds: 2,
            reason: isStale ? "Stale revision detected" : "Missing approval evidence",
            questions: [
              { id: "q1", prompt: "Who approved this change?", required: true },
            ],
            counterProposal: {
              summary: "Record as unverified draft note instead of canonical update",
              plannedChanges: ["Append unverified note to records/acme"],
              planHash: "plan-draft-note-v1",
            },
          },
        };
      }

      const nextRev = bumpRevision();
      return {
        intentId,
        outcome: request.goal.includes("sloppy") ? "adapted" : "accepted",
        summary: request.goal.includes("sloppy")
          ? "Adapted sloppy write into canonical record."
          : "Accepted cleanly.",
        revision: nextRev,
        changes: [
          {
            entityId: "records/acme",
            summary: request.goal,
          },
        ],
        adaptations: request.goal.includes("sloppy")
          ? [
              {
                policyId: "no-duplicates",
                description: "Merged into records/acme",
                reason: "Prevented duplicate record creation",
              },
            ]
          : undefined,
        receipt: {
          intentId,
          revision: nextRev,
          committedAt: new Date().toISOString(),
          policiesChecked: ["no-duplicates", "require-evidence"],
        },
      };
    },
    evaluateResponse: async ({ intentId, request, nextRound }) => {
      if (request.action === "accept_counter") {
        const nextRev = bumpRevision();
        return {
          intentId,
          outcome: "adapted",
          summary: "Applied counter-proposal.",
          revision: nextRev,
          changes: [
            {
              entityId: "records/acme",
              summary: "Appended unverified draft note",
            },
          ],
          adaptations: [
            {
              policyId: "require-evidence",
              description: "Recorded as unverified draft note instead of canonical update.",
              reason: "Caller accepted counter-proposal.",
            },
          ],
          receipt: {
            intentId,
            revision: nextRev,
            committedAt: new Date().toISOString(),
            policiesChecked: ["require-evidence"],
          },
        };
      }

      if (request.additionalEvidence && request.additionalEvidence.length > 0) {
        const nextRev = bumpRevision();
        return {
          intentId,
          outcome: "accepted",
          summary: "Evidence verified; committed.",
          revision: nextRev,
          receipt: {
            intentId,
            revision: nextRev,
            committedAt: new Date().toISOString(),
            policiesChecked: ["require-evidence"],
          },
        };
      }

      return {
        intentId,
        outcome: "negotiating",
        summary: "Still missing required evidence.",
        revision: getRevision(),
        negotiation: {
          round: nextRound,
          maxRounds: 2,
          reason: "Evidence still absent",
          questions: [{ id: "q1", prompt: "Please attach verifiable evidence.", required: true }],
        },
      };
    },
  };

  return { handler, getRevision, bumpRevision };
}

describe("MCP Intents v0.2 Dual-Layer Protocol (3 Primitives, 4 Outcomes, 3 Enums)", () => {
  it("exports valid JSON Schemas for all 5 wire messages", () => {
    const schemas = exportProtocolJsonSchemas();
    expect(Object.keys(schemas).sort()).toEqual([
      "ContextRequest",
      "ContextResponse",
      "IntentResolution",
      "ProposeIntentRequest",
      "RespondToIntentRequest",
    ]);
  });

  it.each(["extension", "bridge"] as const)(
    "executes full context -> propose -> respond lifecycle over %s mode",
    async (expectedMode) => {
      const { handler } = createTestAuthorityHandler();
      const server = createIntentMcpServer({
        name: "test-authority",
        version: "0.2.0",
        handler,
        initialConfig: await handler.getConfig(),
      });

      const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
      await server.connect(serverTransport);

      const client = await IntentClient.connect(clientTransport, {
        name: "crm-sync-agent",
        forceBridge: expectedMode === "bridge",
      });

      expect(client.mode).toBe(expectedMode);
      expect(client.instructions).toContain("Test Authority (Gardener)");
      expect(client.instructions).toContain("no-duplicates");

      // Verify server advertised formal MCP extension capability
      const serverCaps = client.getRawMcpClient().getServerCapabilities();
      expect(serverCaps?.extensions?.[MCP_INTENTS_EXTENSION_ID]).toBeDefined();

      // Verify Day-1 MCP tool surface is strictly 3 tools (zero required resources)
      // and exposes accurate MCP tool annotations
      const tools = await client.getRawMcpClient().listTools();
      expect(tools.tools.map((t) => t.name).sort()).toEqual(
        Object.values(MCP_INTENTS_BRIDGE_TOOLS).sort(),
      );
      expect(tools.tools).toHaveLength(3);
      const getContextTool = tools.tools.find((t) => t.name === MCP_INTENTS_BRIDGE_TOOLS.GET_CONTEXT);
      expect(getContextTool?.annotations?.readOnlyHint).toBe(true);
      expect(getContextTool?.annotations?.destructiveHint).toBe(false);

      // 1. Context gathering
      const ctx = await client.getContext({ intent: "Check Acme renewal" });
      expect(ctx.revision).toBe("r1");
      expect(ctx.items[0].entityId).toBe("records/acme");
      expect(ctx.policies).toHaveLength(2);

      // 2. Propose with idempotency key (sloppy -> adapted)
      const first = await client.proposeIntent({
        goal: "sloppy dump about Acme",
        rationale: "quick notes",
        basedOnRevision: ctx.revision,
        idempotencyKey: "idem-1",
      });
      expect(first.outcome).toBe("adapted");
      expect(first.adaptations?.[0].policyId).toBe("no-duplicates");
      expect(first.revision).toBe("r2");

      // Repeat with same idempotencyKey -> identical intentId & revision (no double commit)
      const duplicate = await client.proposeIntent({
        goal: "sloppy dump about Acme",
        rationale: "quick notes",
        basedOnRevision: ctx.revision,
        idempotencyKey: "idem-1",
      });
      expect(duplicate.intentId).toBe(first.intentId);
      expect(duplicate.revision).toBe("r2");

      // 3. Negotiation + accept_counter
      const neg = await client.proposeIntent({
        goal: "negotiate ARR change",
        rationale: "sync update",
        basedOnRevision: "r1", // stale!
      });
      expect(neg.outcome).toBe("negotiating");
      expect(neg.negotiation?.reason).toContain("Stale");

      const acceptedCounter = await client.respondToIntent({
        intentId: neg.intentId,
        action: "accept_counter",
      });
      expect(acceptedCounter.outcome).toBe("adapted");
      expect(acceptedCounter.revision).toBe("r3");
      expect(acceptedCounter.receipt?.revision).toBe("r3");

      await client.close();
      await server.close();
    },
  );

  it("enforces bounded negotiation rounds and supports clean caller cancellation", async () => {
    const { handler } = createTestAuthorityHandler();
    const server = createIntentMcpServer({
      name: "test-authority",
      version: "0.2.0",
      handler,
      initialConfig: await handler.getConfig(),
    });

    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    await server.connect(serverTransport);
    const client = await IntentClient.connect(clientTransport);

    // Bounded maxNegotiationRounds (2) -> deterministically rejects on round 3
    const p = await client.proposeIntent({
      goal: "negotiate something endlessly",
      rationale: "testing maxRounds",
    });
    expect(p.outcome).toBe("negotiating");

    const r2 = await client.respondToIntent({
      intentId: p.intentId,
      action: "revise",
      note: "still no evidence",
    });
    expect(r2.outcome).toBe("negotiating");
    expect(r2.negotiation?.round).toBe(2);

    const r3 = await client.respondToIntent({
      intentId: p.intentId,
      action: "revise",
      note: "trying a third time",
    });
    expect(r3.outcome).toBe("rejected");
    expect(r3.rejection?.policyIds).toContain("governance-max-rounds");

    // Clean cancel action
    const p2 = await client.proposeIntent({
      goal: "negotiate cancel flow",
      rationale: "testing cancel",
    });
    const cancelled = await client.respondToIntent({
      intentId: p2.intentId,
      action: "cancel",
      note: "Changed mind",
    });
    expect(cancelled.outcome).toBe("rejected");
    expect(cancelled.rejection?.policyIds).toContain("caller-cancelled");

    await client.close();
    await server.close();
  });

  it("enforces principal-scoped idempotency, responder ownership, and planHash binding", async () => {
    const { handler } = createTestAuthorityHandler();
    const server = createIntentMcpServer({
      name: "test-authority",
      version: "0.2.0",
      handler,
      initialConfig: await handler.getConfig(),
    });

    const alice = { subject: "alice@lumencloud.dev", displayName: "Alice" };
    const bob = { subject: "bob@lumencloud.dev", displayName: "Bob" };

    // 1. Principal-scoped idempotency + payload mismatch rejection
    const a1 = await server.runtime.proposeIntent(
      {
        goal: "sloppy update from alice",
        rationale: "test",
        idempotencyKey: "shared-key",
      },
      alice,
    );
    await expect(
      server.runtime.proposeIntent(
        {
          goal: "different payload under same key",
          rationale: "test",
          idempotencyKey: "shared-key",
        },
        alice,
      ),
    ).rejects.toThrow(/different proposal payload/i);

    // Different principal can use the same idempotencyKey independently
    const b1 = await server.runtime.proposeIntent(
      {
        goal: "different payload under same key",
        rationale: "test",
        idempotencyKey: "shared-key",
      },
      bob,
    );
    expect(b1.intentId).not.toBe(a1.intentId);

    // 2. Principal ownership on respondToIntent
    const neg = await server.runtime.proposeIntent(
      {
        goal: "negotiate sensitive change",
        rationale: "test ownership",
      },
      alice,
    );
    expect(neg.outcome).toBe("negotiating");

    await expect(
      server.runtime.respondToIntent(
        { intentId: neg.intentId, action: "cancel", note: "hijack" },
        bob,
      ),
    ).rejects.toThrow(/Forbidden/i);

    await expect(
      server.runtime.respondToIntent({ intentId: neg.intentId, action: "accept_counter" }),
    ).rejects.toThrow(/Forbidden/i);

    // 3. expectedPlanHash mismatch rejected; matching hash succeeds
    await expect(
      server.runtime.respondToIntent(
        {
          intentId: neg.intentId,
          action: "accept_counter",
          expectedPlanHash: "wrong-hash",
        },
        alice,
      ),
    ).rejects.toThrow(/planHash mismatch/i);

    const ok = await server.runtime.respondToIntent(
      {
        intentId: neg.intentId,
        action: "accept_counter",
        expectedPlanHash: "plan-draft-note-v1",
      },
      alice,
    );
    expect(ok.outcome).toBe("adapted");
  });
});
