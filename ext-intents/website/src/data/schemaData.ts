export interface SchemaFieldRow {
  name: string;
  type: string;
  required: boolean;
  description: string;
}

export interface PrimitiveSpecDef {
  id: "context" | "propose" | "respond" | "resolution";
  label: string;
  nativeMethod: string;
  bridgeTool: string;
  summary: string;
  requestFields: SchemaFieldRow[];
  tsType: string;
  jsonSchema: string;
}

export const PRIMITIVE_SPECS: PrimitiveSpecDef[] = [
  {
    id: "context",
    label: "intents/context",
    nativeMethod: "intents/context",
    bridgeTool: "request_context",
    summary:
      "Gather a curated, task-scoped briefing with applicable policies, open conflicts, knowledge gaps, and an optimistic concurrency revision token.",
    requestFields: [
      {
        name: "intent",
        type: "string",
        required: true,
        description: "What you are trying to understand, decide, or accomplish.",
      },
      {
        name: "domains",
        type: "string[]",
        required: false,
        description: "Optional owned domain hints (e.g. ['accounts-db', 'roadmap-db']).",
      },
      {
        name: "entityHints",
        type: "string[]",
        required: false,
        description: "Optional entity IDs, names, or slugs (e.g. ['Acme Corp', 'rm-sso']).",
      },
      {
        name: "tokenBudget",
        type: "integer (> 0)",
        required: false,
        description: "Optional soft token budget hint advising briefing compression.",
      },
    ],
    tsType: `interface ContextRequest {
  intent: string;
  domains?: string[];
  entityHints?: string[];
  tokenBudget?: number;
}

interface ContextResponse {
  revision: string;        // Pass as basedOnRevision on proposals
  synthesis: string;       // Authoritative, intent-scoped briefing
  items: Array<{
    entityId: string;
    domain: string;
    title: string;
    excerpt: string;
    updatedAt: string;
    verified?: boolean;
  }>;
  policies: Array<{
    id: string;
    title: string;
    severity: "hard" | "soft";
    guidance: string;
  }>;
  conflicts: Array<{
    id: string;
    summary: string;
    entityIds: string[];
    positions: Array<{ claim: string; source: string; timestamp: string }>;
  }>;
  gaps: string[];
}`,
    jsonSchema: `{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "title": "ContextRequest",
  "type": "object",
  "required": ["intent"],
  "properties": {
    "intent": { "type": "string", "minLength": 1 },
    "domains": { "type": "array", "items": { "type": "string" } },
    "entityHints": { "type": "array", "items": { "type": "string" } },
    "tokenBudget": { "type": "integer", "exclusiveMinimum": 0 }
  },
  "additionalProperties": false
}`,
  },
  {
    id: "propose",
    label: "intents/propose",
    nativeMethod: "intents/propose",
    bridgeTool: "propose_intent",
    summary:
      "Propose a semantic change or action with rationale, verifiable evidence, and optimistic concurrency revision. Only the Authority commits underlying state.",
    requestFields: [
      {
        name: "goal",
        type: "string",
        required: true,
        description: "The semantic change or action you intend.",
      },
      {
        name: "rationale",
        type: "string",
        required: true,
        description: "Why this change or action should happen.",
      },
      {
        name: "details",
        type: "string",
        required: false,
        description: "Supporting prose, structured facts, or notes to incorporate.",
      },
      {
        name: "suggestedTargets",
        type: "string[]",
        required: false,
        description: "Advisory entity/page hints only; the Authority owns canonical placement.",
      },
      {
        name: "evidence",
        type: "EvidenceItem[]",
        required: false,
        description: "Citations, signed order forms, QA tickets, or deep links ({ source, excerpt?, uri? }).",
      },
      {
        name: "basedOnRevision",
        type: "string",
        required: false,
        description: "Revision observed from intents/context for stale-write conflict detection.",
      },
      {
        name: "idempotencyKey",
        type: "string",
        required: false,
        description: "Caller-chosen retry key preventing duplicate commits on transport retry.",
      },
    ],
    tsType: `interface EvidenceItem {
  source: string;
  excerpt?: string;
  uri?: string;
}

interface ProposeIntentRequest {
  goal: string;
  rationale: string;
  details?: string;
  suggestedTargets?: string[];
  evidence?: EvidenceItem[];
  basedOnRevision?: string;
  idempotencyKey?: string;
}`,
    jsonSchema: `{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "title": "ProposeIntentRequest",
  "type": "object",
  "required": ["goal", "rationale"],
  "properties": {
    "goal": { "type": "string", "minLength": 1 },
    "rationale": { "type": "string", "minLength": 1 },
    "details": { "type": "string" },
    "suggestedTargets": { "type": "array", "items": { "type": "string" } },
    "evidence": {
      "type": "array",
      "default": [],
      "items": {
        "type": "object",
        "required": ["source"],
        "properties": {
          "source": { "type": "string", "minLength": 1 },
          "excerpt": { "type": "string" },
          "uri": { "type": "string" }
        }
      }
    },
    "basedOnRevision": { "type": "string" },
    "idempotencyKey": { "type": "string" }
  },
  "additionalProperties": false
}`,
  },
  {
    id: "respond",
    label: "intents/respond",
    nativeMethod: "intents/respond",
    bridgeTool: "respond_to_intent",
    summary:
      "Continue an open negotiating intent: atomically accept the Authority's counter-proposal, revise with answers/evidence, or cancel cleanly.",
    requestFields: [
      {
        name: "intentId",
        type: "string",
        required: true,
        description: "Server-assigned identifier of an open negotiating intent.",
      },
      {
        name: "action",
        type: '"accept_counter" | "revise" | "cancel"',
        required: true,
        description: "Bounded negotiation action enum.",
      },
      {
        name: "answers",
        type: "Record<string, string>",
        required: false,
        description: "Answers keyed by negotiation.questions[].id.",
      },
      {
        name: "revisedGoal",
        type: "string",
        required: false,
        description: "Updated semantic goal when action is 'revise'.",
      },
      {
        name: "revisedDetails",
        type: "string",
        required: false,
        description: "Updated supporting details when action is 'revise'.",
      },
      {
        name: "additionalEvidence",
        type: "EvidenceItem[]",
        required: false,
        description: "Newly attached verifiable citations or signoff attestations.",
      },
      {
        name: "note",
        type: "string",
        required: false,
        description: "Optional caller note or cancellation reason.",
      },
    ],
    tsType: `interface RespondToIntentRequest {
  intentId: string;
  action: "accept_counter" | "revise" | "cancel";
  answers?: Record<string, string>;
  revisedGoal?: string;
  revisedDetails?: string;
  additionalEvidence?: EvidenceItem[];
  note?: string;
}`,
    jsonSchema: `{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "title": "RespondToIntentRequest",
  "type": "object",
  "required": ["intentId", "action"],
  "properties": {
    "intentId": { "type": "string", "minLength": 1 },
    "action": { "type": "string", "enum": ["accept_counter", "revise", "cancel"] },
    "answers": { "type": "object", "additionalProperties": { "type": "string" } },
    "revisedGoal": { "type": "string" },
    "revisedDetails": { "type": "string" },
    "additionalEvidence": { "type": "array", "items": { "$ref": "#/$defs/EvidenceItem" } },
    "note": { "type": "string" }
  },
  "additionalProperties": false
}`,
  },
  {
    id: "resolution",
    label: "IntentResolution",
    nativeMethod: "Response Envelope",
    bridgeTool: "structuredContent",
    summary:
      "Uniform resolution payload returned by both intents/propose and intents/respond across all 4 irreducible outcomes.",
    requestFields: [
      {
        name: "intentId",
        type: "string",
        required: true,
        description: "Unique server-assigned lifecycle identifier (e.g. int_0001_a4f1b2).",
      },
      {
        name: "outcome",
        type: '"accepted" | "adapted" | "negotiating" | "rejected"',
        required: true,
        description: "One of the 4 irreducible protocol outcomes.",
      },
      {
        name: "summary",
        type: "string",
        required: true,
        description: "Concise explanation of the decision or applied changes.",
      },
      {
        name: "revision",
        type: "string",
        required: true,
        description: "Current Authority revision after evaluation (incremented upon commit).",
      },
      {
        name: "changes",
        type: "AppliedChange[]",
        required: false,
        description: "Committed { entityId, summary } mutations (present on accepted/adapted).",
      },
      {
        name: "adaptations",
        type: "AdaptationNote[]",
        required: false,
        description: "Policy adjustments { policyId, description, reason } (MUST be non-empty on adapted).",
      },
      {
        name: "negotiation",
        type: "NegotiationPayload",
        required: false,
        description: "Required when negotiating: round, maxRounds, reason, questions?, conflicts?, counterProposal?.",
      },
      {
        name: "rejection",
        type: "RejectionPayload",
        required: false,
        description: "Required when rejected: policyIds[], reasons[], and actionable guidance.",
      },
      {
        name: "receipt",
        type: "IntentReceipt",
        required: false,
        description: "Immutable commit audit record: { intentId, revision, committedAt, policiesChecked }.",
      },
    ],
    tsType: `interface IntentResolution {
  intentId: string;
  outcome: "accepted" | "adapted" | "negotiating" | "rejected";
  summary: string;
  revision: string;
  changes?: Array<{ entityId: string; summary: string }>;
  adaptations?: Array<{ policyId: string; description: string; reason: string }>;
  negotiation?: {
    round: number;
    maxRounds: number;
    reason: string;
    questions?: Array<{ id: string; prompt: string; required: boolean }>;
    conflicts?: Array<{
      entityId: string;
      existingClaim: string;
      proposedClaim: string;
      existingSource?: string;
    }>;
    counterProposal?: {
      summary: string;
      plannedChanges: string[];
      tradeoffs?: string;
    };
  };
  rejection?: {
    policyIds: string[];
    reasons: string[];
    guidance: string;
  };
  receipt?: {
    intentId: string;
    revision: string;
    committedAt: string;
    policiesChecked: string[];
  };
}`,
    jsonSchema: `{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "title": "IntentResolution",
  "type": "object",
  "required": ["intentId", "outcome", "summary", "revision"],
  "properties": {
    "intentId": { "type": "string", "minLength": 1 },
    "outcome": { "type": "string", "enum": ["accepted", "adapted", "negotiating", "rejected"] },
    "summary": { "type": "string" },
    "revision": { "type": "string", "minLength": 1 },
    "changes": { "type": "array" },
    "adaptations": { "type": "array" },
    "negotiation": { "type": "object" },
    "rejection": { "type": "object" },
    "receipt": { "type": "object" }
  }
}`,
  },
];
