import crypto from "node:crypto";
import {
  AuthorityConfig,
  AuthorityConfigSchema,
  ContextRequest,
  ContextRequestSchema,
  ContextResponse,
  ContextResponseSchema,
  IntentOutcome,
  IntentResolution,
  IntentResolutionSchema,
  ProposeIntentRequest,
  ProposeIntentRequestSchema,
  RespondToIntentRequest,
  RespondToIntentRequestSchema,
} from "@icp/spec";

export const TERMINAL_OUTCOMES: ReadonlySet<IntentOutcome> = new Set([
  "accepted",
  "adapted",
  "rejected",
]);

/**
 * Trusted caller identity derived from MCP transport-layer authentication
 * (MCP OAuth 2.1 or `ext-auth` Client Credentials / Enterprise IdP) — never
 * self-reported in untrusted tool arguments.
 */
export interface AuthContext {
  subject?: string;
  clientId?: string;
  displayName?: string;
  roles?: string[];
  scopes?: string[];
}

export function principalIdOf(auth?: AuthContext): string | undefined {
  return auth?.subject ?? auth?.clientId;
}

export function computePayloadHash(payload: unknown): string {
  return crypto
    .createHash("sha256")
    .update(JSON.stringify(payload))
    .digest("hex")
    .slice(0, 16);
}

export interface IntentHistoryEntry {
  timestamp: string;
  event: "proposed" | "responded" | "resolved";
  payload: unknown;
}

export interface IntentRecord {
  intentId: string;
  proposal: ProposeIntentRequest;
  payloadHash: string;
  auth?: AuthContext;
  resolution: IntentResolution;
  roundsCompleted: number;
  createdAt: string;
  updatedAt: string;
  history: IntentHistoryEntry[];
  /**
   * Handler-defined private metadata (e.g., pending counter-proposal execution plan
   * and expected entity ETag) stored alongside the intent and never leaked on the wire.
   */
  internalState?: Record<string, unknown>;
}

export interface ProposalEvaluationContext {
  intentId: string;
  request: ProposeIntentRequest;
  auth?: AuthContext;
  config: AuthorityConfig;
  currentRevision: string;
  isStale: boolean;
  setInternalState: (state: Record<string, unknown>) => void;
}

export interface ResponseEvaluationContext {
  intentId: string;
  record: IntentRecord;
  request: RespondToIntentRequest;
  auth?: AuthContext;
  config: AuthorityConfig;
  currentRevision: string;
  nextRound: number;
  setInternalState: (state: Record<string, unknown>) => void;
}

export interface IntentHandler {
  getConfig(): Promise<AuthorityConfig> | AuthorityConfig;
  gatherContext(req: ContextRequest, auth?: AuthContext): Promise<ContextResponse>;
  evaluateProposal(ctx: ProposalEvaluationContext): Promise<IntentResolution>;
  evaluateResponse(ctx: ResponseEvaluationContext): Promise<IntentResolution>;
  onCancel?(record: IntentRecord, note?: string): Promise<void> | void;
}

export interface IntentTelemetryEvent {
  timestamp: string;
  operation: "context" | "propose" | "respond";
  durationMs: number;
  intentId?: string;
  outcome?: IntentOutcome;
  subject?: string;
}

/**
 * Minimal, agent-agnostic MCP Intents runtime (v0.2).
 * Enforces schema validation, principal-scoped idempotency with payload hashing,
 * responder ownership checks, planHash binding, bounded negotiation rounds,
 * optimistic concurrency checks, and audit trails around any IntentHandler
 * (Authority / Gardener).
 */
export class IntentRuntime {
  private readonly intents = new Map<string, IntentRecord>();
  private readonly idempotencyIndex = new Map<string, { intentId: string; payloadHash: string }>();
  private readonly inflightIdempotency = new Map<
    string,
    { payloadHash: string; promise: Promise<IntentResolution> }
  >();
  private readonly telemetry: IntentTelemetryEvent[] = [];
  private intentSeq = 0;

  constructor(private readonly handler: IntentHandler) {}

  async getConfig(): Promise<AuthorityConfig> {
    return AuthorityConfigSchema.parse(await this.handler.getConfig());
  }

  async gatherContext(rawReq: unknown, auth?: AuthContext): Promise<ContextResponse> {
    const start = Date.now();
    const req = ContextRequestSchema.parse(rawReq);
    const res = ContextResponseSchema.parse(await this.handler.gatherContext(req, auth));
    this.telemetry.push({
      timestamp: new Date().toISOString(),
      operation: "context",
      durationMs: Date.now() - start,
      subject: principalIdOf(auth),
    });
    return res;
  }

