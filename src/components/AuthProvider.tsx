"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { userCan, type ClientAuthUser } from "@/lib/auth-shared";
import type { ActionKey, ModuleKey } from "@/lib/employees";

interface AuthContextValue {
  user: ClientAuthUser | null;
  loading: boolean;
  authenticated: boolean;
  setupRequired: boolean;
  refreshAuth: () => Promise<ClientAuthUser | null>;
  logout: () => Promise<void>;
  can: (moduleKey: ModuleKey, action?: ActionKey) => boolean;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  loading: true,
  authenticated: false,
  setupRequired: false,
  refreshAuth: async () => null,
  logout: async () => {},
  can: () => false,
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<ClientAuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [setupRequired, setSetupRequired] = useState(false);

  const refreshAuth = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (!res.ok) {
        setUser(null);
        return null;
      }
      const data = await res.json();
      setSetupRequired(Boolean(data.setupRequired));
      const nextUser = (data.user as ClientAuthUser | null) ?? null;
      setUser(nextUser);
      return nextUser;
    } catch {
      setUser(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshAuth();
  }, [refreshAuth]);

  const logout = useCallback(async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    router.push("/login");
    router.refresh();
  }, [router]);

  const can = useCallback(
    (moduleKey: ModuleKey, action: ActionKey = "view") => userCan(user, moduleKey, action),
    [user]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        authenticated: Boolean(user),
        setupRequired,
        refreshAuth,
        logout,
        can,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
