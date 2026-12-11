import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

import { api, TOKEN_KEY } from "@/src/api";
import { storage } from "@/src/utils/storage";

type User = { user_id: string; name: string; email: string; picture?: string };
type Ctx = {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  requestPasswordReset: (email: string) => Promise<string>;
  resetPassword: (token: string, password: string) => Promise<string>;
  completeOAuth: (ticket: string) => Promise<void>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<Ctx | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const token = await storage.secureGet(TOKEN_KEY, "");
        if (token) setUser((await api<{ user: User }>("/auth/me")).user);
      } catch {
        await storage.secureRemove(TOKEN_KEY);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const finish = useCallback(async (r: { session_token: string; user: User }) => {
    await storage.secureSet(TOKEN_KEY, r.session_token);
    setUser(r.user);
  }, []);

  const value = useMemo<Ctx>(
    () => ({
      user,
      loading,
      login: async (email, password) => finish(await api("/auth/login", { method: "POST", body: { email, password } })),
      register: async (name, email, password) =>
        finish(await api("/auth/register", { method: "POST", body: { name, email, password } })),
      requestPasswordReset: async (email) =>
        (await api<{ message: string }>("/auth/forgot-password", { method: "POST", body: { email } })).message,
      resetPassword: async (token, password) =>
        (await api<{ message: string }>("/auth/reset-password", { method: "POST", body: { token, password } })).message,
      completeOAuth: async (ticket) =>
        finish(await api("/auth/oauth/exchange", { method: "POST", body: { ticket } })),
      logout: async () => {
        try { await api("/auth/logout", { method: "POST" }); } catch {}
        await storage.secureRemove(TOKEN_KEY);
        setUser(null);
      },
    }),
    [user, loading, finish],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const c = useContext(AuthContext);
  if (!c) throw new Error("useAuth fora do AuthProvider");
  return c;
}
