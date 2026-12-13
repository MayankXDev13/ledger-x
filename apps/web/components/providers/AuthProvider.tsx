"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import {
  UNAUTHORIZED_EVENT,
  getToken,
  loadSession,
  logout as apiLogout,
  me,
  setToken,
  type SessionUser,
} from "@/lib/auth";

export interface AuthContextValue {
  user: SessionUser | null;
  loading: boolean;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState<SessionUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    // After Google OAuth callback, the API appends the bearer token to the
    // redirect URL as a hash fragment: /dashboard#token=<session-token>.
    let hashToken: string | null = null;
    if (typeof window !== "undefined" && window.location.hash) {
      const params = new URLSearchParams(window.location.hash.slice(1));
      hashToken = params.get("token");
      if (hashToken) {
        setToken(hashToken);
        window.history.replaceState(
          null,
          "",
          window.location.pathname + window.location.search,
        );
      }
    }

    const resolve = async () => {
      try {
        if (hashToken) {
          try {
            const resolved = await me(hashToken);
            if (active) setUser(resolved);
          } catch {
            // Invalid or expired hash token — clear it so it does not linger.
            setToken(null);
            if (active) setUser(null);
          }
          return;
        }

        const sessionUser = await loadSession();
        if (sessionUser) {
          if (active) setUser(sessionUser);
          return;
        }

        if (!getToken()) {
          if (active) setUser(null);
          return;
        }

        try {
          const resolved = await me();
          if (active) setUser(resolved);
        } catch {
          // Stored token is expired or revoked — remove it so it does not linger.
          setToken(null);
          if (active) setUser(null);
        }
      } catch {
        if (active) setUser(null);
      } finally {
        if (active) setLoading(false);
      }
    };

    void resolve();

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const handleUnauthorized = () => {
      queryClient.clear();
      setUser(null);
      setLoading(false);
      if (pathname !== "/login" && pathname !== "/") {
        router.replace("/login");
      }
    };

    window.addEventListener(UNAUTHORIZED_EVENT, handleUnauthorized);
    return () => {
      window.removeEventListener(UNAUTHORIZED_EVENT, handleUnauthorized);
    };
  }, [pathname, queryClient, router]);

  const signOut = useCallback(async () => {
    await apiLogout();
    queryClient.clear();
    setUser(null);
  }, [queryClient]);

  const value = useMemo<AuthContextValue>(
    () => ({ user, loading, signOut }),
    [user, loading, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuthContext(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside an AuthProvider");
  }
  return ctx;
}
