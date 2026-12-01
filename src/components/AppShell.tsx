"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { signOut, useSession } from "next-auth/react";
import {
  LayoutDashboard,
  BookOpen,
  TrendingUp,
  HandCoins,
  Users,
  Settings,
  Plus,
  LogOut,
  Lock,
  Sparkles,
  CheckCircle2,
} from "lucide-react";
import { useApp } from "@/components/Providers";
import { invalidateCache } from "@/lib/cache";
import AppLockGate from "@/components/AppLockGate";
import QuickAddModal from "@/components/QuickAddModal";

export default function AppShell({
  children,
  onDataRefresh,
}: {
  children: React.ReactNode;
  onDataRefresh?: () => void;
}) {
  const { data: session, status } = useSession();
  const pathname = usePathname();
  const router = useRouter();
  const {
    t,
    activeWorkspace,
    myPendingInvites,
    workspaceLoading,
    refreshWorkspace,
    appLockEnabled,
    lockApp,
    startLoading,
    stopLoading,
  } = useApp();

  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [wsName, setWsName] = useState("");
  const [joinCode, setJoinCode] = useState("");
  const [wsError, setWsError] = useState("");
  const [wsBusy, setWsBusy] = useState(false);

  if (status === "loading" || workspaceLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-4 border-teal-600 border-t-transparent rounded-full animate-spin" />
          <p className="text-sm text-slate-500 font-medium">Loading HisabBook...</p>
        </div>
      </div>
    );
  }

  if (status === "unauthenticated") {
    router.replace("/login");
    return null;
  }

  const handleCreateWorkspace = async (e: React.FormEvent) => {
    e.preventDefault();
    setWsBusy(true);
    setWsError("");
    startLoading("Creating Workspace...");
    try {
      const res = await fetch("/api/workspace", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: wsName }),
      });
      const data = await res.json();
      if (!res.ok) setWsError(data.error || "Failed");
      else {
        invalidateCache();
        await refreshWorkspace();
      }
    } finally {
      setWsBusy(false);
      stopLoading();
    }
  };

  const handleJoinByCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setWsBusy(true);
    setWsError("");
    startLoading("Joining Workspace...");
    try {
      const res = await fetch("/api/workspace/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ inviteCode: joinCode }),
      });
      const data = await res.json();
      if (!res.ok) setWsError(data.error || "Invalid code");
      else {
        invalidateCache();
        await refreshWorkspace();
      }
    } finally {
      setWsBusy(false);
      stopLoading();
    }
  };

  const handleAcceptInvite = async (token: string) => {
    setWsBusy(true);
    startLoading("Accepting Invite...");
    try {
      const res = await fetch("/api/workspace/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
      if (res.ok) {
        invalidateCache();
        await refreshWorkspace();
      }
    } finally {
      setWsBusy(false);
      stopLoading();
    }
  };

  // Onboarding screen if user has no workspace yet
  if (!activeWorkspace) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl p-6 shadow-xl border border-slate-200 dark:border-slate-800 space-y-6">
          <div className="text-center">
            <div className="w-12 h-12 mx-auto rounded-2xl bg-teal-600 text-white flex items-center justify-center font-bold text-xl mb-3">
              H
            </div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
              Welcome, {session?.user?.name}!
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              Apna Family Workspace banayein ya kisi existing family workspace ko join karein.
            </p>
          </div>

          {myPendingInvites.length > 0 && (
            <div className="space-y-2 bg-teal-50 dark:bg-teal-950/40 p-4 rounded-2xl border border-teal-200 dark:border-teal-900">
              <p className="text-xs font-bold text-teal-800 dark:text-teal-300 flex items-center gap-1.5">
                <Sparkles className="w-4 h-4" /> You have pending family invites!
              </p>
              {myPendingInvites.map((inv) => (
                <div
                  key={inv._id}
                  className="flex items-center justify-between bg-white dark:bg-slate-900 p-3 rounded-xl"
                >
                  <div>
                    <div className="text-sm font-bold text-slate-900 dark:text-white">
                      {inv.workspaceName}
                    </div>
                    <div className="text-xs text-slate-500">Invited by {inv.invitedByName}</div>
                  </div>
                  <button
                    onClick={() => handleAcceptInvite(inv.token)}
                    disabled={wsBusy}
                    className="px-3 py-1.5 rounded-lg bg-teal-600 text-white text-xs font-semibold flex items-center gap-1"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" /> Join
                  </button>
                </div>
              ))}
            </div>
          )}

          {wsError && <p className="text-xs text-red-600 text-center">{wsError}</p>}

          <form onSubmit={handleCreateWorkspace} className="space-y-3">
            <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              Create New Family Workspace
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Sharma Family Hisab"
              value={wsName}
              onChange={(e) => setWsName(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
            />
            <button
              type="submit"
              disabled={wsBusy}
              className="w-full py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-semibold text-sm"
            >
              Create Workspace
            </button>
          </form>

          <div className="relative flex py-1 items-center">
            <div className="grow border-t border-slate-200 dark:border-slate-800" />
            <span className="shrink mx-3 text-xs text-slate-400">OR JOIN WITH CODE</span>
            <div className="grow border-t border-slate-200 dark:border-slate-800" />
          </div>

          <form onSubmit={handleJoinByCode} className="flex gap-2">
            <input
              type="text"
              required
              placeholder="Enter 8-char code"
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              className="flex-1 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm uppercase"
            />
            <button
              type="submit"
              disabled={wsBusy}
              className="px-5 py-2.5 rounded-xl bg-slate-900 dark:bg-slate-700 text-white font-semibold text-sm"
            >
              Join
            </button>
          </form>
        </div>
      </div>
    );
  }

  const navItems = [
    { href: "/", label: t.dashboard, icon: LayoutDashboard },
    { href: "/transactions", label: t.hisab, icon: BookOpen },
    { href: "/investments", label: t.investments, icon: TrendingUp },
    { href: "/udhaar", label: t.udhaar, icon: HandCoins },
    { href: "/family", label: t.family, icon: Users },
    { href: "/settings", label: t.settings, icon: Settings },
  ];

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col lg:flex-row">
      <AppLockGate />

      {/* Desktop / Laptop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 p-4">
        <div className="flex items-center gap-3 px-2 py-2 mb-6">
          <div className="w-10 h-10 rounded-2xl bg-teal-600 text-white flex items-center justify-center font-extrabold text-lg shadow-md shadow-teal-600/20">
            H
          </div>
          <div className="min-w-0">
            <div className="font-extrabold text-base tracking-tight truncate">{t.appName}</div>
            <div className="text-xs text-teal-600 font-medium truncate">{activeWorkspace.name}</div>
          </div>
        </div>

        <button
          onClick={() => setQuickAddOpen(true)}
          className="w-full py-3 px-4 mb-5 rounded-2xl bg-teal-600 hover:bg-teal-700 text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-lg shadow-teal-600/20 transition"
        >
          <Plus className="w-5 h-5" /> {t.addEntry}
        </button>

        <nav className="flex-1 space-y-1">
          {navItems.map((item) => {
            const active = pathname === item.href;
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition ${
                  active
                    ? "bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 font-semibold"
                    : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                }`}
              >
                <Icon className="w-5 h-5" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2">
          <div className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/60">
            <div className="text-xs font-semibold truncate">{session?.user?.name}</div>
            <div className="text-[11px] text-slate-500 truncate">{session?.user?.email}</div>
          </div>
          {appLockEnabled && (
            <button
              onClick={lockApp}
              className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Lock className="w-4 h-4" /> Lock App Now
            </button>
          )}
          <button
            onClick={() => {
              invalidateCache();
              startLoading("Signing out...");
              void signOut({ callbackUrl: "/login" });
            }}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
          >
            <LogOut className="w-4 h-4" /> {t.logout}
          </button>
        </div>
      </aside>

      {/* Mobile / Tablet Top Header */}
      <header className="lg:hidden sticky top-0 z-30 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-teal-600 text-white flex items-center justify-center font-bold text-sm">
            H
          </div>
          <div className="min-w-0">
            <div className="font-bold text-sm leading-tight truncate">{activeWorkspace.name}</div>
            <div className="text-[11px] text-slate-500 truncate">{session?.user?.name}</div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {appLockEnabled && (
            <button
              onClick={lockApp}
              aria-label="Lock App"
              className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
            >
              <Lock className="w-4 h-4" />
            </button>
          )}
          <button
            onClick={() => setQuickAddOpen(true)}
            className="px-3 py-1.5 rounded-xl bg-teal-600 text-white text-xs font-bold flex items-center gap-1 shadow-sm"
          >
            <Plus className="w-4 h-4" /> Add
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 lg:pl-64 pb-24 lg:pb-10">
        <div className="max-w-6xl mx-auto p-4 sm:p-6 lg:p-8">{children}</div>
      </main>

      {/* Mobile / Tablet Bottom Navigation */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 flex items-center justify-around py-2 px-1">
        {navItems.map((item) => {
          const active = pathname === item.href;
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center gap-0.5 px-2 py-1 rounded-xl text-[11px] font-medium transition ${
                active ? "text-teal-600 font-bold" : "text-slate-500 dark:text-slate-400"
              }`}
            >
              <Icon className={`w-5 h-5 ${active ? "stroke-[2.5]" : ""}`} />
              <span className="truncate max-w-[64px]">{item.label.split(" ")[0]}</span>
            </Link>
          );
        })}
      </nav>

      <QuickAddModal
        open={quickAddOpen}
        onClose={() => setQuickAddOpen(false)}
        onCreated={() => {
          if (onDataRefresh) onDataRefresh();
          else window.dispatchEvent(new Event("hisabbook:refresh"));
        }}
      />
    </div>
  );
}
