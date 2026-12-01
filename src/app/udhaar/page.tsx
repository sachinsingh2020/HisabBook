"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Plus, IndianRupee, MessageCircle, CheckCircle2, X } from "lucide-react";
import AppShell from "@/components/AppShell";
import { useApp } from "@/components/Providers";
import { formatINR } from "@/lib/i18n";
import { getCached, setCached, invalidateCache } from "@/lib/cache";
import { FullPageLoader } from "@/components/GlobalLoader";

interface UdhaarEntry {
  _id: string;
  personName: string;
  personPhone?: string;
  direction: "given" | "taken";
  principalAmount: number;
  remainingAmount: number;
  date: string;
  dueDate?: string;
  note: string;
  status: "open" | "partial" | "settled" | "voided";
  createdByName: string;
  payments: Array<{
    _id: string;
    amount: number;
    date: string;
    note: string;
    recordedByName: string;
  }>;
}

export default function UdhaarPage() {
  const { t, activeWorkspace, startLoading, stopLoading } = useApp();
  const [entries, setEntries] = useState<UdhaarEntry[]>([]);
  const [summary, setSummary] = useState({ totalReceivable: 0, totalPayable: 0 });
  const [tab, setTab] = useState<"given" | "taken">("given");
  const [loading, setLoading] = useState(true);

  const [addOpen, setAddOpen] = useState(false);
  const [personName, setPersonName] = useState("");
  const [personPhone, setPersonPhone] = useState("");
  const [direction, setDirection] = useState<"given" | "taken">("given");
  const [amount, setAmount] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [note, setNote] = useState("");
  const [affectFund, setAffectFund] = useState(true);
  const [saving, setSaving] = useState(false);

  const [payTarget, setPayTarget] = useState<UdhaarEntry | null>(null);
  const [payAmount, setPayAmount] = useState("");
  const [payNote, setPayNote] = useState("");

  const loadUdhaar = useCallback(async () => {
    if (!activeWorkspace) return;
    const cacheKey = `udhaar_${activeWorkspace._id}`;
    const cached = getCached<{
      entries: UdhaarEntry[];
      summary: { totalReceivable: number; totalPayable: number };
    }>(cacheKey);
    if (cached) {
      setEntries(cached.entries || []);
      setSummary(cached.summary || { totalReceivable: 0, totalPayable: 0 });
      setLoading(false);
    }

    try {
      const res = await fetch("/api/udhaar", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setCached(cacheKey, data);
        setEntries(data.entries || []);
        setSummary(data.summary || { totalReceivable: 0, totalPayable: 0 });
      }
    } finally {
      setLoading(false);
    }
  }, [activeWorkspace]);

  useEffect(() => {
    const id = setTimeout(() => {
      void loadUdhaar();
    }, 0);
    return () => clearTimeout(id);
  }, [loadUdhaar]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    startLoading("Saving Udhaar entry...");
    try {
      const res = await fetch("/api/udhaar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          personName,
          personPhone,
          direction,
          amount: Number(amount),
          dueDate: dueDate || undefined,
          note,
          affectCommonFund: affectFund,
        }),
      });
      if (res.ok) {
        invalidateCache();
        setAddOpen(false);
        setPersonName("");
        setPersonPhone("");
        setAmount("");
        setDueDate("");
        setNote("");
        await loadUdhaar();
      }
    } finally {
      setSaving(false);
      stopLoading();
    }
  };

  const handlePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payTarget) return;
    setSaving(true);
    startLoading("Recording payment...");
    try {
      const res = await fetch(`/api/udhaar/${payTarget._id}/payment`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: Number(payAmount),
          note: payNote,
          affectCommonFund: true,
        }),
      });
      if (res.ok) {
        invalidateCache();
        setPayTarget(null);
        setPayAmount("");
        setPayNote("");
        await loadUdhaar();
      }
    } finally {
      setSaving(false);
      stopLoading();
    }
  };

  const filtered = entries.filter((e) => e.direction === tab);

  return (
    <AppShell>
      <FullPageLoader visible={loading && entries.length === 0} label="Loading Udhaar Khata..." />
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold">{t.udhaar}</h1>
            <p className="text-xs text-slate-500">
              Bahar walon ko diya aur liya udhaar — automatic Common Fund sync ke saath
            </p>
          </div>
          <button
            onClick={() => {
              setDirection(tab);
              setAddOpen(true);
            }}
            className="px-4 py-2.5 rounded-2xl bg-teal-600 text-white text-sm font-bold flex items-center justify-center gap-1.5 shadow-md shadow-teal-600/20"
          >
            <Plus className="w-4 h-4" /> {t.addUdhaar}
          </button>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-2 gap-4">
          <button
            onClick={() => setTab("given")}
            className={`text-left p-4 sm:p-5 rounded-3xl border transition ${
              tab === "given"
                ? "bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-500"
                : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800"
            }`}
          >
            <div className="text-xs font-semibold text-emerald-600">{t.givenUdhaar}</div>
            <div className="text-2xl font-extrabold mt-1">
              {formatINR(summary.totalReceivable)}
            </div>
          </button>
          <button
            onClick={() => setTab("taken")}
            className={`text-left p-4 sm:p-5 rounded-3xl border transition ${
              tab === "taken"
                ? "bg-rose-50/70 dark:bg-rose-950/30 border-rose-500"
                : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800"
            }`}
          >
            <div className="text-xs font-semibold text-rose-600">{t.takenUdhaar}</div>
            <div className="text-2xl font-extrabold mt-1">
              {formatINR(summary.totalPayable)}
            </div>
          </button>
        </div>

        {/* List */}
        <div className="space-y-3">
          {loading ? (
            <div className="p-10 text-center text-sm text-slate-400">Loading udhaar khata...</div>
          ) : filtered.length === 0 ? (
            <div className="bg-white dark:bg-slate-900 rounded-3xl p-10 text-center text-sm text-slate-400 border border-slate-200 dark:border-slate-800">
              No {tab === "given" ? "receivable" : "payable"} udhaar entries yet.
            </div>
          ) : (
            filtered.map((item) => {
              const whatsappText = encodeURIComponent(
                `Namaste ${item.personName}, HisabBook reminder: ${
                  item.direction === "given"
                    ? `Aap par ₹${item.remainingAmount} udhaar baaki hai`
                    : `Hamara ₹${item.remainingAmount} udhaar dena baaki hai`
                }. (${item.note || "Family Hisab"})`
              );
              return (
                <div
                  key={item._id}
                  className="bg-white dark:bg-slate-900 rounded-3xl p-4 sm:p-5 border border-slate-200 dark:border-slate-800 space-y-3"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-bold text-base">{item.personName}</h3>
                        <span
                          className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                            item.status === "settled"
                              ? "bg-emerald-100 text-emerald-700"
                              : item.status === "partial"
                              ? "bg-amber-100 text-amber-700"
                              : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                          }`}
                        >
                          {item.status.toUpperCase()}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {item.note || "No note"} · By {item.createdByName} ·{" "}
                        {new Date(item.date).toLocaleDateString("en-IN")}
                        {item.dueDate &&
                          ` · Due: ${new Date(item.dueDate).toLocaleDateString("en-IN")}`}
                      </p>
                    </div>
                    <div className="flex items-center justify-between sm:justify-end gap-4">
                      <div className="sm:text-right">
                        <div className="text-xs text-slate-400">
                          Remaining / {formatINR(item.principalAmount)}
                        </div>
                        <div
                          className={`text-xl font-extrabold ${
                            item.status === "settled"
                              ? "text-emerald-600"
                              : item.direction === "given"
                              ? "text-emerald-600"
                              : "text-rose-600"
                          }`}
                        >
                          {formatINR(item.remainingAmount)}
                        </div>
                      </div>
                      {item.status !== "settled" && (
                        <div className="flex gap-2">
                          <a
                            href={`https://wa.me/${item.personPhone ? item.personPhone.replace(/\D/g, "") : ""}?text=${whatsappText}`}
                            target="_blank"
                            rel="noreferrer"
                            title="Share on WhatsApp"
                            className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 hover:bg-emerald-100"
                          >
                            <MessageCircle className="w-4 h-4" />
                          </a>
                          <button
                            onClick={() => {
                              setPayTarget(item);
                              setPayAmount(String(item.remainingAmount));
                            }}
                            className="px-3.5 py-2 rounded-xl bg-teal-600 text-white text-xs font-bold flex items-center gap-1"
                          >
                            <IndianRupee className="w-3.5 h-3.5" /> Wapsi / Pay
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  {item.payments.length > 0 && (
                    <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1">
                      <div className="text-[11px] font-bold text-slate-400 uppercase">
                        Payment History
                      </div>
                      {item.payments.map((p) => (
                        <div
                          key={p._id}
                          className="text-xs flex items-center justify-between text-slate-600 dark:text-slate-300"
                        >
                          <span className="flex items-center gap-1.5">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                            {formatINR(p.amount)} — {p.note || "Partial payment"} (by{" "}
                            {p.recordedByName})
                          </span>
                          <span className="text-slate-400">
                            {new Date(p.date).toLocaleDateString("en-IN")}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Add Udhaar Modal */}
      {addOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full sm:max-w-md bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl border border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-lg">{t.addUdhaar}</h3>
              <button onClick={() => setAddOpen(false)} className="p-2 text-slate-500">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="space-y-3.5">
              <div className="grid grid-cols-2 gap-2">
                {(["given", "taken"] as const).map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setDirection(d)}
                    className={`py-2 rounded-xl text-xs font-bold border ${
                      direction === d
                        ? "bg-teal-600 text-white border-teal-600"
                        : "border-slate-200 dark:border-slate-700"
                    }`}
                  >
                    {d === "given" ? "Diya (Receivable)" : "Liya (Payable)"}
                  </button>
                ))}
              </div>
              <input
                type="text"
                required
                placeholder="Person Name (e.g. Ramesh Bhai)"
                value={personName}
                onChange={(e) => setPersonName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="number"
                  required
                  min="1"
                  placeholder="Amount (₹)"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                />
                <input
                  type="tel"
                  placeholder="Phone (optional)"
                  value={personPhone}
                  onChange={(e) => setPersonPhone(e.target.value)}
                  className="px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                />
              </div>
              <div>
                <label className="text-xs text-slate-500">Due Date (optional)</label>
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="w-full mt-1 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                />
              </div>
              <input
                type="text"
                placeholder="Note (e.g. Tractor diesel ke liye)"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
              />
              <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={affectFund}
                  onChange={(e) => setAffectFund(e.target.checked)}
                />
                Update Common Fund automatically
              </label>
              <button
                type="submit"
                disabled={saving}
                className="w-full py-3 rounded-2xl bg-teal-600 text-white font-bold text-sm"
              >
                {saving ? "Saving..." : t.save}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Payment Modal */}
      {payTarget && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full sm:max-w-sm bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl border border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-bold text-base">{t.recordPayment}</h3>
              <button onClick={() => setPayTarget(null)} className="p-2 text-slate-500">
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-slate-500 mb-3">
              {payTarget.personName} · Remaining: {formatINR(payTarget.remainingAmount)}
            </p>
            <form onSubmit={handlePayment} className="space-y-3">
              <input
                type="number"
                required
                min="1"
                max={payTarget.remainingAmount}
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-bold"
              />
              <input
                type="text"
                placeholder="Note (e.g. Cash wapas mila)"
                value={payNote}
                onChange={(e) => setPayNote(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
              />
              <button
                type="submit"
                disabled={saving}
                className="w-full py-2.5 rounded-xl bg-teal-600 text-white font-bold text-sm"
              >
                {saving ? "Saving..." : "Confirm Payment"}
              </button>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}
