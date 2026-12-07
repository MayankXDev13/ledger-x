import type { Context } from "hono";
import type { ContentfulStatusCode } from "hono/utils/http-status";
import type { ZodError } from "zod";
import type { AppEnv } from "../types/hono";

export type ErrorDetails = Record<string, string[] | undefined>;

export class ApiError extends Error {
  constructor(
    public readonly status: ContentfulStatusCode,
    message: string,
    public readonly details?: ErrorDetails,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export function validationResponse(ctx: Context<AppEnv>, error: ZodError) {
  const { fieldErrors, formErrors } = error.flatten();
  const details: ErrorDetails = { ...(fieldErrors as ErrorDetails) };
  if (formErrors.length > 0) {
    details._form = formErrors;
  }
  return ctx.json(
    {
      error: "Validation failed",
      details,
    },
    400,
  );
}

export function isUniqueViolation(error: unknown): boolean {
  let current: unknown = error;
  for (let depth = 0; depth < 5 && current && typeof current === "object"; depth += 1) {
    if ("code" in current && (current as { code?: unknown }).code === "23505") {
      return true;
    }
    current = "cause" in current ? (current as { cause?: unknown }).cause : null;
  }
  return false;
}
