import { z } from "zod";
import { MCP_INTENTS_METHODS, MCP_INTENTS_VERSION } from "./constants.js";

// ===========================================================================
// MCP Intents v0.2 — Minimal Core Schemas
//
// Design discipline:
//   - 3 primitives: intents/get_context, intents/propose, intents/respond
//   - 3 enums total: PolicySeverity, IntentOutcome, RespondAction
//   - Caller identity & auth piggyback on MCP OAuth 2.1 + ext-auth (no untrusted actor payload)
//   - Discovery rides in initialize.instructions (no required MCP Resources)
//   - Per-entity optimistic concurrency ETags (entityRevisions) + workspace revision
//   - Optional typed operations[] + dryRun preview + planHash-bound counter-proposals
//   - Async / human-approval deferral delegates to MCP Tasks (io.modelcontextprotocol/tasks)
// ===========================================================================

// ---------------------------------------------------------------------------
// The 3 Protocol Enums
// ---------------------------------------------------------------------------

export const PolicySeveritySchema = z.enum(["hard", "soft"]);
export type PolicySeverity = z.infer<typeof PolicySeveritySchema>;

export const IntentOutcomeSchema = z.enum([
  "accepted",
  "adapted",
  "negotiating",
  "rejected",
]);
export type IntentOutcome = z.infer<typeof IntentOutcomeSchema>;

export const RespondActionSchema = z.enum([
  "accept_counter",
  "revise",
  "cancel",
]);
export type RespondAction = z.infer<typeof RespondActionSchema>;

// ---------------------------------------------------------------------------
// Shared Primitives (Evidence, Typed Operations & Server Metadata)
// ---------------------------------------------------------------------------

export const EvidenceItemSchema = z.object({
  source: z
    .string()
    .min(1)
    .describe("Verifiable artifact reference (e.g. Order Form ID, QA attestation ID, URI)"),
  excerpt: z.string().optional().describe("Relevant excerpt or supporting fact"),
  uri: z.string().optional().describe("Optional link or URI for server-side resolution"),
});
export type EvidenceItem = z.infer<typeof EvidenceItemSchema>;

export const ProposedOperationSchema = z.object({
  entityId: z.string().min(1).describe("Target entity ID when known"),
  field: z.string().optional().describe("Specific field to mutate (optional)"),
  value: z.unknown().optional().describe("Proposed typed value (optional)"),
  ifMatch: z.string().optional().describe("Per-entity revision ETag precondition"),
});
export type ProposedOperation = z.infer<typeof ProposedOperationSchema>;

export const McpIntentsCapabilitySchema = z.object({
  version: z.string().default(MCP_INTENTS_VERSION),
  toolBridge: z.boolean().default(true),
  maxNegotiationRounds: z.number().int().min(1).max(10).default(3),
  supportsDryRun: z.boolean().default(true),
});
export type McpIntentsCapability = z.infer<typeof McpIntentsCapabilitySchema>;

/**
 * Server-side Authority (Gardener) descriptor used to generate `initialize.instructions`
 * and enforce runtime governance limits. Not a separate wire RPC.
 */
export const OwnedDomainSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  description: z.string().min(1),
});
export type OwnedDomain = z.infer<typeof OwnedDomainSchema>;

export const PolicyRuleSchema = z.object({
  id: z.string().min(1).describe("Stable policy ID cited in adaptations and rejections"),
  title: z.string().min(1),
  description: z.string().min(1),
  severity: PolicySeveritySchema.describe("hard = invariant gate; soft = authority may adapt"),
  domains: z.array(z.string()).optional(),
});
export type PolicyRule = z.infer<typeof PolicyRuleSchema>;

export const AuthorityConfigSchema = z.object({
  scopeId: z.string().min(1),
  name: z.string().min(1),
  description: z.string().min(1),
  revision: z.string().min(1),
  domains: z.array(OwnedDomainSchema),
  policies: z.array(PolicyRuleSchema),
  maxNegotiationRounds: z.number().int().min(1).max(10).default(3),
});
export type AuthorityConfig = z.infer<typeof AuthorityConfigSchema>;

// ---------------------------------------------------------------------------
// Primitive 1 — Read: intents/get_context (bridge tool: get_context)
// ---------------------------------------------------------------------------

