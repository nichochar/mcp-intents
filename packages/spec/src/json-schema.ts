import { z } from "zod";
import {
  ContextRequestSchema,
  ContextResponseSchema,
  IntentResolutionSchema,
  ProposeIntentRequestSchema,
  RespondToIntentRequestSchema,
} from "./schemas.js";

/**
 * Exports standard JSON Schema definitions for language-agnostic interoperability.
 */
export function exportProtocolJsonSchemas(): Record<string, Record<string, unknown>> {
  return {
    ContextRequest: z.toJSONSchema(ContextRequestSchema) as Record<string, unknown>,
    ContextResponse: z.toJSONSchema(ContextResponseSchema) as Record<string, unknown>,
    ProposeIntentRequest: z.toJSONSchema(ProposeIntentRequestSchema) as Record<string, unknown>,
    RespondToIntentRequest: z.toJSONSchema(RespondToIntentRequestSchema) as Record<string, unknown>,
    IntentResolution: z.toJSONSchema(IntentResolutionSchema) as Record<string, unknown>,
  };
}
