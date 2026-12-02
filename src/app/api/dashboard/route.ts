import { NextResponse } from "next/server";
import { getWorkspaceContext } from "@/lib/session-helper";
import { Transaction } from "@/models/Transaction";
import { Udhaar } from "@/models/Udhaar";

export async function GET() {
  try {
    const ctx = await getWorkspaceContext();
    if (!ctx) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const workspaceId = ctx.workspace._id;

    const [activeTransactions, recentTransactions, openUdhaars] = await Promise.all([
      Transaction.find({ workspaceId, status: "active" })
        .select("type amount category date createdByName")
        .lean(),
      Transaction.find({ workspaceId })
        .sort({ date: -1, createdAt: -1 })
        .limit(8)
        .lean(),
      Udhaar.find({ workspaceId, status: { $in: ["open", "partial"] } })
        .select("direction remainingAmount")
        .lean(),
    ]);

    let totalIncome = 0;
    let totalExpense = 0;
    const categoryMap = new Map<string, number>();
    const categoryByMonthMap = new Map<string, Map<string, number>>();
    const monthLabelMap = new Map<string, string>();
    const memberMap = new Map<string, { name: string; income: number; expense: number }>();

    // Last 6 months buckets
    const now = new Date();
    const currentMonthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
    const monthBuckets: { key: string; label: string; income: number; expense: number }[] = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      const label = d.toLocaleDateString("en-IN", { month: "short", year: "2-digit" });
      monthBuckets.push({ key, label, income: 0, expense: 0 });
    }
    const monthMap = new Map(monthBuckets.map((b) => [b.key, b]));

    for (const t of activeTransactions) {
      if (t.type === "income") totalIncome += t.amount;
      else totalExpense += t.amount;

      const d = new Date(t.date);
      const mKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      if (!monthLabelMap.has(mKey)) {
        monthLabelMap.set(
          mKey,
          d.toLocaleDateString("en-IN", { month: "short", year: "numeric" })
        );
      }

      if (t.type === "expense") {
        categoryMap.set(t.category, (categoryMap.get(t.category) || 0) + t.amount);
        if (!categoryByMonthMap.has(mKey)) {
          categoryByMonthMap.set(mKey, new Map<string, number>());
        }
        const mCatMap = categoryByMonthMap.get(mKey)!;
        mCatMap.set(t.category, (mCatMap.get(t.category) || 0) + t.amount);
      }

      const memberEntry = memberMap.get(t.createdByName) || {
        name: t.createdByName,
        income: 0,
        expense: 0,
      };
      if (t.type === "income") memberEntry.income += t.amount;
      else memberEntry.expense += t.amount;
      memberMap.set(t.createdByName, memberEntry);

      const bucket = monthMap.get(mKey);
      if (bucket) {
        if (t.type === "income") bucket.income += t.amount;
        else bucket.expense += t.amount;
      }
    }

    let udhaarReceivable = 0;
    let udhaarPayable = 0;
    for (const u of openUdhaars) {
      if (u.direction === "given") udhaarReceivable += u.remainingAmount;
      else udhaarPayable += u.remainingAmount;
    }

    const categoryBreakdown = Array.from(categoryMap.entries())
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);

    const categoryByMonth: Record<string, Array<{ name: string; value: number }>> = {};
    for (const [mKey, mCatMap] of categoryByMonthMap.entries()) {
      categoryByMonth[mKey] = Array.from(mCatMap.entries())
        .map(([name, value]) => ({ name, value }))
        .sort((a, b) => b.value - a.value);
    }

    if (!monthLabelMap.has(currentMonthKey)) {
      monthLabelMap.set(
        currentMonthKey,
        now.toLocaleDateString("en-IN", { month: "short", year: "numeric" })
      );
    }

    const availableMonths = Array.from(monthLabelMap.entries())
      .map(([key, label]) => ({ key, label }))
      .sort((a, b) => b.key.localeCompare(a.key));

    const memberBreakdown = Array.from(memberMap.values());

    return NextResponse.json({
      summary: {
        commonFundBalance: totalIncome - totalExpense,
        totalIncome,
        totalExpense,
        udhaarReceivable,
        udhaarPayable,
      },
      monthlyChart: monthBuckets,
      categoryBreakdown,
      categoryByMonth,
      availableMonths,
      currentMonthKey,
      memberBreakdown,
      recentTransactions: recentTransactions.map((t) => ({
        ...t,
        _id: t._id.toString(),
        workspaceId: t.workspaceId.toString(),
        createdBy: t.createdBy.toString(),
      })),
    });
  } catch (error) {
    console.error("Dashboard GET error:", error);
    return NextResponse.json({ error: "Failed to load dashboard" }, { status: 500 });
  }
}
