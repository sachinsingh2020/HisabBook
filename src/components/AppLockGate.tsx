"use client";

import React, { useState } from "react";
import { Lock, Fingerprint, Delete } from "lucide-react";
import { useApp } from "@/components/Providers";
import PatternPad from "@/components/PatternPad";

function base64UrlToUint8Array(base64Url: string): Uint8Array {
  const base64 = base64Url.replace(/-/g, "+").replace(/_/g, "/");
  const pad = base64.length % 4 === 0 ? "" : "=".repeat(4 - (base64.length % 4));
  const raw = atob(base64 + pad);
  const arr = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) arr[i] = raw.charCodeAt(i);
  return arr;
}

function bufferToBase64Url(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let str = "";
  for (let i = 0; i < bytes.byteLength; i++) str += String.fromCharCode(bytes[i]);
  return btoa(str).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export default function AppLockGate() {
  const { isLocked, appLockMode, unlockApp } = useApp();
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  if (!isLocked) return null;

  const verifyPin = async (value: string) => {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/settings/verify-lock", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "pin", value }),
      });
      if (res.ok) {
        setPin("");
        unlockApp();
      } else {
        setError("Wrong PIN. Please try again.");
        setPin("");
      }
    } catch {
      setError("Verification failed.");
    } finally {
      setBusy(false);
    }
  };

  const verifyPattern = async (pattern: string) => {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/settings/verify-lock", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "pattern", value: pattern }),
      });
      if (res.ok) {
        unlockApp();
      } else {
        setError("Wrong Pattern. Try again.");
      }
    } catch {
      setError("Verification failed.");
    } finally {
      setBusy(false);
    }
  };

  const verifyBiometric = async () => {
    setBusy(true);
    setError("");
    try {
      const optRes = await fetch("/api/settings/webauthn");
      const { challenge, credentialIds } = await optRes.json();

      if (!window.PublicKeyCredential || !credentialIds?.length) {
        setError("Biometric / Passkey not available on this browser.");
        setBusy(false);
        return;
      }

      const assertion = (await navigator.credentials.get({
        publicKey: {
          challenge: base64UrlToUint8Array(challenge) as BufferSource,
          allowCredentials: credentialIds.map((id: string) => ({
            id: base64UrlToUint8Array(id) as BufferSource,
            type: "public-key",
          })),
          userVerification: "required",
          timeout: 60000,
        },
      })) as PublicKeyCredential | null;

      if (!assertion) {
        setError("Biometric cancelled.");
        setBusy(false);
        return;
      }

      const credentialId = bufferToBase64Url(assertion.rawId);
      const res = await fetch("/api/settings/verify-lock", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "biometric", credentialId }),
      });
      if (res.ok) {
        unlockApp();
      } else {
        setError("Passkey not recognized.");
      }
    } catch (err) {
      console.error(err);
      setError("Biometric verification failed or cancelled.");
    } finally {
      setBusy(false);
    }
  };

  const handleDigit = (d: string) => {
    if (busy || pin.length >= 6) return;
    const next = pin + d;
    setPin(next);
    if (next.length >= 4) {
      // Allow auto-submit on 4 or 6 digits via Unlock button, or auto-check if 4+
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/95 backdrop-blur-md flex items-center justify-center p-4">
      <div className="w-full max-w-sm bg-white dark:bg-slate-900 rounded-3xl p-6 shadow-2xl border border-slate-200 dark:border-slate-800 text-center">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-teal-600/10 text-teal-600 flex items-center justify-center mb-3">
          <Lock className="w-7 h-7" />
        </div>
        <h2 className="text-xl font-bold text-slate-900 dark:text-white">HisabBook Locked</h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 mb-5">
          {appLockMode === "pin" && "Enter your PIN to unlock"}
          {appLockMode === "pattern" && "Draw your pattern to unlock"}
          {appLockMode === "biometric" && "Use Fingerprint / Passkey to unlock"}
        </p>

        {error && (
          <div className="mb-4 text-xs font-medium text-red-600 bg-red-50 dark:bg-red-950/40 py-2 px-3 rounded-xl">
            {error}
          </div>
        )}

        {appLockMode === "pin" && (
          <div>
            <div className="flex justify-center gap-2 mb-5">
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <div
                  key={i}
                  className={`w-3.5 h-3.5 rounded-full transition-all ${
                    i < pin.length
                      ? "bg-teal-600 scale-110"
                      : "bg-slate-200 dark:bg-slate-700"
                  }`}
                />
              ))}
            </div>
            <div className="grid grid-cols-3 gap-3 max-w-[240px] mx-auto">
              {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => handleDigit(d)}
                  className="h-14 rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-lg font-semibold text-slate-900 dark:text-white active:scale-95 transition"
                >
                  {d}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setPin((p) => p.slice(0, -1))}
                className="h-14 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300"
              >
                <Delete className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={() => handleDigit("0")}
                className="h-14 rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-lg font-semibold text-slate-900 dark:text-white"
              >
                0
              </button>
              <button
                type="button"
                disabled={busy || pin.length < 4}
                onClick={() => verifyPin(pin)}
                className="h-14 rounded-2xl bg-teal-600 disabled:opacity-40 text-white font-semibold text-sm"
              >
                Unlock
              </button>
            </div>
          </div>
        )}

        {appLockMode === "pattern" && (
          <PatternPad onComplete={verifyPattern} disabled={busy} />
        )}

        {appLockMode === "biometric" && (
          <button
            type="button"
            disabled={busy}
            onClick={verifyBiometric}
            className="w-full py-4 rounded-2xl bg-teal-600 hover:bg-teal-700 text-white font-semibold flex items-center justify-center gap-2 transition"
          >
            <Fingerprint className="w-6 h-6" />
            {busy ? "Verifying..." : "Unlock with Fingerprint / Passkey"}
          </button>
        )}
      </div>
    </div>
  );
}