  async proposeIntent(rawReq: unknown, auth?: AuthContext): Promise<IntentResolution> {
    const start = Date.now();
    const req = ProposeIntentRequestSchema.parse(rawReq);
    const payloadHash = computePayloadHash({
      goal: req.goal,
      rationale: req.rationale,
      details: req.details,
      operations: req.operations,
      suggestedTargets: req.suggestedTargets,
      evidence: req.evidence,
      dryRun: req.dryRun,
    });
    const principalKey = principalIdOf(auth) ?? "__anonymous__";
    const scopedIdemKey = req.idempotencyKey
      ? `${principalKey}::${req.idempotencyKey}`
      : undefined;

    // Principal-scoped idempotency with payload-hash mismatch protection
    if (scopedIdemKey && !req.dryRun) {
      const existingEntry = this.idempotencyIndex.get(scopedIdemKey);
      if (existingEntry) {
        if (existingEntry.payloadHash !== payloadHash) {
          throw new Error(
            `Idempotency key "${req.idempotencyKey}" was already used with a different proposal payload.`,
          );
        }
        const existing = this.intents.get(existingEntry.intentId);
        if (existing) {
          return existing.resolution;
        }
      }
      const inflight = this.inflightIdempotency.get(scopedIdemKey);
      if (inflight) {
        if (inflight.payloadHash !== payloadHash) {
          throw new Error(
            `Idempotency key "${req.idempotencyKey}" is already in-flight with a different proposal payload.`,
          );
        }
        return inflight.promise;
      }
    }

    const execute = async (): Promise<IntentResolution> => {
      const config = await this.getConfig();
      const intentId = this.nextIntentId();
      const isStale = Boolean(req.basedOnRevision && req.basedOnRevision !== config.revision);

      let internalState: Record<string, unknown> | undefined;
      const resolution = IntentResolutionSchema.parse(
        await this.handler.evaluateProposal({
          intentId,
          request: req,
          auth,
          config,
          currentRevision: config.revision,
          isStale,
          setInternalState: (s) => {
            internalState = s;
          },
        }),
      );

      const now = new Date().toISOString();
      if (!req.dryRun) {
        const record: IntentRecord = {
          intentId,
          proposal: req,
          payloadHash,
          auth,
          resolution,
          roundsCompleted: resolution.outcome === "negotiating" ? 1 : 0,
          createdAt: now,
          updatedAt: now,
          internalState,
          history: [
            { timestamp: now, event: "proposed", payload: req },
            { timestamp: now, event: "resolved", payload: resolution },
          ],
        };

        this.intents.set(intentId, record);
        if (scopedIdemKey) {
          this.idempotencyIndex.set(scopedIdemKey, { intentId, payloadHash });
        }
      }

      this.telemetry.push({
        timestamp: now,
        operation: "propose",
        durationMs: Date.now() - start,
        intentId,
        outcome: resolution.outcome,
        subject: principalIdOf(auth),
      });
      return resolution;
    };

    const promise = execute();
    if (scopedIdemKey && !req.dryRun) {
      this.inflightIdempotency.set(scopedIdemKey, { payloadHash, promise });
      try {
        return await promise;
      } finally {
        this.inflightIdempotency.delete(scopedIdemKey);
      }
    }
    return promise;
  }

