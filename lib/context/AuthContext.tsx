"use client";

import { createContext, useContext, useEffect, useMemo, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { apiJson } from "@/lib/api";

const DAY = 24 * 60 * 60 * 1000;

export interface User {
  id: string;
  email: string;
}

interface AuthContextType {
  user: User | null;
  loading: boolean;
  login: (token: string, userData: User) => void;
  logout: () => void;
  getToken: () => string | null;
}

const AuthContext = createContext<AuthContextType>({ user: null, loading: true, login: () => {}, logout: () => {}, getToken: () => null });

// The signed-in user lives in the browser's storage. These let React follow it, in this tab and in others.
const listeners = new Set<() => void>();
const changed = () => listeners.forEach((listener) => listener());
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => { listeners.delete(listener); window.removeEventListener("storage", listener); };
};
const storedUser = () => (localStorage.getItem("collabmusic_token") ? localStorage.getItem("collabmusic_user") : null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const stored = useSyncExternalStore(subscribe, storedUser, () => null);
  // On the server nobody is known yet, so pages wait instead of flashing the signed-out view
  const loading = useSyncExternalStore(subscribe, () => false, () => true);
  const user = useMemo<User | null>(() => (stored ? JSON.parse(stored) : null), [stored]);

  // A login runs out two weeks after it was made. Once a day, a login in use is swapped for a fresh one,
  // so only someone who stays away for two weeks has to sign in again.
  useEffect(() => {
    if (!user) return;
    const last = Number(localStorage.getItem("collabmusic_fresh") || 0);
    if (Date.now() - last < DAY) return;
    localStorage.setItem("collabmusic_fresh", String(Date.now()));
    apiJson<{ token: string }>("/auth/refresh", "POST").then(({ token }) => {
      if (localStorage.getItem("collabmusic_token")) localStorage.setItem("collabmusic_token", token);
    }, () => {});
  }, [user]);

  const value = useMemo<AuthContextType>(() => ({
    user,
    loading,
    login: (token, userData) => {
      localStorage.setItem("collabmusic_token", token);
      localStorage.setItem("collabmusic_user", JSON.stringify(userData));
      localStorage.setItem("collabmusic_fresh", String(Date.now()));
      changed();
    },
    logout: () => {
      localStorage.removeItem("collabmusic_token");
      localStorage.removeItem("collabmusic_user");
      changed();
      router.push("/login");
    },
    getToken: () => localStorage.getItem("collabmusic_token"),
  }), [user, loading, router]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
