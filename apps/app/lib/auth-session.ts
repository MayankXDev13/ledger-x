// Google-only sign-in via the Better Auth API handler (`/api/auth/*`).
// The Expo client opens the Google flow in the system browser and returns
// to the app via deep link (scheme "ledgerx" from app.json).
// The session token is persisted in AsyncStorage and sent as
// `Authorization: Bearer <token>` (unchanged contract; see docs/auth-migration.md).
import { createAuthClient } from "better-auth/react";
import { expoClient } from "@better-auth/expo/client";
// The Better Auth Expo plugin opens the OAuth flow with a *dynamic* import of
// `expo-web-browser`. Metro only bundles modules it can see statically, so
// without this import the sign-in throws "Requiring unknown module
// 'expo-web-browser'" the first time a user taps "Continue with Google".
import "expo-web-browser";
import * as SecureStore from "expo-secure-store";
import AsyncStorage from "@react-native-async-storage/async-storage";

const TOKEN_KEY = "ledgerx_session_token";
const CACHED_USER_KEY = "ledgerx_session_user";

function baseUrl(): string {
  const url = process.env.EXPO_PUBLIC_API_URL;
  if (!url) throw new Error("EXPO_PUBLIC_API_URL is not set");
  return url.replace(/\/$/, "");
}

// Determine the redirect scheme. ALWAYS use the app scheme from app.json.
// In Expo Go, Linking.createURL() automatically resolves this to an
// exp:// return URL, so the browser returns to Expo Go. Hardcoding "exp"
// here breaks the expo-origin header check on the server.
// If the standalone APK is also installed, Android routes ledgerx://
// to the APK instead of Expo Go — uninstall the APK while testing in Go.

export const authClient = createAuthClient({
  baseURL: `${baseUrl()}/api/auth`,
  plugins: [
    expoClient({
      scheme: "ledgerx",
      storage: SecureStore,
    }),
  ],
});

export async function getSessionToken(): Promise<string | null> {
  const secure = await SecureStore.getItemAsync(TOKEN_KEY).catch(() => null);
  if (secure) return secure;

  // One-time migration from legacy plaintext AsyncStorage into SecureStore.
  const legacy = await AsyncStorage.getItem(TOKEN_KEY).catch(() => null);
  if (legacy) {
    await SecureStore.setItemAsync(TOKEN_KEY, legacy).catch(() => undefined);
    await AsyncStorage.removeItem(TOKEN_KEY).catch(() => undefined);
    return legacy;
  }
  return null;
}

export async function setSessionToken(token: string | null): Promise<void> {
  if (token) {
    await SecureStore.setItemAsync(TOKEN_KEY, token);
    // Clean up any legacy plaintext entry.
    await AsyncStorage.removeItem(TOKEN_KEY).catch(() => undefined);
  } else {
    await Promise.allSettled([
      SecureStore.deleteItemAsync(TOKEN_KEY),
      AsyncStorage.removeItem(TOKEN_KEY),
    ]);
  }
}

export async function getAuthHeaders(): Promise<Record<string, string>> {
  const token = await getSessionToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export type SessionUser = {
  id: string;
  email: string;
  name?: string | null;
  image?: string | null;
};

/**
 * The outcome of asking the server who is signed in.
 *
 * `unreachable` is kept apart from `anonymous` on purpose: a dropped
 * connection must never sign a shopkeeper out of the app.
 */
export async function getCachedSessionUser(): Promise<SessionUser | null> {
  try {
    const raw = await AsyncStorage.getItem(CACHED_USER_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SessionUser>;
    if (typeof parsed.id === "string" && typeof parsed.email === "string") {
      return toSessionUser({
        id: parsed.id,
        email: parsed.email,
        name: parsed.name ?? null,
        image: parsed.image ?? null,
      });
    }
    return null;
  } catch {
    return null;
  }
}

export async function setCachedSessionUser(
  user: SessionUser | null,
): Promise<void> {
  try {
    if (user) {
      await AsyncStorage.setItem(CACHED_USER_KEY, JSON.stringify(user));
    } else {
      await AsyncStorage.removeItem(CACHED_USER_KEY);
    }
  } catch {
    // Non-fatal: cold-start offline cache is best-effort.
  }
}

export type SessionState =
  | { status: "authenticated"; user: SessionUser }
  | { status: "anonymous" }
  | { status: "unreachable"; cachedUser: SessionUser | null };

function toSessionUser(u: {
  id: string;
  email: string;
  name?: string | null;
  image?: string | null;
}): SessionUser {
  return {
    id: u.id,
    email: u.email,
    name: u.name ?? null,
    image: u.image ?? null,
  };
}

/**
 * Resolve the current session without ever signing the user out on a
 * network error.
 *
 * The session is read from the Better Auth client (cookie held in
 * SecureStore) and, as a fallback, from `GET /auth/me` with the stored
 * bearer token. The token is cleared only when the server rejects it.
 */
export async function revalidateSession(): Promise<SessionState> {
  // The client call can throw (no network) as well as return an error, and
  // neither means the session is gone.
  let result: Awaited<ReturnType<typeof authClient.getSession>> | null = null;
  try {
    result = await authClient.getSession();
  } catch {
    result = null;
  }

  if (result && !result.error && result.data?.user) {
    if (result.data.session?.token) {
      await setSessionToken(result.data.session.token);
    }
    const user = toSessionUser(
      result.data.user as Parameters<typeof toSessionUser>[0],
    );
    await setCachedSessionUser(user);
    return {
      status: "authenticated",
      user,
    };
  }

  const token = await getSessionToken();
  if (!token) {
    await setCachedSessionUser(null);
    return { status: "anonymous" };
  }

  let res: Response;
  try {
    res = await fetch(`${baseUrl()}/auth/me`, {
      headers: { Authorization: `Bearer ${token}` },
    });
  } catch {
    // The network is down. Keep the token and restore the cached user profile
    // so cold-starting offline never kicks a signed-in shopkeeper to login.
    return { status: "unreachable", cachedUser: await getCachedSessionUser() };
  }

  if (res.ok) {
    const u = (await res.json()) as {
      id: string;
      email: string;
      name?: string | null;
      image?: string | null;
    };
    const user = toSessionUser(u);
    await setCachedSessionUser(user);
    return { status: "authenticated", user };
  }

  if (res.status === 401 || res.status === 403) {
    await setSessionToken(null);
    await setCachedSessionUser(null);
    return { status: "anonymous" };
  }

  return { status: "unreachable", cachedUser: await getCachedSessionUser() };
}

export async function signInWithGoogle(): Promise<SessionUser> {
  await authClient.signIn.social({
    provider: "google",
    callbackURL: "/",
  });
  const user = await getSessionUser();
  if (!user) throw new Error("Google sign-in did not establish a session");
  await setCachedSessionUser(user);
  return user;
}

export async function signOut(): Promise<void> {
  const token = await getSessionToken();
  try {
    await Promise.allSettled([
      authClient.signOut(),
      token
        ? fetch(`${baseUrl()}/auth/logout`, {
            method: "POST",
            headers: { Authorization: `Bearer ${token}` },
          })
        : Promise.resolve(),
    ]);
  } catch {
    // Always complete local sign-out even when the device is offline.
  } finally {
    await setSessionToken(null);
    await setCachedSessionUser(null);
  }
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const result = await revalidateSession();
  return result.status === "authenticated" ? result.user : null;
}