  async respondToIntent(rawReq: unknown, auth?: AuthContext): Promise<IntentResolution> {
    const start = Date.now();
    const req = RespondToIntentRequestSchema.parse(rawReq);
    const record = this.intents.get(req.intentId);
    if (!record) {
      throw new Error(`Intent not found: ${req.intentId}`);
    }

    // Principal ownership enforcement: a different authenticated caller cannot hijack/cancel
    const ownerPrincipal = principalIdOf(record.auth);
    const responderPrincipal = principalIdOf(auth);
    if (ownerPrincipal && responderPrincipal && ownerPrincipal !== responderPrincipal) {
      throw new Error(
        `Forbidden: principal "${responderPrincipal}" cannot respond to intent ${req.intentId} owned by "${ownerPrincipal}".`,
      );
    }
    if (ownerPrincipal && !responderPrincipal) {
      throw new Error(
        `Forbidden: unauthenticated caller cannot respond to intent ${req.intentId} owned by "${ownerPrincipal}".`,
      );
    }

    if (TERMINAL_OUTCOMES.has(record.resolution.outcome)) {
      throw new Error(
        `Intent ${req.intentId} is already in terminal outcome "${record.resolution.outcome}" and cannot accept further responses.`,
      );
    }

    const config = await this.getConfig();
    const now = new Date().toISOString();
    const effectiveAuth = auth ?? record.auth;

    // Bind accept_counter to expectedPlanHash when supplied by caller
    const offeredHash = record.resolution.negotiation?.counterProposal?.planHash;
    if (
      req.action === "accept_counter" &&
      req.expectedPlanHash &&
      offeredHash &&
      req.expectedPlanHash !== offeredHash
    ) {
      throw new Error(
        `Counter-proposal planHash mismatch for ${req.intentId}: expected "${req.expectedPlanHash}", offered "${offeredHash}".`,
      );
    }

    // Uniform cancel across all authorities (side-effect free)
    if (req.action === "cancel") {
      await this.handler.onCancel?.(record, req.note);
      const cancelled: IntentResolution = IntentResolutionSchema.parse({
        intentId: record.intentId,
        outcome: "rejected",
        summary: req.note
          ? `Intent cancelled by caller: ${req.note}`
          : "Intent cancelled by caller prior to commit.",
        revision: config.revision,
        rejection: {
          policyIds: ["caller-cancelled"],
          reasons: [req.note ?? "Caller cancelled open negotiation."],
          guidance: "Submit a new intent if you wish to retry later.",
        },
      });
      this.updateRecord(record, req, cancelled, record.roundsCompleted);
      this.telemetry.push({
        timestamp: now,
        operation: "respond",
        durationMs: Date.now() - start,
        intentId: record.intentId,
        outcome: cancelled.outcome,
        subject: principalIdOf(effectiveAuth),
      });
      return cancelled;
    }

    const nextRound = record.roundsCompleted + 1;

    // Enforce bounded negotiation rounds on revisions AND non-converging loops
    if (req.action === "revise" && nextRound > config.maxNegotiationRounds) {
      const capped: IntentResolution = IntentResolutionSchema.parse({
        intentId: record.intentId,
        outcome: "rejected",
        summary: `Negotiation failed to converge within ${config.maxNegotiationRounds} rounds.`,
        revision: config.revision,
        rejection: {
          policyIds: ["governance-max-rounds"],
          reasons: [`Exceeded maxNegotiationRounds (${config.maxNegotiationRounds}).`],
          guidance: "Gather fresh context and submit a revised intent with complete evidence.",
        },
      });
      this.updateRecord(record, req, capped, nextRound);
      return capped;
    }

    let nextInternalState = record.internalState;
    const resolution = IntentResolutionSchema.parse(
      await this.handler.evaluateResponse({
        intentId: record.intentId,
        record,
        request: req,
        auth: effectiveAuth,
        config,
        currentRevision: config.revision,
        nextRound,
        setInternalState: (s) => {
          nextInternalState = s;
        },
      }),
    );

    record.internalState = nextInternalState;
    this.updateRecord(record, req, resolution, nextRound);

    this.telemetry.push({
      timestamp: now,
      operation: "respond",
      durationMs: Date.now() - start,
      intentId: record.intentId,
      outcome: resolution.outcome,
      subject: principalIdOf(effectiveAuth),
    });
    return resolution;
  }

  listIntents(): IntentRecord[] {
    return Array.from(this.intents.values());
  }

  getIntentRecord(intentId: string): IntentRecord | undefined {
    return this.intents.get(intentId);
  }

  getTelemetry(): readonly IntentTelemetryEvent[] {
    return this.telemetry;
  }

  private updateRecord(
    record: IntentRecord,
    request: RespondToIntentRequest,
    resolution: IntentResolution,
    roundsCompleted: number,
  ): void {
    const now = new Date().toISOString();
    record.resolution = resolution;
    record.roundsCompleted = roundsCompleted;
    record.updatedAt = now;
    record.history.push(
      { timestamp: now, event: "responded", payload: request },
      { timestamp: now, event: "resolved", payload: resolution },
    );
  }

  private nextIntentId(): string {
    this.intentSeq += 1;
    const suffix = crypto.randomBytes(3).toString("hex");
    return `int_${String(this.intentSeq).padStart(4, "0")}_${suffix}`;
  }
}
