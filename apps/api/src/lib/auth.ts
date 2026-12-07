import type { AuthUser, VerifyToken } from "../types/hono";
import { getAuth } from "./better-auth";

/**
 * Bearer verification backed by Better Auth (Google-only). The `bearer()`
 * plugin converts `Authorization: Bearer <session-token>` into a session
 * lookup, so the historical Bearer contract is unchanged.
 */
export const verifyToken: VerifyToken = async (ctx, token) => {
  // Misconfiguration or database connection errors propagate as 500s
  // (logged by onError) rather than masquerading as 401 Invalid token.
  const { auth, connect, release } = getAuth(ctx.env);
  try {
    await connect();
    const headers = new Headers(ctx.req.raw.headers);
    if (token) {
      headers.set("Authorization", `Bearer ${token}`);
    }
    const result = await auth.api.getSession({ headers });
    if (!result?.user) return null;
    return {
      id: result.user.id,
      email: result.user.email,
      name: (result.user.name as string | undefined) ?? null,
      image: (result.user.image as string | undefined) ?? null,
    } as AuthUser;
  } finally {
    await release();
  }
};
