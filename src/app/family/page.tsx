"use client";

import React, { useState } from "react";
import { UserPlus, Copy, Check, Mail, Users, KeyRound } from "lucide-react";
import AppShell from "@/components/AppShell";
import { useApp } from "@/components/Providers";

export default function FamilyPage() {
  const { t, activeWorkspace, refreshWorkspace, startLoading, stopLoading } = useApp();
  const [email, setEmail] = useState("");
  const [sending, setSending] = useState(false);
  const [resultMsg, setResultMsg] = useState("");
  const [lastInviteUrl, setLastInviteUrl] = useState("");
  const [copied, setCopied] = useState(false);

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    setResultMsg("");
    setLastInviteUrl("");
    startLoading("Sending invite...");
    try {
      const res = await fetch("/api/workspace/invite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) {
        setResultMsg(data.error || "Failed to send invite.");
      } else {
        setEmail("");
        setLastInviteUrl(data.inviteUrl);
        setResultMsg(
          data.emailSent
            ? "Invite email sent! You can also share the link below."
            : "Invite created! Copy and share the link below."
        );
        await refreshWorkspace();
      }
    } finally {
      setSending(false);
      stopLoading();
    }
  };

  const copyText = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <AppShell>
      <div className="space-y-6 max-w-3xl">
        <div>
          <h1 className="text-2xl font-extrabold">{t.family}</h1>
          <p className="text-sm text-slate-500">
            Invite Sumit, Papa, ya kisi bhi family member ko same live hisab mein jodein
          </p>
        </div>

        {/* Workspace Invite Code Card */}
        <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-teal-600/10 text-teal-600 flex items-center justify-center">
              <KeyRound className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs text-slate-500">Workspace Join Code</div>
              <div className="text-xl font-extrabold tracking-widest text-slate-900 dark:text-white">
                {activeWorkspace?.inviteCode}
              </div>
            </div>
          </div>
          <button
            onClick={() => copyText(activeWorkspace?.inviteCode || "")}
            className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-bold flex items-center gap-1.5 self-start sm:self-auto"
          >
            {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
            {copied ? "Copied!" : "Copy Code"}
          </button>
        </div>

        {/* Email Invite Form */}
        <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 border border-slate-200 dark:border-slate-800 space-y-4">
          <h2 className="font-bold text-base flex items-center gap-2">
            <UserPlus className="w-5 h-5 text-teal-600" /> Invite via Email
          </h2>
          <form onSubmit={handleInvite} className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              <input
                type="email"
                required
                placeholder="sumit@gmail.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={sending}
              className="px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-sm disabled:opacity-50"
            >
              {sending ? "Sending..." : "Send Invite"}
            </button>
          </form>

          {resultMsg && (
            <div className="p-3.5 rounded-2xl bg-teal-50 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-900 text-xs space-y-2">
              <p className="font-semibold text-teal-800 dark:text-teal-300">{resultMsg}</p>
              {lastInviteUrl && (
                <div className="flex items-center gap-2">
                  <input
                    readOnly
                    value={lastInviteUrl}
                    className="flex-1 px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-teal-200 dark:border-teal-800 text-[11px]"
                  />
                  <button
                    type="button"
                    onClick={() => copyText(lastInviteUrl)}
                    className="px-3 py-1.5 rounded-lg bg-teal-600 text-white font-semibold"
                  >
                    Copy Link
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Members List */}
        <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 border border-slate-200 dark:border-slate-800 space-y-3">
          <h2 className="font-bold text-base flex items-center gap-2">
            <Users className="w-5 h-5 text-teal-600" /> Workspace Members (
            {activeWorkspace?.members?.length || 0})
          </h2>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {activeWorkspace?.members.map((m) => (
              <div key={m.userId} className="py-3 flex items-center justify-between">
                <div>
                  <div className="font-semibold text-sm">{m.name}</div>
                  <div className="text-xs text-slate-500">{m.email}</div>
                </div>
                <span className="text-[11px] font-bold uppercase px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                  {m.role}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Pending Invites */}
        {activeWorkspace?.sentInvites && activeWorkspace.sentInvites.length > 0 && (
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 border border-slate-200 dark:border-slate-800 space-y-3">
            <h2 className="font-bold text-sm text-slate-500 uppercase">Pending Invites</h2>
            <div className="space-y-2">
              {activeWorkspace.sentInvites.map((inv) => (
                <div
                  key={inv._id}
                  className="flex items-center justify-between text-xs p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60"
                >
                  <span className="font-medium">{inv.email}</span>
                  <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-700 font-semibold">
                    Pending
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
