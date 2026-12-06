import { Hono } from "hono";
import { eq } from "drizzle-orm";
import { userSettings } from "../db/schema";
import { ensureUserSettings } from "../lib/settings";
import { isEnabled, readFeatureFlags } from "../lib/feature-flags";
import { parseBody, settingsUpdateSchema } from "../validators";
import { ApiError, validationResponse } from "../lib/errors";
import type { AppEnv } from "../types/hono";

const settingsApp = new Hono<AppEnv>();

/**
 * The UPI configuration is gated by its own flag, so a disabled flag withholds
 * the values instead of handing them out.
 */
function serialize(
  settings: Awaited<ReturnType<typeof ensureUserSettings>>,
  includeUpi: boolean,
) {
  return {
    upiId: includeUpi ? settings.upiId : null,
    payeeName: includeUpi ? settings.payeeName : null,
    themePalette: settings.themePalette ?? null,
    logoVariant: settings.logoVariant ?? null,
    onboardingCompletedAt: settings.onboardingCompletedAt,
    onboardingDismissedAt: settings.onboardingDismissedAt,
  };
}

// GET /settings - UPI configuration and onboarding state for the caller.
settingsApp.get("/", async (ctx) => {
  const user = ctx.get("user");
  const { withDb } = ctx.get("deps");

  const flags = await withDb(ctx, (db) => readFeatureFlags(db));

  const settings = await withDb(ctx, (db) =>
    ensureUserSettings(db, user.id),
  );

  return ctx.json(serialize(settings, isEnabled(flags, "upi_collection")));
});

// PUT /settings - Partial update; null clears a field.
settingsApp.put("/", async (ctx) => {
  const { data: body, error } = await parseBody(
    ctx.req.raw,
    settingsUpdateSchema,
  );
  if (error) return validationResponse(ctx, error);

  const user = ctx.get("user");
  const { withDb } = ctx.get("deps");
  const now = new Date();

  const flags = await withDb(ctx, (db) => readFeatureFlags(db));
  const upiEnabled = isEnabled(flags, "upi_collection");
  if (
    !upiEnabled &&
    (body.upiId !== undefined || body.payeeName !== undefined)
  ) {
    throw new ApiError(403, "UPI collections are not available");
  }

  const updated = await withDb(ctx, async (db) => {
    await ensureUserSettings(db, user.id);

    const set: Record<string, unknown> = { updatedAt: now };

    if (body.upiId !== undefined) set.upiId = body.upiId ?? null;
    if (body.payeeName !== undefined) set.payeeName = body.payeeName ?? null;
    if (body.themePalette !== undefined) {
      set.themePalette = body.themePalette ?? null;
    }
    if (body.logoVariant !== undefined) {
      set.logoVariant = body.logoVariant ?? null;
    }
    if (body.onboardingCompleted !== undefined) {
      set.onboardingCompletedAt = body.onboardingCompleted ? now : null;
    }
    if (body.onboardingDismissed !== undefined) {
      set.onboardingDismissedAt = body.onboardingDismissed ? now : null;
    }

    const [row] = await db
      .update(userSettings)
      .set(set)
      .where(eq(userSettings.userId, user.id))
      .returning();

    return row;
  });

  if (!updated) throw new ApiError(500, "Settings update failed");

  return ctx.json(serialize(updated, upiEnabled));
});

export default settingsApp;
