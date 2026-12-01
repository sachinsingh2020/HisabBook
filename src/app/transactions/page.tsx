"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Search, Download, FileSpreadsheet, Filter } from "lucide-react";
import AppShell from "@/components/AppShell";
import { useApp } from "@/components/Providers";
import { formatINR } from "@/lib/i18n";
import { exportTransactionsToCSV, exportTransactionsToPDF } from "@/lib/export";
import { getCached, setCached } from "@/lib/cache";
import { FullPageLoader } from "@/components/GlobalLoader";
import TransactionDetailModal, {
  TransactionItem,
} from "@/components/TransactionDetailModal";

export default function TransactionsPage() {
  const { t, activeWorkspace } = useApp();
  const [rows, setRows] = useState<TransactionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedTx, setSelectedTx] = useState<TransactionItem | null>(null);

  const [q, setQ] = useState("");
  const [type, setType] = useState("all");
  const [category, setCategory] = useState("all");
  const [createdBy, setCreatedBy] = useState("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const loadTransactions = useCallback(async () => {
    if (!activeWorkspace) return;
    const isDefaultQuery = !q && type === "all" && category === "all" && createdBy === "all" && !from && !to;
    const cacheKey = `tx_${activeWorkspace._id}`;
    if (isDefaultQuery) {
      const cached = getCached<TransactionItem[]>(cacheKey);
      if (cached) {
        setRows(cached);
        setLoading(false);
      }
    }

    try {
      const params = new URLSearchParams();
      if (q) params.set("q", q);
      if (type !== "all") params.set("type", type);
      if (category !== "all") params.set("category", category);
      if (createdBy !== "all") params.set("createdBy", createdBy);
      if (from) params.set("from", from);
      if (to) params.set("to", to);
      params.set("limit", "250");

      const res = await fetch(`/api/transactions?${params.toString()}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const data = await res.json();
        const list = data.transactions || [];
        if (isDefaultQuery) setCached(cacheKey, list);
        setRows(list);
      }
    } finally {
      setLoading(false);
    }
  }, [activeWorkspace, q, type, category, createdBy, from, to]);

  useEffect(() => {
    const id = setTimeout(() => {
      void loadTransactions();
    }, 0);
    const onRefresh = () => {
      void loadTransactions();
    };
    window.addEventListener("hisabbook:refresh", onRefresh);
    return () => {
      clearTimeout(id);
      window.removeEventListener("hisabbook:refresh", onRefresh);
    };
  }, [loadTransactions]);

  const allCategories = Array.from(
    new Set([
      ...(activeWorkspace?.incomeCategories || []),
      ...(activeWorkspace?.expenseCategories || []),
    ])
  );

  const activeRows = rows.filter((r) => r.status === "active");
  const filteredIncome = activeRows
    .filter((r) => r.type === "income")
    .reduce((s, r) => s + r.amount, 0);
  const filteredExpense = activeRows
    .filter((r) => r.type === "expense")
    .reduce((s, r) => s + r.amount, 0);

  return (
    <AppShell onDataRefresh={loadTransactions}>
      <FullPageLoader visible={loading && rows.length === 0} label="Loading Hisab Ledger..." />
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold">{t.hisab}</h1>
            <p className="text-xs text-slate-500">
              Click any row to view Created By, Edit Count & Full Audit History
            </p>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => exportTransactionsToCSV(rows, activeWorkspace?.name || "HisabBook")}
              className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <FileSpreadsheet className="w-4 h-4 text-emerald-600" /> {t.exportCsv}
            </button>
            <button
              onClick={() => exportTransactionsToPDF(rows, activeWorkspace?.name || "HisabBook")}
              className="px-3.5 py-2 rounded-xl bg-teal-600 text-white text-xs font-semibold flex items-center gap-1.5 hover:bg-teal-700"
            >
              <Download className="w-4 h-4" /> {t.exportPdf}
            </button>
          </div>
        </div>

        {/* Filters */}
        <div className="bg-white dark:bg-slate-900 rounded-3xl p-4 border border-slate-200 dark:border-slate-800 space-y-3">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-500">
            <Filter className="w-3.5 h-3.5 text-teal-600" /> Search & Multi-Year Filters
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
            <div className="relative lg:col-span-2">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder={t.searchPlaceholder}
                value={q}
                onChange={(e) => setQ(e.target.value)}
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
              />
            </div>
            <select
              value={type}
              onChange={(e) => setType(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
            >
              <option value="all">All Types</option>
              <option value="income">Income (Aaya)</option>
              <option value="expense">Expense (Gaya)</option>
            </select>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
            >
              <option value="all">All Categories</option>
              {allCategories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <select
              value={createdBy}
              onChange={(e) => setCreatedBy(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
            >
              <option value="all">All Members</option>
              {activeWorkspace?.members.map((m) => (
                <option key={m.userId} value={m.userId}>
                  {m.name}
                </option>
              ))}
            </select>
            <div className="grid grid-cols-2 gap-1.5">
              <input
                type="date"
                value={from}
                onChange={(e) => setFrom(e.target.value)}
                title="From Date"
                className="px-2 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[11px]"
              />
              <input
                type="date"
                value={to}
                onChange={(e) => setTo(e.target.value)}
                title="To Date"
                className="px-2 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[11px]"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
            <span className="text-slate-500">Showing {rows.length} entries</span>
            <div className="flex gap-4 font-semibold">
              <span className="text-emerald-600">In: +{formatINR(filteredIncome)}</span>
              <span className="text-rose-600">Out: -{formatINR(filteredExpense)}</span>
              <span className="text-teal-700 dark:text-teal-400">
                Net: {formatINR(filteredIncome - filteredExpense)}
              </span>
            </div>
          </div>
        </div>

        {/* Responsive Table (Desktop) & Cards (Mobile) */}
        <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 overflow-hidden">
          {loading ? (
            <div className="p-10 text-center text-sm text-slate-400">Loading entries...</div>
          ) : rows.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-400">
              No transactions match your filters.
            </div>
          ) : (
            <>
              {/* Desktop Table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 dark:bg-slate-800/60 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-5 py-3">Date</th>
                      <th className="px-5 py-3">Category</th>
                      <th className="px-5 py-3">Note</th>
                      <th className="px-5 py-3">By</th>
                      <th className="px-5 py-3">Audit</th>
                      <th className="px-5 py-3 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {rows.map((tx) => (
                      <tr
                        key={tx._id}
                        onClick={() => setSelectedTx(tx)}
                        className="hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer transition"
                      >
                        <td className="px-5 py-3.5 text-xs text-slate-500 whitespace-nowrap">
                          {new Date(tx.date).toLocaleDateString("en-IN", {
                            day: "2-digit",
                            month: "short",
                            year: "numeric",
                          })}
                        </td>
                        <td className="px-5 py-3.5 font-semibold">
                          <span className={tx.status === "voided" ? "line-through text-slate-400" : ""}>
                            {tx.category}
                          </span>
                        </td>
                        <td className="px-5 py-3.5 text-slate-600 dark:text-slate-300 max-w-xs truncate">
                          {tx.note || "-"}
                        </td>
                        <td className="px-5 py-3.5 text-xs font-medium">{tx.createdByName}</td>
                        <td className="px-5 py-3.5 text-xs">
                          {tx.status === "voided" ? (
                            <span className="px-2 py-0.5 rounded-full bg-slate-200 text-slate-600 text-[11px] font-semibold">
                              VOID
                            </span>
                          ) : tx.editCount > 0 ? (
                            <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-700 text-[11px] font-semibold">
                              Edited {tx.editCount}x
                            </span>
                          ) : (
                            <span className="text-slate-400 text-[11px]">Original</span>
                          )}
                        </td>
                        <td
                          className={`px-5 py-3.5 text-right font-bold whitespace-nowrap ${
                            tx.status === "voided"
                              ? "line-through text-slate-400"
                              : tx.type === "income"
                              ? "text-emerald-600"
                              : "text-rose-600"
                          }`}
                        >
                          {tx.type === "income" ? "+" : "-"}
                          {formatINR(tx.amount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile Cards */}
              <div className="md:hidden divide-y divide-slate-100 dark:divide-slate-800">
                {rows.map((tx) => (
                  <button
                    key={tx._id}
                    onClick={() => setSelectedTx(tx)}
                    className="w-full p-4 flex items-center justify-between gap-3 text-left active:bg-slate-50 dark:active:bg-slate-800"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span
                          className={`font-bold text-sm truncate ${
                            tx.status === "voided" ? "line-through text-slate-400" : ""
                          }`}
                        >
                          {tx.category}
                        </span>
                        {tx.editCount > 0 && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-700 font-semibold">
                            {tx.editCount}x
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-500 truncate mt-0.5">
                        {tx.note || "No note"} · {tx.createdByName} ·{" "}
                        {new Date(tx.date).toLocaleDateString("en-IN")}
                      </div>
                    </div>
                    <div
                      className={`font-bold text-sm shrink-0 ${
                        tx.status === "voided"
                          ? "line-through text-slate-400"
                          : tx.type === "income"
                          ? "text-emerald-600"
                          : "text-rose-600"
                      }`}
                    >
                      {tx.type === "income" ? "+" : "-"}
                      {formatINR(tx.amount)}
                    </div>
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      <TransactionDetailModal
        key={selectedTx?._id || "closed"}
        tx={selectedTx}
        onClose={() => setSelectedTx(null)}
        onUpdated={loadTransactions}
      />
    </AppShell>
  );
}
