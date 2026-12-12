import { Hono } from "hono";
import { customerLedger } from "../lib/customer-ledger";
import { assertUuid, parseQuery, statementQuerySchema } from "../validators";
import { validationResponse } from "../lib/errors";
import type { AppEnv } from "../types/hono";

const statementsApp = new Hono<AppEnv>();

// GET /statements/customers/:id?start&end - Statement model for one customer.
statementsApp.get("/customers/:id", async (ctx) => {
  const id = assertUuid(ctx.req.param("id"));
  const { data: query, error } = parseQuery(
    ctx.req.query(),
    statementQuerySchema,
  );
  if (error) return validationResponse(ctx, error);

  const user = ctx.get("user");
  const { withDb } = ctx.get("deps");

  const result = await withDb(ctx, (db) =>
    customerLedger(db, user.id, id).statement(query),
  );

  return ctx.json(result);
});

export default statementsApp;
