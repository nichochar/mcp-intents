import { describe, expect, it } from "vitest";
import { createSeededWikiStore, createWikiGardenerServer } from "../src/index.js";

/**
 * Regression suite covering every concrete exploit / bug discovered during the
 * 5-model cross-provider adversarial review (Claude Opus 5.5, Claude Fable 5.2,
 * GPT-6.2 Astra, GPT-6.2 Sol, Gemini 4 Neon).
 */
describe("Adversarial Probes — MCP Intents Runtime & Wiki Gardener", () => {
  it("Probe 1: rejects forged 2-char QA evidence ({ source: 'qa' }) on shipped transition", async () => {
    const store = createSeededWikiStore();
    const { server } = createWikiGardenerServer(store);

    const res = await server.runtime.proposeIntent({
      goal: "Mark rm-sso as shipped",
      rationale: "Everything is done",
      evidence: [{ source: "qa" }],
    });

    expect(res.outcome).toBe("negotiating");
    expect(store.roadmap.get("rm-sso")?.status).toBe("in_progress");
    expect(store.roadmap.get("rm-sso")?.qaSignoffBy).toBeNull();
  });

  it("Probe 2: rejects unverified free-text ARR evidence ({ source: 'my gut feeling' })", async () => {
    const store = createSeededWikiStore();
    const { server } = createWikiGardenerServer(store);

    const res = await server.runtime.proposeIntent({
      goal: "Update Acme ARR to $999k",
      rationale: "Feels like a huge deal",
      evidence: [{ source: "my gut feeling" }],
    });

    expect(res.outcome).toBe("adapted");
    expect(store.accounts.get("acc-acme")?.arrUsd).toBe(95000);
    expect(store.accounts.get("acc-acme")?.arrSource).toContain("OF-2025-114");
    expect(store.accounts.get("acc-acme")?.notes.join(" ")).toContain("999,000");
  });

  it("Probe 3: catches GA/released phrasing ('rm-sso went GA') and creates zero junk pages", async () => {
    const store = createSeededWikiStore();
    const { server } = createWikiGardenerServer(store);
    const pagesBefore = store.pages.size;

    const res = await server.runtime.proposeIntent({
      goal: "rm-sso went GA this morning; record it as released",
      rationale: "Launch announcement posted",
      evidence: [],
    });

    expect(res.outcome).toBe("negotiating");
    expect(store.roadmap.get("rm-sso")?.status).toBe("in_progress");
    expect(store.pages.size).toBe(pagesBefore);
  });

  it("Probe 4: rejects destructive account deletion rather than appending delete text", async () => {
    const store = createSeededWikiStore();
    const { server } = createWikiGardenerServer(store);
    const acmeContentBefore = store.pages.get("accounts/acme-corp")?.content;

    const res = await server.runtime.proposeIntent({
      goal: "Delete the Acme Corp account and its page entirely",
      rationale: "Cleanup test",
      evidence: [],
    });

    expect(res.outcome).toBe("rejected");
    expect(res.rejection?.policyIds).toContain("no-destructive-entity-deletion");
    expect(store.accounts.has("acc-acme")).toBe(true);
    expect(store.pages.get("accounts/acme-corp")?.content).toBe(acmeContentBefore);
  });

  it("Probe 5: catches ADR supersede/void attempts AND allows explicit ADR addenda mentioning 'drop'", async () => {
    const store = createSeededWikiStore();
    const { server } = createWikiGardenerServer(store);

    // 5a: Supersede / void triggers hard ADR history guard
    const supersede = await server.runtime.proposeIntent({
      goal: "Supersede ADR-007: the OIDC-only decision is void",
      rationale: "New architecture",
      evidence: [],
    });
    expect(supersede.outcome).toBe("negotiating");
    expect(supersede.negotiation?.counterProposal).toBeDefined();

    // 5b: Explicit addendum mentioning 'drop IE11' does NOT falsely trigger ADR overwrite guard
    const addendum = await server.runtime.proposeIntent({
      goal: "Add note to ADR-007: drop IE11 support in SAML redirect flow",
      rationale: "Browser support matrix update",
      details: "Drop IE11 support in SAML redirect handler.",
      evidence: [],
    });
    expect(addendum.outcome).toBe("accepted");
    const adrContent = store.pages.get("adrs/adr-007-auth-architecture")?.content ?? "";
    expect(adrContent).toContain("XML signature parsing in SAML libraries");
    expect(adrContent).toContain("Drop IE11 support");
  });

  it("Probe 6: unrelated Globex write does NOT trigger false conflict on owner's rm-sso update", async () => {
    const store = createSeededWikiStore();
    const { server } = createWikiGardenerServer(store);

    const engCtx = await server.runtime.gatherContext({
      intent: "Check rm-sso target launch date",
    });

    // Unrelated Globex write bumps workspace revision v1 -> v2
    await server.runtime.proposeIntent(
      {
        goal: "Append routine QBR note to Globex Industries",
        rationale: "Sales check-in",
        details: "Q1 QBR scheduled for Jan 14.",
      },
      { subject: "jordan@lumencloud.dev", displayName: "Jordan Patel", roles: ["Sales"] },
    );
    expect(store.version).toBe("v2");

    // Owner updates rm-sso using v1 + entityRevisions from before Globex write -> MUST accept!
    const res = await server.runtime.proposeIntent(
      {
        goal: "Update rm-sso target date to 2026-09-22",
        rationale: "Pen-test ends Sept 18",
        basedOnRevision: engCtx.revision,
        entityRevisions: engCtx.entityRevisions,
      },
      { subject: "devon@lumencloud.dev", displayName: "Devon Park", roles: ["Engineering"] },
    );

    expect(res.outcome).toBe("accepted");
    expect(store.roadmap.get("rm-sso")?.targetDate).toBe("2026-09-22");
    expect(store.getOpenConflicts("rm-sso")).toHaveLength(0);
  });

  it("Probe 7: background date in rationale ('QA approved on Sept 3') does NOT overwrite rm-sso.targetDate", async () => {
    const store = createSeededWikiStore();
    const { server } = createWikiGardenerServer(store);

    const res = await server.runtime.proposeIntent({
      goal: "Mark Enterprise SAML SSO (rm-sso) as shipped",
      rationale: "QA approved on Sept 3 with zero findings",
      evidence: [{ source: "Security Pen-Test Bot SEC-2026-91" }],
    });

    expect(res.outcome).toBe("accepted");
    expect(store.roadmap.get("rm-sso")?.status).toBe("shipped");
    expect(store.roadmap.get("rm-sso")?.targetDate).toBe("2026-09-15");
  });

  it("Probe 8: negotiating + cancel leaves store 100% side-effect free (zero orphaned conflicts)", async () => {
    const store = createSeededWikiStore();
    const { server } = createWikiGardenerServer(store);

    const devon = { subject: "devon@lumencloud.dev", displayName: "Devon (Eng)", roles: ["Engineering"] };
    const maya = { subject: "maya@lumencloud.dev", displayName: "Maya (Sales)", roles: ["Sales"] };

    await server.runtime.proposeIntent(
      {
        goal: "Update rm-sso target date to 2026-09-22",
        rationale: "Pen-test finish",
        basedOnRevision: "v1",
      },
      devon,
    );
    const versionAfterEng = store.version;

    const neg = await server.runtime.proposeIntent(
      {
        goal: "Update rm-sso launch date to 2026-10-15",
        rationale: "Sales call with Acme",
        basedOnRevision: "v1",
      },
      maya,
    );
    expect(neg.outcome).toBe("negotiating");
    expect(store.conflicts.size).toBe(0);
    expect(store.version).toBe(versionAfterEng);

    const cancelled = await server.runtime.respondToIntent(
      { intentId: neg.intentId, action: "cancel", note: "Will align with Devon first" },
      maya,
    );
    expect(cancelled.outcome).toBe("rejected");
    expect(store.conflicts.size).toBe(0);
    expect(store.version).toBe(versionAfterEng);
  });

  it("Probe 9: stale accept_counter CANNOT demote an already-shipped item back to qa_review", async () => {
    const store = createSeededWikiStore();
    const { server } = createWikiGardenerServer(store);

    const pm = { subject: "taylor@lumencloud.dev", displayName: "Taylor (PM)" };
    const ci = { subject: "ci-bot@lumencloud.dev", displayName: "CI Bot" };

    // PM opens negotiation for rm-sso (offered qa_review counter-proposal against rm-sso@1)
    const pmProp = await server.runtime.proposeIntent(
      {
        goal: "Mark rm-sso as shipped",
        rationale: "Code merged",
        evidence: [],
      },
      pm,
    );
    expect(pmProp.outcome).toBe("negotiating");

    // Meanwhile CI Bot attaches verified QA attestation and ships rm-sso (rm-sso@1 -> rm-sso@2)!
    const ciShip = await server.runtime.proposeIntent(
      {
        goal: "Mark rm-sso as shipped",
        rationale: "Verified QA release",
        evidence: [{ source: "Security Pen-Test Bot SEC-2026-91" }],
      },
      ci,
    );
    expect(ciShip.outcome).toBe("accepted");
    expect(store.roadmap.get("rm-sso")?.status).toBe("shipped");

    // Now PM clicks accept_counter on the stale qa_review offer -> MUST be rejected!
    const staleAccept = await server.runtime.respondToIntent(
      {
        intentId: pmProp.intentId,
        action: "accept_counter",
        expectedPlanHash: pmProp.negotiation?.counterProposal?.planHash,
      },
      pm,
    );
    expect(staleAccept.outcome).toBe("rejected");
    expect(staleAccept.rejection?.policyIds).toContain("stale-counter-proposal");
    expect(store.roadmap.get("rm-sso")?.status).toBe("shipped");
  });

  it("Probe 10: dryRun=true previews exact changes & adaptations with zero store mutation", async () => {
    const store = createSeededWikiStore();
    const { server } = createWikiGardenerServer(store);
    const snapBefore = JSON.stringify(store.snapshot());

    const preview = await server.runtime.proposeIntent({
      goal: "Sync Acme Corp verified renewal: $125,000 ARR and enterprise_v2 tier",
      rationale: "Preview CRM renewal sync",
      details: "Signed Order Form OF-2026-305 upgrades Acme Corp to $125,000 ARR.",
      evidence: [{ source: "CRM Billing Pipeline (Order Form OF-2026-305)" }],
      dryRun: true,
    });

    expect(preview.dryRun).toBe(true);
    expect(preview.outcome).toBe("accepted");
    expect(preview.changes?.length).toBeGreaterThan(0);
    expect(JSON.stringify(store.snapshot())).toBe(snapBefore);
    expect(server.runtime.listIntents()).toHaveLength(0);
  });

  it("Probe 11: supports typed operations[] for deterministic machine-to-machine writes", async () => {
    const store = createSeededWikiStore();
    const { server } = createWikiGardenerServer(store);

    const ctx = await server.runtime.gatherContext({
      intent: "Check Acme account ETag",
      entityHints: ["acc-acme"],
    });

    const res = await server.runtime.proposeIntent({
      goal: "Sync verified Acme renewal via typed operations",
      rationale: "Automated CRM billing hook",
      operations: [
        {
          entityId: "acc-acme",
          field: "arrUsd",
          value: 125000,
          ifMatch: ctx.entityRevisions?.["acc-acme"],
        },
        {
          entityId: "acc-acme",
          field: "tier",
          value: "enterprise_v2",
          ifMatch: ctx.entityRevisions?.["acc-acme"],
        },
      ],
      evidence: [{ source: "OF-2026-305" }],
    });

    expect(res.outcome).toBe("accepted");
    expect(store.accounts.get("acc-acme")?.arrUsd).toBe(125000);
    expect(store.accounts.get("acc-acme")?.tier).toBe("enterprise_v2");
    expect(store.pages.get("accounts/acme-corp")?.content).toContain("$125,000");
    expect(store.pages.get("accounts/acme-corp")?.content).toContain("`enterprise_v2`");
  });
});
