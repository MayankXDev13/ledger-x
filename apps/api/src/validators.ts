import { z } from "zod";
import { ApiError } from "./lib/errors";

export const uuidSchema = z.string().uuid("Must be a valid UUID");

export function assertUuid(value: string, field = "id"): string {
  const result = uuidSchema.safeParse(value);
  if (!result.success) {
    throw new ApiError(400, "Validation failed", {
      [field]: [`${field} must be a valid UUID`],
    });
  }
  return result.data;
}

const DATE_ONLY_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Parses an inclusive end/to date query parameter.
 * Date-only values (YYYY-MM-DD) expand to the end of that UTC day (23:59:59.999Z)
 * so transactions created during the end date are included rather than dropped.
 */
export function parseEndDate(value: string): Date {
  const trimmed = value.trim();
  if (DATE_ONLY_RE.test(trimmed)) {
    return new Date(`${trimmed}T23:59:59.999Z`);
  }
  return new Date(trimmed);
}

export const MAX_AMOUNT_RUPEES = 2_147_483_647;
export const MAX_PAGE = 10_000;

export const paymentMethodSchema = z.enum(["cash", "upi", "other"]);

export const createCustomerSchema = z.object({
  id: z.string().uuid("id must be a valid UUID").optional(),
  name: z.string().trim().min(1, "Name is required").max(120, "Name is too long"),
  phone: z.string().trim().min(1, "Phone is required").max(32, "Phone is too long"),
});

export const updateCustomerSchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  phone: z.string().trim().min(1).max(32).optional(),
});

export const createTransactionSchema = z.object({
  id: z.string().uuid("id must be a valid UUID").optional(),
  customerId: z.string().uuid("customerId must be a valid UUID"),
  amount: z
    .number()
    .int("amount must be a whole number of rupees")
    .positive("amount must be a positive number of rupees")
    .max(MAX_AMOUNT_RUPEES, "amount exceeds maximum supported value"),
  type: z.enum(["credit", "debit"]),
  paymentMethod: paymentMethodSchema.nullish(),
  note: z.string().max(500, "Note is too long").optional(),
});

export const updateTransactionSchema = z.object({
  amount: z
    .number()
    .int("amount must be a whole number of rupees")
    .positive("amount must be a positive number of rupees")
    .max(MAX_AMOUNT_RUPEES, "amount exceeds maximum supported value")
    .optional(),
  type: z.enum(["credit", "debit"]).optional(),
  paymentMethod: paymentMethodSchema.nullish(),
  note: z.string().max(500, "Note is too long").optional(),
});

const dateString = z
  .string()
  .refine((value) => !Number.isNaN(Date.parse(value)), "Invalid date");

export const auditQuerySchema = z
  .object({
    from: dateString.optional(),
    to: dateString.optional(),
    page: z.coerce.number().int().min(1).max(MAX_PAGE).default(1),
    pageSize: z.coerce.number().int().min(1).max(100).default(20),
  })
  .refine(
    (query) =>
      !query.from ||
      !query.to ||
      new Date(query.from).getTime() <= parseEndDate(query.to).getTime(),
    {
      message: "from must not be after to",
      path: ["from"],
    },
  );

export const transactionListQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).max(MAX_PAGE).default(1),
    pageSize: z.coerce.number().int().min(1).max(100).default(10),
    start: dateString.optional(),
    end: dateString.optional(),
  })
  .refine(
    (query) =>
      !query.start ||
      !query.end ||
      new Date(query.start).getTime() <= parseEndDate(query.end).getTime(),
    {
      message: "start must not be after end",
      path: ["start"],
    },
  );

export type TransactionListQuery = z.infer<typeof transactionListQuerySchema>;

const vpaSchema = z
  .string()
  .regex(
    /^[a-zA-Z0-9._-]{2,256}@[a-zA-Z]{2,64}$/,
    "UPI ID must look like handle@provider",
  );

export const THEME_PALETTE_IDS = [
  "bahi-terracotta",
  "sindoor-ledger",
  "kisan-brass",
  "chai-slate",
  "midnight-ink",
] as const;

export const LOGO_VARIANT_IDS = [
  "bahi-mark",
  "tally-cross",
  "rupee-seal",
  "flow-balance",
  "khatabook-grid",
] as const;

export const themePaletteSchema = z.enum(THEME_PALETTE_IDS);
export const logoVariantSchema = z.enum(LOGO_VARIANT_IDS);

export const settingsUpdateSchema = z.object({
  upiId: vpaSchema.nullish(),
  payeeName: z.string().min(1).max(100).nullish(),
  themePalette: themePaletteSchema.nullish(),
  logoVariant: logoVariantSchema.nullish(),
  onboardingCompleted: z.boolean().optional(),
  onboardingDismissed: z.boolean().optional(),
});

export const statementQuerySchema = z
  .object({
    start: dateString.optional(),
    end: dateString.optional(),
  })
  .refine(
    (query) =>
      !query.start ||
      !query.end ||
      new Date(query.start).getTime() <= parseEndDate(query.end).getTime(),
    {
      message: "start must not be after end",
      path: ["start"],
    },
  );

export const collectionQuerySchema = z.object({
  sort: z.enum(["amount", "age"]).default("amount"),
});

export const deleteAccountSchema = z.object({
  confirm: z.literal("DELETE", {
    message: 'confirm must be exactly "DELETE"',
  }),
});

type ParseResult<T> =
  | { data: T; error?: never }
  | { data?: never; error: z.ZodError };

export async function parseBody<T>(
  req: Request,
  schema: z.ZodType<T>,
): Promise<ParseResult<T>> {
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return {
      error: new z.ZodError([
        {
          code: "custom",
          path: [],
          message: "Request body must be valid JSON",
        },
      ]),
    };
  }
  const result = schema.safeParse(raw);
  if (!result.success) return { error: result.error };
  return { data: result.data };
}

export function parseQuery<T>(
  query: Record<string, string>,
  schema: z.ZodType<T>,
): ParseResult<T> {
  const result = schema.safeParse(query);
  if (!result.success) return { error: result.error };
  return { data: result.data };
}
