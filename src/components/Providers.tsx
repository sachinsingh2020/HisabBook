"use client";

import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import { SessionProvider, useSession } from "next-auth/react";
import { Lang, translations } from "@/lib/i18n";
import { getCached, setCached, invalidateCache } from "@/lib/cache";
import { FullPageLoader, RouteProgressBar } from "@/components/GlobalLoader";

export interface WorkspaceMember {
  userId: string;
  name: string;
  email: string;
  role: string;
}

export interface ActiveWorkspace {
  _id: string;
  name: string;
  inviteCode: string;
  incomeCategories: string[];
  expenseCategories: string[];
  members: WorkspaceMember[];
  sentInvites: Array<{
    _id: string;
    email: string;
    status: string;
    token: string;
    createdAt: string;
  }>;
}

export interface PendingInvite {
  _id: string;
  token: string;
  invitedByName: string;
  workspaceName: string;
}

interface AppContextType {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: (typeof translations)["en"] | (typeof translations)["hi"];
  theme: "light" | "dark";
  setTheme: (th: "light" | "dark") => void;
  activeWorkspace: ActiveWorkspace | null;
  workspaces: Array<{ _id: string; name: string; inviteCode: string }>;
  myPendingInvites: PendingInvite[];
  workspaceLoading: boolean;
  refreshWorkspace: () => Promise<void>;
  appLockEnabled: boolean;
  appLockMode: "none" | "pin" | "pattern" | "biometric";
  isLocked: boolean;
  unlockApp: () => void;
  lockApp: () => void;
  refreshSettings: () => Promise<void>;
  startLoading: (label?: string) => void;
  stopLoading: () => void;
}

const AppContext = createContext<AppContextType | null>(null);

function AppStateProvider({ children }: { children: React.ReactNode }) {
  const { status } = useSession();
  const [lang, setLangState] = useState<Lang>("en");
  const [theme, setThemeState] = useState<"light" | "dark">("light");
  const [activeWorkspace, setActiveWorkspace] = useState<ActiveWorkspace | null>(null);
  const [workspaces, setWorkspaces] = useState<
    Array<{ _id: string; name: string; inviteCode: string }>
  >([]);
  const [myPendingInvites, setMyPendingInvites] = useState<PendingInvite[]>([]);
  const [workspaceLoading, setWorkspaceLoading] = useState(true);

  const [appLockEnabled, setAppLockEnabled] = useState(false);
  const [appLockMode, setAppLockMode] = useState<"none" | "pin" | "pattern" | "biometric">("none");
  const [isLocked, setIsLocked] = useState(false);
  const [globalLoading, setGlobalLoading] = useState<{ visible: boolean; label: string }>({
    visible: false,
    label: "Loading...",
  });

  const startLoading = useCallback((label = "Please wait...") => {
    setGlobalLoading({ visible: true, label });
  }, []);

  const stopLoading = useCallback(() => {
    setGlobalLoading((prev) => (prev.visible ? { ...prev, visible: false } : prev));
  }, []);

  const applyTheme = (next: "light" | "dark") => {
    setThemeState(next);
    if (typeof document !== "undefined") {
      document.documentElement.classList.toggle("dark", next === "dark");
    }
  };

  const refreshWorkspace = useCallback(async () => {
    if (status !== "authenticated") {
      setWorkspaceLoading(false);
      return;
    }

    const cachedWs = getCached<{
      workspaces: Array<{ _id: string; name: string; inviteCode: string }>;
      activeWorkspace: ActiveWorkspace | null;
      myPendingInvites: PendingInvite[];
    }>("workspace");

    if (cachedWs) {
      setWorkspaces(cachedWs.workspaces || []);
      setActiveWorkspace(cachedWs.activeWorkspace || null);
      setMyPendingInvites(cachedWs.myPendingInvites || []);
      setWorkspaceLoading(false);
    } else {
      setWorkspaceLoading(true);
    }

    try {
      const res = await fetch("/api/workspace", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setCached("workspace", data);
        setWorkspaces(data.workspaces || []);
        setActiveWorkspace(data.activeWorkspace || null);
        setMyPendingInvites(data.myPendingInvites || []);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setWorkspaceLoading(false);
    }
  }, [status]);

  const refreshSettings = useCallback(async () => {
    if (status !== "authenticated") return;
    try {
      const res = await fetch("/api/settings", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setCached("settings", data);
        if (data.language === "en" || data.language === "hi") setLangState(data.language);
        if (data.theme === "light" || data.theme === "dark") applyTheme(data.theme);
        const enabled = Boolean(data.appLock?.enabled);
        const mode = data.appLock?.mode || "none";
        setAppLockEnabled(enabled);
        setAppLockMode(mode);
        if (enabled && typeof window !== "undefined") {
          const unlocked = sessionStorage.getItem("hisabbook_unlocked") === "1";
          setIsLocked(!unlocked);
        } else {
          setIsLocked(false);
        }
      }
    } catch (e) {
      console.error(e);
    }
  }, [status]);

  useEffect(() => {
    const id = setTimeout(() => {
      if (status === "authenticated") {
        void refreshWorkspace();
        void refreshSettings();
      } else if (status === "unauthenticated") {
        invalidateCache();
        setWorkspaceLoading(false);
        setIsLocked(false);
      }
    }, 0);
    return () => clearTimeout(id);
  }, [status, refreshWorkspace, refreshSettings]);

  const unlockApp = () => {
    if (typeof window !== "undefined") {
      sessionStorage.setItem("hisabbook_unlocked", "1");
    }
    setIsLocked(false);
  };

  const lockApp = () => {
    if (typeof window !== "undefined") {
      sessionStorage.removeItem("hisabbook_unlocked");
    }
    if (appLockEnabled) setIsLocked(true);
  };

  return (
    <AppContext.Provider
      value={{
        lang,
        setLang: setLangState,
        t: translations[lang],
        theme,
        setTheme: applyTheme,
        activeWorkspace,
        workspaces,
        myPendingInvites,
        workspaceLoading,
        refreshWorkspace,
        appLockEnabled,
        appLockMode,
        isLocked,
        unlockApp,
        lockApp,
        refreshSettings,
        startLoading,
        stopLoading,
      }}
    >
      <RouteProgressBar />
      <FullPageLoader visible={globalLoading.visible} label={globalLoading.label} />
      {children}
    </AppContext.Provider>
  );
}

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <SessionProvider>
      <AppStateProvider>{children}</AppStateProvider>
    </SessionProvider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside Providers");
  return ctx;
}