export const ContextRequestSchema = z.object({
  intent: z
    .string()
    .min(1)
    .describe("What you are trying to understand, decide, or accomplish"),
  domains: z.array(z.string()).optional().describe("Optional domain hints"),
  entityHints: z.array(z.string()).optional().describe("Optional names or entity IDs"),
  maxItems: z.number().int().min(1).max(25).optional().describe("Optional max items cap"),
  tokenBudget: z.number().int().positive().optional().describe("Optional soft token budget hint"),
});
export type ContextRequest = z.infer<typeof ContextRequestSchema>;

export const ContextItemSchema = z.object({
  entityId: z.string().min(1),
  domain: z.string().min(1),
  title: z.string().min(1),
  excerpt: z.string().describe("Curated, task-relevant slice rather than a full raw dump"),
  relevance: z.string().optional().describe("Why this item was selected for the intent"),
  entityRevision: z.string().optional().describe("Per-entity ETag for fine-grained concurrency"),
  updatedAt: z.string(),
  verified: z.boolean().optional(),
});
export type ContextItem = z.infer<typeof ContextItemSchema>;

export const ApplicablePolicySchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  severity: PolicySeveritySchema,
  guidance: z.string(),
});
export type ApplicablePolicy = z.infer<typeof ApplicablePolicySchema>;

export const OpenConflictSchema = z.object({
  id: z.string().min(1),
  summary: z.string(),
  entityIds: z.array(z.string()),
  positions: z.array(
    z.object({
      claim: z.string(),
      source: z.string(),
      timestamp: z.string(),
    }),
  ),
});
export type OpenConflict = z.infer<typeof OpenConflictSchema>;

export const ContextResponseSchema = z.object({
  revision: z
    .string()
    .min(1)
    .describe("Workspace revision snapshot — pass as basedOnRevision or use entityRevisions"),
  entityRevisions: z
    .record(z.string(), z.string())
    .optional()
    .describe("Per-entity ETags keyed by entityId for fine-grained optimistic concurrency"),
  synthesis: z.string().describe("Concise, authoritative briefing curated for the intent"),
  items: z.array(ContextItemSchema),
  policies: z.array(ApplicablePolicySchema).default([]),
  conflicts: z.array(OpenConflictSchema).default([]),
  gaps: z.array(z.string()).default([]).describe("Known missing facts or pending approvals"),
});
export type ContextResponse = z.infer<typeof ContextResponseSchema>;

// ---------------------------------------------------------------------------
// Primitive 2 — Write: intents/propose (bridge tool: propose_intent)
// ---------------------------------------------------------------------------

export const ProposeIntentRequestSchema = z.object({
  goal: z.string().min(1).describe("The semantic change or action you intend"),
  rationale: z.string().min(1).describe("Why this change or action should happen"),
  details: z
    .string()
    .optional()
    .describe("Supporting prose, facts, or notes to incorporate"),
  operations: z
    .array(ProposedOperationSchema)
    .optional()
    .describe("Optional typed operations for deterministic machine-to-machine mutations"),
  suggestedTargets: z
    .array(z.string())
    .optional()
    .describe("Optional advisory hints; the authority owns final placement"),
  evidence: z.array(EvidenceItemSchema).optional().default([]),
  basedOnRevision: z
    .string()
    .optional()
    .describe("Workspace revision observed from get_context"),
  entityRevisions: z
    .record(z.string(), z.string())
    .optional()
    .describe("Per-entity ETags observed from get_context for fine-grained concurrency"),
  dryRun: z
    .boolean()
    .optional()
    .describe("When true, preview planned changes/adaptations without mutating state"),
  idempotencyKey: z
    .string()
    .optional()
    .describe("Optional principal-scoped caller key preventing duplicate commits on retry"),
});
export type ProposeIntentRequest = z.infer<typeof ProposeIntentRequestSchema>;

// ---------------------------------------------------------------------------
// Intent Resolution (4 Irreducible Outcomes)
// ---------------------------------------------------------------------------

export const AppliedChangeSchema = z.object({
  entityId: z.string().min(1),
  summary: z.string(),
  field: z.string().optional(),
  before: z.unknown().optional(),
  after: z.unknown().optional(),
});
export type AppliedChange = z.infer<typeof AppliedChangeSchema>;

export const AdaptationNoteSchema = z.object({
  policyId: z.string().min(1),
  description: z.string(),
  reason: z.string(),
});
export type AdaptationNote = z.infer<typeof AdaptationNoteSchema>;

export const NegotiationQuestionSchema = z.object({
  id: z.string().min(1),
  prompt: z.string(),
  required: z.boolean().default(true),
});
export type NegotiationQuestion = z.infer<typeof NegotiationQuestionSchema>;

