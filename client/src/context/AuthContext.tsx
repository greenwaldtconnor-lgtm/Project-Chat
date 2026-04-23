import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { apiFetch } from "../api/client";
import { useLocalStorage } from "../hooks/useLocalStorage";

export type Role = "CHATTER" | "MODERATOR" | "OWNER";
export type ThemePreference = "DARK" | "LIGHT";

export type User = {
  id: string;
  username: string;
  role: Role;
  themePreference: ThemePreference;
  isMobile: boolean;
};

type AuthContextValue = {
  user: User | null;
  token: string | null;
  loading: boolean;
  login: (mode: "login" | "register", username: string, password: string) => Promise<void>;
  logout: () => void;
  updateUser: (user: User) => void;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setToken] = useLocalStorage<string | null>("projectchat-token", null);
  const [user, setUser] = useLocalStorage<User | null>("projectchat-user", null);
  const [loading, setLoading] = useState(Boolean(token));

  useEffect(() => {
    if (!token) {
      setLoading(false);
      return;
    }

    apiFetch<{ user: User }>("/auth/me", { token })
      .then((data) => {
        setUser(data.user);
      })
      .catch(() => {
        setToken(null);
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, [token, setToken, setUser]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      token,
      loading,
      async login(mode, username, password) {
        const data = await apiFetch<{ token: string; user: User }>(`/auth/${mode}`, {
          method: "POST",
          body: { username, password }
        });
        setToken(data.token);
        setUser(data.user);
      },
      logout() {
        setToken(null);
        setUser(null);
      },
      updateUser(nextUser) {
        setUser(nextUser);
      }
    }),
    [loading, setToken, setUser, token, user]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return context;
}
