"use client";

import React, { useState } from "react";
import { X, ArrowDownLeft, ArrowUpRight } from "lucide-react";
import { useApp } from "@/components/Providers";
import { invalidateCache } from "@/lib/cache";

interface Props {
  open: boolean;
  onClose: () => void;
  onCreated: () => void;
  defaultInvestment?: boolean;
}

export default function QuickAddModal({ open, onClose, onCreated, defaultInvestment = false }: Props) {
  const { t, activeWorkspace, startLoading, stopLoading } = useApp();
  const [type, setType] = useState<"income" | "expense">("expense");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState("Ghar Kharch");
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [note, setNote] = useState("");
  const [isInvestment, setIsInvestment] = useState(defaultInvestment);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  if (!open) return null;

  const categories =
    type === "income"
      ? activeWorkspace?.incomeCategories || ["Job / Salary", "Kheti (Farming)", "Gaay / Dairy", "Other Income"]
      : activeWorkspace?.expenseCategories || ["Ghar Kharch", "Kheti (Farming)", "Gaay / Dairy", "Dawai / Medical", "Bijli / Bill", "Shaadi / Function", "Other Expense"];

  const handleTypeChange = (next: "income" | "expense") => {
    setType(next);
    const list =
      next === "income"
        ? activeWorkspace?.incomeCategories || ["Job / Salary"]
        : activeWorkspace?.expenseCategories || ["Ghar Kharch"];
    setCategory(list[0] || "Other");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    startLoading("Saving Hisab...");
    try {
      const res = await fetch("/api/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type, amount: Number(amount), category, date, note, isInvestment }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to save entry");
      } else {
        invalidateCache();
        setAmount("");
        setNote("");
        setIsInvestment(defaultInvestment);
        onCreated();
        onClose();
      }
    } catch {
      setError("Network error");
    } finally {
      setSaving(false);
      stopLoading();
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="w-full sm:max-w-md bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl border border-slate-200 dark:border-slate-800">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-bold text-slate-900 dark:text-white">{t.addEntry}</h3>
          <button
            onClick={onClose}
            className="p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="text-xs text-red-600 bg-red-50 dark:bg-red-950/40 p-2.5 rounded-xl">
              {error}
            </div>
          )}

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => handleTypeChange("income")}
              className={`py-2.5 px-3 rounded-xl font-semibold text-sm flex items-center justify-center gap-1.5 border transition ${
                type === "income"
                  ? "bg-emerald-600 text-white border-emerald-600 shadow-sm"
                  : "border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
              }`}
            >
              <ArrowDownLeft className="w-4 h-4" /> {t.income}
            </button>
            <button
              type="button"
              onClick={() => handleTypeChange("expense")}
              className={`py-2.5 px-3 rounded-xl font-semibold text-sm flex items-center justify-center gap-1.5 border transition ${
                type === "expense"
                  ? "bg-rose-600 text-white border-rose-600 shadow-sm"
                  : "border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
              }`}
            >
              <ArrowUpRight className="w-4 h-4" /> {t.expense}
            </button>
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-500">{t.amount}</label>
            <input
              type="number"
              step="0.01"
              min="1"
              required
              autoFocus
              placeholder="0"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full mt-1 px-4 py-3 text-2xl font-bold rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-slate-500">{t.category}</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full mt-1 px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-white"
              >
                {categories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-500">{t.date}</label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full mt-1 px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-white"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-500">{t.note}</label>
            <input
              type="text"
              placeholder="e.g. Gehu ki khad, Gaay ka chara, Bijli bill..."
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="w-full mt-1 px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-white"
            />
          </div>

          <label className="flex items-start gap-2.5 p-3 rounded-2xl bg-teal-50/70 dark:bg-teal-950/30 border border-teal-100 dark:border-teal-900 cursor-pointer">
            <input
              type="checkbox"
              checked={isInvestment}
              onChange={(e) => setIsInvestment(e.target.checked)}
              className="mt-0.5 w-4 h-4 accent-teal-600 rounded"
            />
            <div>
              <span className="text-xs font-bold text-slate-800 dark:text-slate-100 block">
                {t.makeAsInvestment}
              </span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                Is entry ka alag record Investments section mein bhi save hoga
              </span>
            </div>
          </label>

          <button
            type="submit"
            disabled={saving}
            className="w-full py-3 rounded-2xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-sm shadow-lg shadow-teal-600/20 disabled:opacity-50 transition"
          >
            {saving ? "Saving..." : t.save}
          </button>
        </form>
      </div>
    </div>
  );
}
