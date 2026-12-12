import { Hono } from "hono";
import { readReceivables } from "../lib/receivables";
import { isEnabled, readFeatureFlags } from "../lib/feature-flags";
import { parseQuery, collectionQuerySchema } from "../validators";
import { ApiError, validationResponse } from "../lib/errors";
import type { AppEnv } from "../types/hono";

const collectionApp = new Hono<AppEnv>();

// GET /collection?sort=amount|age - Customers with a positive outstanding balance.
collectionApp.get("/", async (ctx) => {
  const { data: query, error } = parseQuery(
    ctx.req.query(),
    collectionQuerySchema,
  );
  if (error) return validationResponse(ctx, error);

  const user = ctx.get("user");
  const { withDb } = ctx.get("deps");

  // A disabled feature is unavailable, not merely hidden: the route answers
  // 404 so a client that ignores the flag cannot read the data either.
  const flags = await withDb(ctx, (db) => readFeatureFlags(db));
  if (!isEnabled(flags, "collection")) {
    throw new ApiError(404, "Collection is not available");
  }

  const ledger = await withDb(ctx, (db) => readReceivables(db, user.id));
  return ctx.json(ledger.collection(query.sort));
});

export default collectionApp;
