"use client";

import React, { useCallback, useEffect, useState } from "react";
import { TrendingUp, Search, Plus, Download, FileSpreadsheet } from "lucide-react";
import AppShell from "@/components/AppShell";
import { useApp } from "@/components/Providers";
import { formatINR } from "@/lib/i18n";
import { exportTransactionsToCSV, exportTransactionsToPDF } from "@/lib/export";
import { getCached, setCached } from "@/lib/cache";
import { FullPageLoader } from "@/components/GlobalLoader";
import QuickAddModal from "@/components/QuickAddModal";
import TransactionDetailModal, {
  TransactionItem,
} from "@/components/TransactionDetailModal";

export default function InvestmentsPage() {
  const { t, activeWorkspace } = useApp();
  const [rows, setRows] = useState<TransactionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [selectedTx, setSelectedTx] = useState<TransactionItem | null>(null);
  const [addInvOpen, setAddInvOpen] = useState(false);

  const loadInvestments = useCallback(async () => {
    if (!activeWorkspace) return;
    const isDefault = !q && !from && !to;
    const cacheKey = `inv_${activeWorkspace._id}`;
    if (isDefault) {
      const cached = getCached<TransactionItem[]>(cacheKey);
      if (cached) {
        setRows(cached);
        setLoading(false);
      }
    }

    try {
      const params = new URLSearchParams();
      params.set("isInvestment", "true");
      params.set("limit", "250");
      if (q) params.set("q", q);
      if (from) params.set("from", from);
      if (to) params.set("to", to);

      const res = await fetch(`/api/transactions?${params.toString()}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const data = await res.json();
        const list = data.transactions || [];
        if (isDefault) setCached(cacheKey, list);
        setRows(list);
      }
    } finally {
      setLoading(false);
    }
  }, [activeWorkspace, q, from, to]);

  useEffect(() => {
    const id = setTimeout(() => {
      void loadInvestments();
    }, 0);
    const onRefresh = () => {
      void loadInvestments();
    };
    window.addEventListener("hisabbook:refresh", onRefresh);
    return () => {
      clearTimeout(id);
      window.removeEventListener("hisabbook:refresh", onRefresh);
    };
  }, [loadInvestments]);

  const activeRows = rows.filter((r) => r.status === "active");
  const totalInvested = activeRows
    .filter((r) => r.type === "expense")
    .reduce((s, r) => s + r.amount, 0);
  const totalReturns = activeRows
    .filter((r) => r.type === "income")
    .reduce((s, r) => s + r.amount, 0);

  return (
    <AppShell onDataRefresh={loadInvestments}>
      <FullPageLoader visible={loading && rows.length === 0} label="Loading Investments..." />
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold flex items-center gap-2">
              <TrendingUp className="w-6 h-6 text-indigo-600" /> {t.investments}
            </h1>
            <p className="text-xs text-slate-500">
              Saari entries jahan &ldquo;Make it as Investment&rdquo; check kiya gaya hai
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() =>
                exportTransactionsToCSV(rows, `${activeWorkspace?.name || "HisabBook"}_Investments`)
              }
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold flex items-center gap-1.5"
            >
              <FileSpreadsheet className="w-4 h-4 text-emerald-600" /> {t.exportCsv}
            </button>
            <button
              onClick={() =>
                exportTransactionsToPDF(rows, `${activeWorkspace?.name || "HisabBook"}_Investments`)
              }
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold flex items-center gap-1.5"
            >
              <Download className="w-4 h-4 text-teal-600" /> {t.exportPdf}
            </button>
            <button
              onClick={() => setAddInvOpen(true)}
              className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm"
            >
              <Plus className="w-4 h-4" /> Add Investment
            </button>
          </div>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-gradient-to-br from-indigo-600 to-indigo-800 text-white rounded-3xl p-5 shadow-lg shadow-indigo-600/20">
            <div className="text-xs font-semibold opacity-85">Total Invested (Outflow)</div>
            <div className="text-2xl font-extrabold mt-1">{formatINR(totalInvested)}</div>
          </div>
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 border border-slate-200 dark:border-slate-800">
            <div className="text-xs font-semibold text-emerald-600">Investment Returns (Inflow)</div>
            <div className="text-2xl font-extrabold mt-1">{formatINR(totalReturns)}</div>
          </div>
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 border border-slate-200 dark:border-slate-800">
            <div className="text-xs font-semibold text-slate-500">Total Records</div>
            <div className="text-2xl font-extrabold mt-1">{activeRows.length}</div>
          </div>
        </div>

        {/* Search & Date Filter */}
        <div className="bg-white dark:bg-slate-900 rounded-3xl p-4 border border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder={t.searchPlaceholder}
              value={q}
              onChange={(e) => setQ(e.target.value)}
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
            />
          </div>
          <input
            type="date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
          />
          <input
            type="date"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
          />
        </div>

        {/* List */}
        <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 overflow-hidden">
          {loading ? (
            <div className="p-10 text-center text-sm text-slate-400">Loading investments...</div>
          ) : rows.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-400">
              Abhi koi investment record nahi hai. Naya bill add karte waqt &ldquo;Make it as Investment&rdquo; check karein!
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {rows.map((tx) => (
                <button
                  key={tx._id}
                  onClick={() => setSelectedTx(tx)}
                  className="w-full p-4 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50 transition"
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
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300 font-semibold">
                        Investment
                      </span>
                      {tx.editCount > 0 && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-700 font-semibold">
                          Edited {tx.editCount}x
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-500 truncate mt-0.5">
                      {tx.note || "No note"} · by {tx.createdByName} ·{" "}
                      {new Date(tx.date).toLocaleDateString("en-IN", {
                        day: "2-digit",
                        month: "short",
                        year: "numeric",
                      })}
                    </div>
                  </div>
                  <div
                    className={`font-bold text-sm shrink-0 ${
                      tx.status === "voided"
                        ? "line-through text-slate-400"
                        : tx.type === "income"
                        ? "text-emerald-600"
                        : "text-indigo-600 dark:text-indigo-400"
                    }`}
                  >
                    {tx.type === "income" ? "+" : "-"}
                    {formatINR(tx.amount)}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <QuickAddModal
        open={addInvOpen}
        onClose={() => setAddInvOpen(false)}
        onCreated={loadInvestments}
        defaultInvestment={true}
      />

      <TransactionDetailModal
        key={selectedTx?._id || "closed"}
        tx={selectedTx}
        onClose={() => setSelectedTx(null)}
        onUpdated={loadInvestments}
      />
    </AppShell>
  );
}
