"use client";

import React, { useEffect, useState } from "react";
import {
  Shield,
  Fingerprint,
  Grid3X3,
  KeyRound,
  Moon,
  Sun,
  Languages,
  CheckCircle2,
  Trash2,
} from "lucide-react";
import AppShell from "@/components/AppShell";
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

export default function SettingsPage() {
  const { t, lang, setLang, theme, setTheme, refreshSettings } = useApp();
  const [name, setName] = useState("");
  const [lockMode, setLockMode] = useState<"none" | "pin" | "pattern" | "biometric">("none");
  const [pinInput, setPinInput] = useState("");
  const [patternSavedMsg, setPatternSavedMsg] = useState("");
  const [passkeys, setPasskeys] = useState<
    Array<{ credentialId: string; deviceName: string; createdAt: string }>
  >([]);
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const loadSettings = async () => {
    const res = await fetch("/api/settings", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setName(data.profile?.name || "");
      setLockMode(data.appLock?.enabled ? data.appLock.mode : "none");
      setPasskeys(data.webauthnCredentials || []);
    }
  };

  useEffect(() => {
    let active = true;
    fetch("/api/settings", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        setName(data.profile?.name || "");
        setLockMode(data.appLock?.enabled ? data.appLock.mode : "none");
        setPasskeys(data.webauthnCredentials || []);
      });
    return () => {
      active = false;
    };
  }, []);

  const saveGeneral = async (patch: Record<string, unknown>) => {
    setMsg("");
    setError("");
    const res = await fetch("/api/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Update failed");
    } else {
      setMsg("Settings saved!");
      await refreshSettings();
      await loadSettings();
    }
  };

  const handleRegisterBiometric = async () => {
    setBusy(true);
    setError("");
    setMsg("");
    try {
      if (!window.PublicKeyCredential) {
        setError("Passkey / Fingerprint is not supported on this browser.");
        return;
      }

      const optRes = await fetch("/api/settings/webauthn");
      const { challenge, user } = await optRes.json();

      const cred = (await navigator.credentials.create({
        publicKey: {
          challenge: base64UrlToUint8Array(challenge) as BufferSource,
          rp: {
            name: "HisabBook",
            id: window.location.hostname,
          },
          user: {
            id: new TextEncoder().encode(user.id),
            name: user.name,
            displayName: user.displayName,
          },
          pubKeyCredParams: [
            { type: "public-key", alg: -7 },
            { type: "public-key", alg: -257 },
          ],
          authenticatorSelection: {
            authenticatorAttachment: "platform",
            userVerification: "required",
          },
          timeout: 60000,
        },
      })) as PublicKeyCredential | null;

      if (!cred) {
        setError("Passkey registration cancelled.");
        return;
      }

      const credentialId = bufferToBase64Url(cred.rawId);
      const response = cred.response as AuthenticatorAttestationResponse;
      const publicKey = bufferToBase64Url(response.attestationObject);

      const saveRes = await fetch("/api/settings/webauthn", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          credentialId,
          publicKey,
          deviceName: navigator.userAgent.includes("Mobile") ? "Phone Biometric" : "Laptop Passkey",
        }),
      });

      if (saveRes.ok) {
        setLockMode("biometric");
        setMsg("Fingerprint / Passkey enabled!");
        await refreshSettings();
        await loadSettings();
      } else {
        setError("Could not save passkey.");
      }
    } catch (err) {
      console.error(err);
      setError("Biometric setup failed. Make sure your device has screen lock/fingerprint enabled.");
    } finally {
      setBusy(false);
    }
  };

  const handleRemovePasskey = async (credentialId: string) => {
    await fetch(`/api/settings/webauthn?credentialId=${encodeURIComponent(credentialId)}`, {
      method: "DELETE",
    });
    await refreshSettings();
    await loadSettings();
  };

  return (
    <AppShell>
      <div className="space-y-6 max-w-2xl">
        <div>
          <h1 className="text-2xl font-extrabold">{t.settings}</h1>
          <p className="text-sm text-slate-500">
            Personalize your app language, theme, and personal App Lock
          </p>
        </div>

        {msg && (
          <div className="p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-xs font-semibold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" /> {msg}
          </div>
        )}
        {error && (
          <div className="p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 text-xs font-semibold">
            {error}
          </div>
        )}

        {/* Profile */}
        <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 border border-slate-200 dark:border-slate-800 space-y-3">
          <h2 className="font-bold text-base">Profile Name</h2>
          <div className="flex gap-2">
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="flex-1 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
            />
            <button
              onClick={() => saveGeneral({ name })}
              className="px-4 py-2 rounded-xl bg-teal-600 text-white text-xs font-bold"
            >
              Update
            </button>
          </div>
        </div>

        {/* Language & Theme */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 border border-slate-200 dark:border-slate-800 space-y-3">
            <h2 className="font-bold text-sm flex items-center gap-2">
              <Languages className="w-4 h-4 text-teal-600" /> {t.language}
            </h2>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => {
                  setLang("en");
                  saveGeneral({ language: "en" });
                }}
                className={`py-2 rounded-xl text-xs font-bold border ${
                  lang === "en"
                    ? "bg-teal-600 text-white border-teal-600"
                    : "border-slate-200 dark:border-slate-700"
                }`}
              >
                English
              </button>
              <button
                onClick={() => {
                  setLang("hi");
                  saveGeneral({ language: "hi" });
                }}
                className={`py-2 rounded-xl text-xs font-bold border ${
                  lang === "hi"
                    ? "bg-teal-600 text-white border-teal-600"
                    : "border-slate-200 dark:border-slate-700"
                }`}
              >
                हिन्दी (Hindi)
              </button>
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 border border-slate-200 dark:border-slate-800 space-y-3">
            <h2 className="font-bold text-sm flex items-center gap-2">
              {theme === "dark" ? (
                <Moon className="w-4 h-4 text-teal-600" />
              ) : (
                <Sun className="w-4 h-4 text-teal-600" />
              )}{" "}
              {t.theme}
            </h2>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => {
                  setTheme("light");
                  saveGeneral({ theme: "light" });
                }}
                className={`py-2 rounded-xl text-xs font-bold border ${
                  theme === "light"
                    ? "bg-teal-600 text-white border-teal-600"
                    : "border-slate-200 dark:border-slate-700"
                }`}
              >
                Light
              </button>
              <button
                onClick={() => {
                  setTheme("dark");
                  saveGeneral({ theme: "dark" });
                }}
                className={`py-2 rounded-xl text-xs font-bold border ${
                  theme === "dark"
                    ? "bg-teal-600 text-white border-teal-600"
                    : "border-slate-200 dark:border-slate-700"
                }`}
              >
                Dark
              </button>
            </div>
          </div>
        </div>

        {/* App Lock Section */}
        <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 border border-slate-200 dark:border-slate-800 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-base flex items-center gap-2">
              <Shield className="w-5 h-5 text-teal-600" /> {t.appLock}
            </h2>
            {lockMode !== "none" && (
              <button
                onClick={() => {
                  setLockMode("none");
                  saveGeneral({ appLock: { enabled: false, mode: "none" } });
                }}
                className="text-xs font-semibold text-rose-600 hover:underline"
              >
                Turn Off Lock
              </button>
            )}
          </div>

          <div className="grid grid-cols-3 gap-2">
            <button
              onClick={() => setLockMode("pin")}
              className={`p-3 rounded-2xl border text-xs font-bold flex flex-col items-center gap-1.5 ${
                lockMode === "pin"
                  ? "bg-teal-50 dark:bg-teal-950/40 border-teal-600 text-teal-700 dark:text-teal-300"
                  : "border-slate-200 dark:border-slate-700"
              }`}
            >
              <KeyRound className="w-5 h-5" /> PIN
            </button>
            <button
              onClick={() => setLockMode("pattern")}
              className={`p-3 rounded-2xl border text-xs font-bold flex flex-col items-center gap-1.5 ${
                lockMode === "pattern"
                  ? "bg-teal-50 dark:bg-teal-950/40 border-teal-600 text-teal-700 dark:text-teal-300"
                  : "border-slate-200 dark:border-slate-700"
              }`}
            >
              <Grid3X3 className="w-5 h-5" /> Pattern
            </button>
            <button
              onClick={() => setLockMode("biometric")}
              className={`p-3 rounded-2xl border text-xs font-bold flex flex-col items-center gap-1.5 ${
                lockMode === "biometric"
                  ? "bg-teal-50 dark:bg-teal-950/40 border-teal-600 text-teal-700 dark:text-teal-300"
                  : "border-slate-200 dark:border-slate-700"
              }`}
            >
              <Fingerprint className="w-5 h-5" /> Fingerprint
            </button>
          </div>

          {lockMode === "pin" && (
            <div className="pt-2 space-y-2">
              <label className="text-xs font-semibold text-slate-500">
                Set 4 to 6 digit PIN
              </label>
              <div className="flex gap-2">
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={6}
                  placeholder="Enter 4-6 digit PIN"
                  value={pinInput}
                  onChange={(e) => setPinInput(e.target.value.replace(/\D/g, ""))}
                  className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm tracking-widest"
                />
                <button
                  onClick={() =>
                    saveGeneral({ appLock: { enabled: true, mode: "pin", pin: pinInput } })
                  }
                  className="px-5 py-2.5 rounded-xl bg-teal-600 text-white text-xs font-bold"
                >
                  Save PIN
                </button>
              </div>
            </div>
          )}

          {lockMode === "pattern" && (
            <div className="pt-2 flex flex-col items-center space-y-2">
              <p className="text-xs font-semibold text-slate-500">
                Draw a new pattern to set Pattern Lock
              </p>
              <PatternPad
                onComplete={async (pattern) => {
                  await saveGeneral({
                    appLock: { enabled: true, mode: "pattern", pattern },
                  });
                  setPatternSavedMsg("Pattern lock saved!");
                }}
              />
              {patternSavedMsg && (
                <p className="text-xs text-emerald-600 font-semibold">{patternSavedMsg}</p>
              )}
            </div>
          )}

          {lockMode === "biometric" && (
            <div className="pt-2 space-y-3">
              <button
                onClick={handleRegisterBiometric}
                disabled={busy}
                className="w-full py-3 rounded-2xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-sm flex items-center justify-center gap-2"
              >
                <Fingerprint className="w-5 h-5" />
                {busy ? "Waiting for device..." : "Register Fingerprint / Passkey"}
              </button>

              {passkeys.length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs font-semibold text-slate-500">Registered Devices</div>
                  {passkeys.map((pk) => (
                    <div
                      key={pk.credentialId}
                      className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800 text-xs"
                    >
                      <span>{pk.deviceName}</span>
                      <button
                        onClick={() => handleRemovePasskey(pk.credentialId)}
                        className="text-rose-500 hover:text-rose-700"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
