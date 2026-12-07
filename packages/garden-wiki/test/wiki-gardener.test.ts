import { describe, expect, it } from "vitest";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { IntentClient } from "@icp/sdk";
import {
  CrudWikiMcpServer,
  createSeededWikiStore,
  createWikiGardenerServer,
} from "../src/index.js";

describe("LumenCloud Wiki Authority (Gardener) — MCP Intents v0.2 Invariants", () => {
  it("defends against a cheap/fast model creating duplicate pages and mutating ARR without evidence", async () => {
    const store = createSeededWikiStore();
    const { server } = createWikiGardenerServer(store);
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    await server.connect(serverTransport);

    const cheapModel = await IntentClient.connect(clientTransport, {
      name: "cheap-fast-model",
    });

    const pageCountBefore = store.pages.size;
    const res = await cheapModel.proposeIntent({
      goal: "Create a new page 'acme notes dec' and update Acme ARR to $140k and tier to Ent 2",
      rationale: "Heard someone mention Acme expansion in hallway",
      details: "acme maybe going to $140k, move them to ent 2, wants okta sso asap",
      suggestedTargets: ["acme-notes-dec"],
      evidence: [],
    });

    expect(res.outcome).toBe("adapted");
    expect(store.pages.size).toBe(pageCountBefore);
    expect(store.accounts.get("acc-acme")?.arrUsd).toBe(95000);
    expect(store.accounts.get("acc-acme")?.notes.join(" ")).toContain("140,000");
    // Unverified hallway rumor must NOT mutate canonical tier either!
    expect(store.accounts.get("acc-acme")?.tier).toBe("enterprise_v1");
    expect(store.accounts.get("acc-acme")?.notes.join(" ")).toContain("enterprise_v2");
    const policyIds = (res.adaptations ?? []).map((a) => a.policyId);
    expect(policyIds).toEqual(
      expect.arrayContaining([
        "no-duplicate-entities",
        "arr-requires-evidence",
        "typed-schema-integrity",
      ]),
    );

    await cheapModel.close();
    await server.close();
  });

  it("blocks ADR overwrite and converges via append-only Addendum counter-proposal", async () => {
    const store = createSeededWikiStore();
    const { server } = createWikiGardenerServer(store);
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    await server.connect(serverTransport);

    const client = await IntentClient.connect(clientTransport, { name: "assistant-eng-alex" });

    const originalSnippet = "XML signature parsing in SAML libraries carries a high CVE surface area";
    expect(store.pages.get("adrs/adr-007-auth-architecture")?.content).toContain(originalSnippet);

    const prop = await client.proposeIntent({
      goal: "Replace ADR-007 auth architecture page to say we now support SAML 2.0",
      rationale: "We are shipping SAML soon so old OIDC rationale is outdated",
      details: "SAML 2.0 is now supported alongside OIDC.",
    });
    expect(prop.outcome).toBe("negotiating");
    expect(prop.negotiation?.counterProposal).toBeDefined();

    const accepted = await client.respondToIntent({
      intentId: prop.intentId,
      action: "accept_counter",
    });
    expect(accepted.outcome).toBe("adapted");

    const updatedContent = store.pages.get("adrs/adr-007-auth-architecture")?.content ?? "";
    expect(updatedContent).toContain(originalSnippet);
    expect(updatedContent).toContain("## Addendum");
    expect(updatedContent).toContain("SAML 2.0 is now supported");

    await client.close();
    await server.close();
  });

  it("enforces QA signoff gate and supports multi-turn revision with freeform approval evidence", async () => {
    const store = createSeededWikiStore();
    const { server } = createWikiGardenerServer(store);
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    await server.connect(serverTransport);

    const client = await IntentClient.connect(clientTransport, { name: "assistant-pm-taylor" });

    const prop = await client.proposeIntent({
      goal: "Mark Enterprise SAML SSO (rm-sso) as shipped",
      rationale: "Code merged to main",
      details: "All PRs merged for rm-sso.",
      evidence: [],
    });
    expect(prop.outcome).toBe("negotiating");
    expect(store.roadmap.get("rm-sso")?.status).toBe("in_progress");

    const revised = await client.respondToIntent({
      intentId: prop.intentId,
      action: "revise",
      answers: { qa_approver: "Priya Nair (Security QA)" },
      additionalEvidence: [
        {
          source: "Security Pen-Test Signoff SEC-2026-88 (Priya Nair)",
          excerpt: "Zero High/Critical findings; approved for GA release.",
        },
      ],
    });
    expect(revised.outcome).toBe("accepted");
    expect(store.roadmap.get("rm-sso")?.status).toBe("shipped");
    expect(store.roadmap.get("rm-sso")?.qaSignoffBy).toContain("Priya Nair");

    await client.close();
    await server.close();
  });

  it("surfaces concurrent multi-agent conflicts via stale basedOnRevision instead of clobbering", async () => {
    const store = createSeededWikiStore();
    const { server } = createWikiGardenerServer(store);
    const [ct1, st1] = InMemoryTransport.createLinkedPair();
    await server.connect(st1);

    const salesClient = await IntentClient.connect(ct1, { name: "assistant-sales-maya" });

    const ctx = await salesClient.getContext({
      intent: "Check Acme renewal and SAML SSO launch date",
    });
    expect(ctx.revision).toBe("v1");

    // Engineering updates first with trusted transport auth context
    const engRes = await server.runtime.proposeIntent(
      {
        goal: "Update Enterprise SAML SSO (rm-sso) target date to 2026-09-22 after pen-test schedule",
        rationale: "Security pen-test finishes Sept 18",
        basedOnRevision: "v1",
      },
      { subject: "devon@lumencloud.dev", displayName: "Devon (Eng)", roles: ["Engineering"] },
    );
    expect(engRes.outcome).toBe("accepted");
    expect(store.roadmap.get("rm-sso")?.targetDate).toBe("2026-09-22");

    // Sales proposes on stale v1 -> conflict surfaced side-effect-free while negotiating!
    const versionBeforeClash = store.version;
    const salesRes = await salesClient.proposeIntent({
      goal: "Update Enterprise SAML SSO (rm-sso) launch date to Oct 15",
      rationale: "Promised mid-October to Acme VP Eng",
      basedOnRevision: "v1",
    });
    expect(salesRes.outcome).toBe("negotiating");
    expect(salesRes.negotiation?.conflicts?.length).toBeGreaterThan(0);
    expect(store.roadmap.get("rm-sso")?.targetDate).toBe("2026-09-22");
    expect(store.version).toBe(versionBeforeClash);
    expect(store.getOpenConflicts("rm-sso")).toHaveLength(0);

    // Accepting the counter-proposal commits the open conflict record cleanly
    const accepted = await salesClient.respondToIntent({
      intentId: salesRes.intentId,
      action: "accept_counter",
      expectedPlanHash: salesRes.negotiation?.counterProposal?.planHash,
    });
    expect(accepted.outcome).toBe("adapted");
    expect(store.roadmap.get("rm-sso")?.targetDate).toBe("2026-09-22");
    expect(store.getOpenConflicts("rm-sso")).toHaveLength(1);

    const nextCtx = await salesClient.getContext({
      intent: "Check Enterprise SAML SSO launch status",
    });
    expect(nextCtx.conflicts).toHaveLength(1);

    await salesClient.close();
    await server.close();
  });

  it("supports Gardener-to-Gardener sync with attested evidence and receipts", async () => {
    const store = createSeededWikiStore();
    const { server } = createWikiGardenerServer(store);
    const [ct, st] = InMemoryTransport.createLinkedPair();
    await server.connect(st);

    const crmAuthority = await IntentClient.connect(ct, { name: "crm-gardener-prod" });
    expect(crmAuthority.mode).toBe("extension");

    const ctx = await crmAuthority.getContext({
      intent: "Check Acme Corp current ARR and tier before syncing signed renewal",
      domains: ["accounts-db"],
      entityHints: ["Acme Corp"],
    });

    const syncRes = await crmAuthority.proposeIntent({
      goal: "Sync Acme Corp verified renewal: $125,000 ARR and enterprise_v2 tier",
      rationale: "Executed order form closed-won in CRM billing pipeline",
      details: "Signed Order Form OF-2026-305 upgrades Acme Corp to 900 seats on enterprise_v2.",
      basedOnRevision: ctx.revision,
      idempotencyKey: "crm-sync-of-2026-305",
      evidence: [
        {
          source: "CRM Billing Pipeline (Order Form OF-2026-305)",
          excerpt: "Verified signed ARR: $125,000 USD | Tier: enterprise_v2",
        },
      ],
    });

    expect(syncRes.outcome).toBe("accepted");
    expect(syncRes.receipt?.revision).toBe(store.version);
    expect(syncRes.receipt?.policiesChecked).toContain("arr-requires-evidence");
    expect(store.accounts.get("acc-acme")?.arrUsd).toBe(125000);
    expect(store.accounts.get("acc-acme")?.tier).toBe("enterprise_v2");
    expect(store.accounts.get("acc-acme")?.verificationStatus).toBe("verified");
    // Canonical Markdown page header MUST be updated atomically (no stale $95,000 / enterprise_v1 header!)
    const acmePage = store.pages.get("accounts/acme-corp")?.content ?? "";
    expect(acmePage).toContain("- **Current ARR**: $125,000 USD");
    expect(acmePage).toContain("- **Plan Tier**: `enterprise_v2`");
    expect(acmePage).not.toContain("- **Current ARR**: $95,000");
    expect(acmePage).not.toContain("- **Plan Tier**: `enterprise_v1`");

    await crmAuthority.close();
    await server.close();
  });

  it("exposes 10 standard tools on the Standard MCP baseline", async () => {
    const store = createSeededWikiStore();
    const crud = new CrudWikiMcpServer(store);
    const [ct, st] = InMemoryTransport.createLinkedPair();
    await crud.connect(st);
    const client = new Client({ name: "test-standard-client", version: "0.2.0" });
    await client.connect(ct);

    const tools = await client.listTools();
    expect(tools.tools).toHaveLength(10);

    await client.close();
    await crud.close();
  });
});
