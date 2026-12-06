import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { AppState } from "react-native";
import { useQueryClient } from "@tanstack/react-query";
import {
  revalidateSession,
  setCachedSessionUser,
  signOut as signOutSession,
  type SessionUser,
} from "@/lib/auth-session";
import { clearAppLock } from "@/lib/app-lock";
import { clearQueue } from "@/lib/offline-queue";

export interface SessionValue {
  user: SessionUser | null;
  session: { user: SessionUser } | null;
  loading: boolean;
  refresh: () => Promise<void>;
  completeSignIn: (user: SessionUser) => void;
  signOut: () => Promise<void>;
}

const SessionContext = createContext<SessionValue | null>(null);

/**
 * Resolves the signed-in session once for the whole app.
 *
 * Before this existed every screen that called `useAuth()` ran its own
 * `getSessionUser()` round-trip, so a cold start made five identical requests
 * and each screen could disagree about whether the user was signed in.
 *
 * The provider is also the only place that knows the session is current: the
 * Google flow runs in the system browser, so the app has to re-resolve the
 * session when it comes back before anything decides where to route.
 */
export function SessionProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState<SessionUser | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const result = await revalidateSession();
      if (result.status === "authenticated") {
        // Keep object reference stable across foreground revalidations so
        // downstream consumers like AppLockGate do not treat it as a new login.
        setUser((prev) =>
          prev &&
          prev.id === result.user.id &&
          prev.email === result.user.email &&
          prev.name === result.user.name &&
          prev.image === result.user.image
            ? prev
            : result.user,
        );
      } else if (result.status === "anonymous") {
        // The session is gone, so device-local lock, offline queue, and cached data go with it.
        await clearAppLock();
        await clearQueue().catch(() => undefined);
        queryClient.clear();
        setUser(null);
      } else if (result.status === "unreachable" && result.cachedUser) {
        // Cold-starting offline restores the last verified user profile so the
        // shopkeeper can keep working offline instead of being sent to login.
        setUser((prev) => prev ?? result.cachedUser);
      }
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, [queryClient]);

  /**
   * Takes over the user returned by the Google flow. The session is
   * established on the server before this runs, so the app can navigate
   * immediately instead of waiting for another round trip.
   */
  const completeSignIn = useCallback((next: SessionUser) => {
    void setCachedSessionUser(next);
    setUser(next);
    setLoading(false);
  }, []);

  const signOut = useCallback(async () => {
    await signOutSession();
    // The lock and offline queue belong to the session: clear both so a
    // signed-out or switched account never replays or views prior user data.
    await clearAppLock();
    await clearQueue().catch(() => undefined);
    queryClient.clear();
    setUser(null);
  }, [queryClient]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  // The OAuth flow hands the app back from the browser. Re-resolve the
  // session when the app becomes active again so a signed-out or revoked
  // session is reflected before the next navigation decision.
  const userRef = useRef<SessionUser | null>(null);
  useEffect(() => {
    userRef.current = user;
  }, [user]);

  useEffect(() => {
    let previous = AppState.currentState;
    const subscription = AppState.addEventListener("change", (next) => {
      const resumed = previous !== "active" && next === "active";
      previous = next;
      if (resumed && userRef.current) void refresh();
    });
    return () => subscription.remove();
  }, [refresh]);

  const value = useMemo<SessionValue>(
    () => ({
      user,
      session: user ? { user } : null,
      loading,
      refresh,
      completeSignIn,
      signOut,
    }),
    [user, loading, refresh, completeSignIn, signOut],
  );

  return (
    <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
  );
}

/** The shared session. Throws if used outside the provider. */
export function useSession(): SessionValue {
  const value = useContext(SessionContext);
  if (!value) {
    throw new Error("useSession must be used inside a SessionProvider");
  }
  return value;
}