export const DetectedConflictSchema = z.object({
  entityId: z.string().min(1),
  existingClaim: z.string(),
  proposedClaim: z.string(),
  existingSource: z.string().optional(),
});
export type DetectedConflict = z.infer<typeof DetectedConflictSchema>;

export const CounterProposalSchema = z.object({
  summary: z.string(),
  plannedChanges: z.array(z.string()),
  tradeoffs: z.string().optional(),
  planHash: z
    .string()
    .optional()
    .describe("Stable hash of this exact counter-proposal for binding caller consent"),
  basedOnEntityRevision: z
    .string()
    .optional()
    .describe("Entity ETag this counter-proposal was computed against"),
});
export type CounterProposal = z.infer<typeof CounterProposalSchema>;

export const NegotiationPayloadSchema = z.object({
  round: z.number().int().min(1),
  maxRounds: z.number().int().min(1),
  reason: z.string(),
  questions: z.array(NegotiationQuestionSchema).optional(),
  conflicts: z.array(DetectedConflictSchema).optional(),
  counterProposal: CounterProposalSchema.optional(),
});
export type NegotiationPayload = z.infer<typeof NegotiationPayloadSchema>;

export const RejectionPayloadSchema = z.object({
  policyIds: z.array(z.string()),
  reasons: z.array(z.string()),
  guidance: z.string().describe("Actionable guidance on how to submit a compliant intent"),
});
export type RejectionPayload = z.infer<typeof RejectionPayloadSchema>;

export const IntentReceiptSchema = z.object({
  intentId: z.string().min(1),
  revision: z.string().min(1),
  committedAt: z.string(),
  policiesChecked: z.array(z.string()),
});
export type IntentReceipt = z.infer<typeof IntentReceiptSchema>;

export const IntentResolutionSchema = z
  .object({
    intentId: z.string().min(1),
    outcome: IntentOutcomeSchema,
    summary: z.string(),
    revision: z.string().min(1),
    dryRun: z.boolean().optional(),
    changes: z.array(AppliedChangeSchema).optional(),
    adaptations: z.array(AdaptationNoteSchema).optional(),
    negotiation: NegotiationPayloadSchema.optional(),
    rejection: RejectionPayloadSchema.optional(),
    receipt: IntentReceiptSchema.optional(),
  })
  .superRefine((val, ctx) => {
    if (val.outcome === "negotiating" && !val.negotiation) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["negotiation"],
        message: "outcome='negotiating' MUST include a negotiation payload.",
      });
    }
    if (val.outcome === "adapted" && (!val.adaptations || val.adaptations.length === 0)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["adaptations"],
        message: "outcome='adapted' MUST include at least one adaptation note.",
      });
    }
    if (val.outcome === "rejected" && !val.rejection) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["rejection"],
        message: "outcome='rejected' MUST include a rejection payload.",
      });
    }
  });
export type IntentResolution = z.infer<typeof IntentResolutionSchema>;

// ---------------------------------------------------------------------------
// Primitive 3 — Negotiate: intents/respond (bridge tool: respond_to_intent)
// ---------------------------------------------------------------------------

export const RespondToIntentRequestSchema = z.object({
  intentId: z.string().min(1),
  action: RespondActionSchema,
  expectedPlanHash: z
    .string()
    .optional()
    .describe("Optional planHash echoed from counterProposal to bind consent to the exact offer"),
  answers: z.record(z.string(), z.string()).optional(),
  revisedGoal: z.string().optional(),
  revisedDetails: z.string().optional(),
  additionalEvidence: z.array(EvidenceItemSchema).optional(),
  note: z.string().optional(),
});
export type RespondToIntentRequest = z.infer<typeof RespondToIntentRequestSchema>;

// ---------------------------------------------------------------------------
// JSON-RPC Envelope Schemas (Layer 1: Native MCP Extension)
// ---------------------------------------------------------------------------

export const IntentsContextRpcRequestSchema = z.object({
  method: z.literal(MCP_INTENTS_METHODS.GET_CONTEXT),
  params: ContextRequestSchema,
});

export const IntentsProposeRpcRequestSchema = z.object({
  method: z.literal(MCP_INTENTS_METHODS.PROPOSE),
  params: ProposeIntentRequestSchema,
});

export const IntentsRespondRpcRequestSchema = z.object({
  method: z.literal(MCP_INTENTS_METHODS.RESPOND),
  params: RespondToIntentRequestSchema,
});
