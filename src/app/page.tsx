"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Wallet,
  ArrowDownLeft,
  ArrowUpRight,
  Users,
  ChevronRight,
  TrendingUp,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import AppShell from "@/components/AppShell";
import { useApp } from "@/components/Providers";
import { formatINR } from "@/lib/i18n";
import { getCached, setCached } from "@/lib/cache";
import { FullPageLoader } from "@/components/GlobalLoader";
import TransactionDetailModal, {
  TransactionItem,
} from "@/components/TransactionDetailModal";

interface DashboardData {
  summary: {
    commonFundBalance: number;
    totalIncome: number;
    totalExpense: number;
    udhaarReceivable: number;
    udhaarPayable: number;
  };
  monthlyChart: Array<{ label: string; income: number; expense: number }>;
  categoryBreakdown: Array<{ name: string; value: number }>;
  categoryByMonth?: Record<string, Array<{ name: string; value: number }>>;
  availableMonths?: Array<{ key: string; label: string }>;
  currentMonthKey?: string;
  memberBreakdown: Array<{ name: string; income: number; expense: number }>;
  recentTransactions: TransactionItem[];
}

const PIE_COLORS = ["#0f766e", "#f43f5e", "#f59e0b", "#3b82f6", "#8b5cf6", "#10b981", "#ec4899"];

