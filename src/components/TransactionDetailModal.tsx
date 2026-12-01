"use client";

import React, { useState } from "react";
import { X, Edit3, Ban, RotateCcw, History, User, Calendar, Tag } from "lucide-react";
import { useApp } from "@/components/Providers";
import { formatINR } from "@/lib/i18n";
import { invalidateCache } from "@/lib/cache";

export interface TransactionItem {
  _id: string;
  type: "income" | "expense";
  amount: number;
  category: string;
  date: string;
  note: string;
  createdBy: string;
  createdByName: string;
  createdAt: string;
  status: "active" | "voided";
  voidedByName?: string;
  voidedAt?: string;
  voidReason?: string;
  editCount: number;
  isInvestment?: boolean;
  revisions: Array<{
    editedByName: string;
    editedAt: string;
    changes: Array<{ field: string; oldValue: string; newValue: string }>;
    reason?: string;
  }>;
}

interface Props {
  tx: TransactionItem | null;
  onClose: () => void;
  onUpdated: () => void;
}

export default function TransactionDetailModal({ tx, onClose, onUpdated }: Props) {
  const { t, activeWorkspace, startLoading, stopLoading } = useApp();
  const [editing, setEditing] = useState(false);
  const [type, setType] = useState<"income" | "expense">(tx?.type || "expense");
  const [amount, setAmount] = useState(String(tx?.amount || ""));
  const [category, setCategory] = useState(tx?.category || "");
  const [date, setDate] = useState(tx ? new Date(tx.date).toISOString().slice(0, 10) : "");
  const [note, setNote] = useState(tx?.note || "");
  const [isInvestment, setIsInvestment] = useState(Boolean(tx?.isInvestment));
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  if (!tx) return null;

  const categories =
    type === "income"
      ? activeWorkspace?.incomeCategories || ["Job / Salary", "Kheti (Farming)", "Gaay / Dairy", "Other Income"]
      : activeWorkspace?.expenseCategories || ["Ghar Kharch", "Kheti (Farming)", "Gaay / Dairy", "Dawai / Medical", "Bijli / Bill", "Other Expense"];

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    startLoading("Updating entry...");
    try {
      const res = await fetch(`/api/transactions/${tx._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type, amount: Number(amount), category, date, note, isInvestment, reason }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to update");
      } else {
        invalidateCache();
        setEditing(false);
        onUpdated();
        onClose();
      }
    } catch {
      setError("Network error");
    } finally {
      setSaving(false);
      stopLoading();
    }
  };

  const handleVoidToggle = async () => {
    const action = tx.status === "active" ? "void" : "restore";
    const voidNote =
      action === "void"
        ? window.prompt("Reason for cancelling/voiding this entry (optional):") ?? "Cancelled"
        : "Restored entry";
    setSaving(true);
    startLoading(action === "void" ? "Cancelling entry..." : "Restoring entry...");
    try {
      const res = await fetch(`/api/transactions/${tx._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, reason: voidNote }),
      });
      if (res.ok) {
        invalidateCache();
        onUpdated();
        onClose();
      }
    } finally {
      setSaving(false);
      stopLoading();
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="w-full sm:max-w-lg bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl max-h-[90vh] overflow-y-auto shadow-2xl border border-slate-200 dark:border-slate-800">
        <div className="sticky top-0 bg-white dark:bg-slate-900 px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <div>
            <h3 className="font-bold text-lg text-slate-900 dark:text-white">
              Transaction Details
            </h3>
            <p className="text-xs text-slate-500">
              {t.editedTimes}: <span className="font-semibold text-teal-600">{tx.editCount}</span> {t.times}
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {!editing ? (
            <>
              <div className="flex items-center justify-between bg-slate-50 dark:bg-slate-800/70 p-4 rounded-2xl">
                <div>
                  <span
                    className={`text-xs font-semibold px-2.5 py-1 rounded-full ${
                      tx.status === "voided"
                        ? "bg-slate-200 text-slate-600 line-through"
                        : tx.type === "income"
                        ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
                        : "bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300"
                    }`}
                  >
                    {tx.status === "voided" ? "VOIDED / CANCELLED" : tx.type === "income" ? "Income (Aaya)" : "Expense (Gaya)"}
                  </span>
                  {tx.isInvestment && (
                    <span className="ml-2 text-xs font-semibold px-2.5 py-1 rounded-full bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                      Investment
                    </span>
                  )}
                  <div className={`text-2xl font-extrabold mt-2 ${tx.status === "voided" ? "line-through text-slate-400" : tx.type === "income" ? "text-emerald-600" : "text-rose-600"}`}>
                    {tx.type === "income" ? "+" : "-"}{formatINR(tx.amount)}
                  </div>
                </div>
                <div className="text-right text-xs text-slate-500 space-y-1">
                  <div className="flex items-center justify-end gap-1">
                    <Tag className="w-3.5 h-3.5" /> {tx.category}
                  </div>
                  <div className="flex items-center justify-end gap-1">
                    <Calendar className="w-3.5 h-3.5" /> {new Date(tx.date).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}
                  </div>
                </div>
              </div>

              {tx.note && (
                <div className="text-sm text-slate-700 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/40 p-3 rounded-xl">
                  <span className="text-xs font-semibold text-slate-400 block mb-0.5">{t.note}</span>
                  {tx.note}
                </div>
              )}

              <div className="flex items-center gap-3 text-sm bg-teal-50/70 dark:bg-teal-950/30 border border-teal-100 dark:border-teal-900 p-3.5 rounded-2xl">
                <div className="w-9 h-9 rounded-full bg-teal-600 text-white flex items-center justify-center font-bold">
                  <User className="w-4 h-4" />
                </div>
                <div>
                  <div className="font-semibold text-slate-900 dark:text-white">
                    {t.createdBy}: {tx.createdByName}
                  </div>
                  <div className="text-xs text-slate-500">
                    {new Date(tx.createdAt).toLocaleString("en-IN")}
                  </div>
                </div>
              </div>

              <div className="flex gap-2">
                <button
                  onClick={() => setEditing(true)}
                  className="flex-1 py-2.5 px-4 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold flex items-center justify-center gap-1.5"
                >
                  <Edit3 className="w-4 h-4" /> {t.edit}
                </button>
                <button
                  onClick={handleVoidToggle}
                  disabled={saving}
                  className="flex-1 py-2.5 px-4 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-sm font-semibold flex items-center justify-center gap-1.5 text-slate-700 dark:text-slate-200"
                >
                  {tx.status === "active" ? (
                    <>
                      <Ban className="w-4 h-4 text-rose-500" /> {t.voidEntry}
                    </>
                  ) : (
                    <>
                      <RotateCcw className="w-4 h-4 text-emerald-500" /> {t.restoreEntry}
                    </>
                  )}
                </button>
              </div>
            </>
          ) : (
            <form onSubmit={handleSaveEdit} className="space-y-3">
              {error && <p className="text-xs text-red-600">{error}</p>}
              <div className="grid grid-cols-2 gap-2">
                {(["income", "expense"] as const).map((tp) => (
                  <button
                    key={tp}
                    type="button"
                    onClick={() => setType(tp)}
                    className={`py-2 rounded-xl text-sm font-semibold border ${
                      type === tp
                        ? "bg-teal-600 text-white border-teal-600"
                        : "border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
                    }`}
                  >
                    {tp === "income" ? t.income : t.expense}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-slate-500">{t.amount}</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-500">{t.date}</label>
                  <input
                    type="date"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="text-xs font-medium text-slate-500">{t.category}</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
                >
                  {!categories.includes(category) && <option value={category}>{category}</option>}
                  {categories.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-medium text-slate-500">{t.note}</label>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-slate-500">Edit Reason (optional)</label>
                <input
                  type="text"
                  placeholder="e.g. Wrong amount entered"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
                />
              </div>
              <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
                <input
                  type="checkbox"
                  checked={isInvestment}
                  onChange={(e) => setIsInvestment(e.target.checked)}
                  className="w-4 h-4 accent-teal-600 rounded"
                />
                {t.makeAsInvestment}
              </label>
              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditing(false)}
                  className="flex-1 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold"
                >
                  {t.cancel}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 py-2.5 rounded-xl bg-teal-600 text-white text-sm font-semibold"
                >
                  {saving ? "Saving..." : t.save}
                </button>
              </div>
            </form>
          )}

          {/* Full Audit Trail */}
          <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5 mb-3">
              <History className="w-4 h-4 text-teal-600" /> {t.auditHistory} ({tx.editCount})
            </h4>
            {tx.revisions.length === 0 ? (
              <p className="text-xs text-slate-400 italic">{t.noEditsYet}</p>
            ) : (
              <div className="space-y-2.5">
                {tx.revisions
                  .slice()
                  .reverse()
                  .map((rev, idx) => (
                    <div
                      key={idx}
                      className="text-xs bg-slate-50 dark:bg-slate-800/60 p-3 rounded-xl border border-slate-100 dark:border-slate-800"
                    >
                      <div className="flex justify-between font-semibold text-slate-800 dark:text-slate-200">
                        <span>Edited by {rev.editedByName}</span>
                        <span className="text-slate-400 font-normal">
                          {new Date(rev.editedAt).toLocaleString("en-IN")}
                        </span>
                      </div>
                      {rev.reason && (
                        <div className="text-slate-500 mt-0.5 italic">Reason: {rev.reason}</div>
                      )}
                      <ul className="mt-1.5 space-y-1">
                        {rev.changes.map((c, cIdx) => (
                          <li key={cIdx} className="text-slate-600 dark:text-slate-300">
                            <span className="font-medium capitalize">{c.field}:</span>{" "}
                            <span className="line-through text-rose-500">{c.oldValue}</span> →{" "}
                            <span className="font-semibold text-emerald-600">{c.newValue}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
