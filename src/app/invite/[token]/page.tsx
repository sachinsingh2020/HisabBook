"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { CheckCircle2, AlertCircle } from "lucide-react";
import { useApp } from "@/components/Providers";

function AcceptInviteContent() {
  const { token } = useParams<{ token: string }>();
  const { status } = useSession();
  const router = useRouter();
  const { refreshWorkspace } = useApp();
  const [msg, setMsg] = useState("Joining family workspace...");
  const [error, setError] = useState("");

  useEffect(() => {
    if (status === "unauthenticated") {
      router.replace(`/login?callbackUrl=/invite/${token}`);
      return;
    }
    if (status === "authenticated" && token) {
      fetch("/api/workspace/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      })
        .then(async (res) => {
          const data = await res.json();
          if (!res.ok) {
            setError(data.error || "Invalid or expired invite.");
          } else {
            setMsg(data.message || "Joined workspace!");
            await refreshWorkspace();
            setTimeout(() => router.replace("/"), 1200);
          }
        })
        .catch(() => setError("Failed to join workspace."));
    }
  }, [status, token, router, refreshWorkspace]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 p-4">
      <div className="max-w-sm w-full bg-white dark:bg-slate-900 rounded-3xl p-6 text-center shadow-xl border border-slate-200 dark:border-slate-800">
        {error ? (
          <>
            <AlertCircle className="w-12 h-12 text-rose-500 mx-auto mb-3" />
            <h2 className="font-bold text-lg text-slate-900 dark:text-white">Invite Error</h2>
            <p className="text-sm text-slate-500 mt-1">{error}</p>
            <button
              onClick={() => router.replace("/")}
              className="mt-4 px-5 py-2 rounded-xl bg-teal-600 text-white text-sm font-semibold"
            >
              Go Home
            </button>
          </>
        ) : (
          <>
            <CheckCircle2 className="w-12 h-12 text-teal-600 mx-auto mb-3 animate-pulse" />
            <h2 className="font-bold text-lg text-slate-900 dark:text-white">{msg}</h2>
          </>
        )}
      </div>
    </div>
  );
}

export default function AcceptInvitePage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-slate-50 dark:bg-slate-950" />}>
      <AcceptInviteContent />
    </Suspense>
  );
}