export default function DashboardPage() {
  const { t, activeWorkspace } = useApp();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedTx, setSelectedTx] = useState<TransactionItem | null>(null);
  const [selectedCatMonth, setSelectedCatMonth] = useState<string>("current");

  const loadDashboard = useCallback(async () => {
    if (!activeWorkspace) return;
    const cacheKey = `dashboard_${activeWorkspace._id}`;
    const cached = getCached<DashboardData>(cacheKey);
    if (cached) {
      setData(cached);
      setLoading(false);
    }

    try {
      const res = await fetch("/api/dashboard", { cache: "no-store" });
      if (res.ok) {
        const fresh = await res.json();
        setCached(cacheKey, fresh);
        setData(fresh);
      }
    } finally {
      setLoading(false);
    }
  }, [activeWorkspace]);

  useEffect(() => {
    const id = setTimeout(() => {
      void loadDashboard();
    }, 0);
    const onRefresh = () => {
      void loadDashboard();
    };
    window.addEventListener("hisabbook:refresh", onRefresh);
    return () => {
      clearTimeout(id);
      window.removeEventListener("hisabbook:refresh", onRefresh);
    };
  }, [loadDashboard]);

  return (
    <AppShell onDataRefresh={loadDashboard}>
      <FullPageLoader visible={loading && !data} label="Loading Dashboard..." />
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight">{t.dashboard}</h1>
            <p className="text-sm text-slate-500">
              {activeWorkspace?.name} — Live Common Fund & Udhaar Overview
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <Users className="w-4 h-4 text-teal-600" />
            <span>{activeWorkspace?.members?.length || 1} family members synced</span>
          </div>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-gradient-to-br from-teal-600 to-teal-800 text-white rounded-3xl p-5 shadow-lg shadow-teal-600/20">
            <div className="flex items-center justify-between opacity-85 text-xs font-semibold">
              <span>{t.commonFund}</span>
              <Wallet className="w-5 h-5" />
            </div>
            <div className="text-3xl font-extrabold mt-2">
              {loading ? "..." : formatINR(data?.summary.commonFundBalance || 0)}
            </div>
            <div className="text-xs opacity-80 mt-2">
              In: {formatINR(data?.summary.totalIncome || 0)} · Out:{" "}
              {formatINR(data?.summary.totalExpense || 0)}
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 border border-slate-200 dark:border-slate-800 shadow-xs">
            <div className="flex items-center justify-between text-xs font-semibold text-emerald-600">
              <span>{t.udhaarReceivable}</span>
              <ArrowDownLeft className="w-5 h-5" />
            </div>
            <div className="text-2xl font-extrabold mt-2 text-slate-900 dark:text-white">
              {loading ? "..." : formatINR(data?.summary.udhaarReceivable || 0)}
            </div>
            <Link
              href="/udhaar"
              className="text-xs text-teal-600 font-semibold mt-2 inline-flex items-center gap-0.5 hover:underline"
            >
              View Udhaar Khata <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 border border-slate-200 dark:border-slate-800 shadow-xs">
            <div className="flex items-center justify-between text-xs font-semibold text-rose-600">
              <span>{t.udhaarPayable}</span>
              <ArrowUpRight className="w-5 h-5" />
            </div>
            <div className="text-2xl font-extrabold mt-2 text-slate-900 dark:text-white">
              {loading ? "..." : formatINR(data?.summary.udhaarPayable || 0)}
            </div>
            <Link
              href="/udhaar"
              className="text-xs text-teal-600 font-semibold mt-2 inline-flex items-center gap-0.5 hover:underline"
            >
              Manage Payables <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 border border-slate-200 dark:border-slate-800 shadow-xs">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
              <span>{t.totalExpense}</span>
              <TrendingUp className="w-5 h-5 text-amber-500" />
            </div>
            <div className="text-2xl font-extrabold mt-2 text-slate-900 dark:text-white">
              {loading ? "..." : formatINR(data?.summary.totalExpense || 0)}
            </div>
            <div className="text-xs text-slate-500 mt-2">
              {t.totalIncome}: {formatINR(data?.summary.totalIncome || 0)}
            </div>
          </div>
        </div>

        {/* Charts Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 bg-white dark:bg-slate-900 rounded-3xl p-5 border border-slate-200 dark:border-slate-800">
            <h2 className="font-bold text-base mb-4">{t.monthlyOverview}</h2>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data?.monthlyChart || []}>
                  <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="income" name="Income" fill="#0f766e" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="expense" name="Expense" fill="#f43f5e" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 border border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between gap-2 mb-4">
              <h2 className="font-bold text-base">{t.categoryExpense}</h2>
              <select
                value={
                  selectedCatMonth === "current"
                    ? data?.currentMonthKey || "all"
                    : selectedCatMonth
                }
                onChange={(e) => setSelectedCatMonth(e.target.value)}
                className="px-2.5 py-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold"
              >
                {(data?.availableMonths || []).map((m) => (
                  <option key={m.key} value={m.key}>
                    {m.label}
                  </option>
                ))}
                <option value="all">All Time</option>
              </select>
            </div>
            {(() => {
              const activeKey =
                selectedCatMonth === "current"
                  ? data?.currentMonthKey || "all"
                  : selectedCatMonth;
              const catData =
                activeKey === "all"
                  ? data?.categoryBreakdown || []
                  : data?.categoryByMonth?.[activeKey] || [];
              return catData.length ? (
                <>
                  <div className="h-44 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={catData}
                          dataKey="value"
                          nameKey="name"
                          innerRadius={42}
                          outerRadius={70}
                          paddingAngle={3}
                        >
                          {catData.map((_, idx) => (
                            <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="space-y-1.5 mt-2 max-h-28 overflow-y-auto text-xs">
                    {catData.map((c, idx) => (
                      <div key={c.name} className="flex items-center justify-between">
                        <span className="flex items-center gap-2 truncate">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }}
                          />
                          <span className="truncate">{c.name}</span>
                        </span>
                        <span className="font-semibold">{formatINR(c.value)}</span>
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <div className="h-52 flex items-center justify-center text-sm text-slate-400">
                  No expenses recorded for this period.
                </div>
              );
            })()}
          </div>
        </div>

        {/* Member Summary & Recent Transactions */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 border border-slate-200 dark:border-slate-800">
            <h2 className="font-bold text-base mb-4">{t.memberSummary}</h2>
            {data?.memberBreakdown?.length ? (
              <div className="space-y-3">
                {data.memberBreakdown.map((m) => (
                  <div
                    key={m.name}
                    className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 flex items-center justify-between"
                  >
                    <div className="font-semibold text-sm">{m.name}</div>
                    <div className="text-right text-xs">
                      <div className="text-emerald-600 font-semibold">+{formatINR(m.income)}</div>
                      <div className="text-rose-600 font-semibold">-{formatINR(m.expense)}</div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-slate-400">No member activity yet.</p>
            )}
          </div>

          <div className="lg:col-span-2 bg-white dark:bg-slate-900 rounded-3xl p-5 border border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-bold text-base">{t.recentHisab}</h2>
              <Link
                href="/transactions"
                className="text-xs font-semibold text-teal-600 hover:underline"
              >
                View All →
              </Link>
            </div>

            {data?.recentTransactions?.length ? (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {data.recentTransactions.map((tx) => (
                  <button
                    key={tx._id}
                    onClick={() => setSelectedTx(tx)}
                    className="w-full py-3 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/40 px-2 rounded-xl transition"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span
                          className={`font-semibold text-sm truncate ${
                            tx.status === "voided" ? "line-through text-slate-400" : ""
                          }`}
                        >
                          {tx.category}
                        </span>
                        {tx.editCount > 0 && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300 font-semibold">
                            Edited {tx.editCount}x
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-500 truncate">
                        {tx.note || "No note"} · by{" "}
                        <span className="font-medium text-slate-700 dark:text-slate-300">
                          {tx.createdByName}
                        </span>{" "}
                        · {new Date(tx.date).toLocaleDateString("en-IN")}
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
            ) : (
              <p className="text-sm text-slate-400 py-8 text-center">
                Abhi koi entry nahi hai. Upar &ldquo;Add&rdquo; button dabakar pehli entry daalein!
              </p>
            )}
          </div>
        </div>
      </div>

      <TransactionDetailModal
        key={selectedTx?._id || "closed"}
        tx={selectedTx}
        onClose={() => setSelectedTx(null)}
        onUpdated={loadDashboard}
      />
    </AppShell>
  );
}
