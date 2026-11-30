import { NextResponse } from "next/server";
import { getWorkspaceContext } from "@/lib/session-helper";
import { Transaction } from "@/models/Transaction";

export async function GET(req: Request) {
  try {
    const ctx = await getWorkspaceContext();
    if (!ctx) {
      return NextResponse.json({ error: "Unauthorized or no workspace" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const type = searchParams.get("type");
    const category = searchParams.get("category");
    const createdBy = searchParams.get("createdBy");
    const status = searchParams.get("status"); // "active" | "voided" | "all"
    const isInvestment = searchParams.get("isInvestment");
    const from = searchParams.get("from");
    const to = searchParams.get("to");
    const q = searchParams.get("q")?.trim();
    const limit = Math.min(Number(searchParams.get("limit") || 100), 500);
    const page = Math.max(Number(searchParams.get("page") || 1), 1);

    const query: Record<string, unknown> = {
      workspaceId: ctx.workspace._id,
    };

    if (type === "income" || type === "expense") query.type = type;
    if (category && category !== "all") query.category = category;
    if (createdBy && createdBy !== "all") query.createdBy = createdBy;
    if (status && status !== "all") query.status = status;
    if (isInvestment === "true") query.isInvestment = true;

    if (from || to) {
      const dateFilter: Record<string, Date> = {};
      if (from) dateFilter.$gte = new Date(from);
      if (to) {
        const toDate = new Date(to);
        toDate.setHours(23, 59, 59, 999);
        dateFilter.$lte = toDate;
      }
      query.date = dateFilter;
    }

    if (q) {
      const regex = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
      query.$or = [{ note: regex }, { category: regex }, { createdByName: regex }];
    }

    const [transactions, totalCount] = await Promise.all([
      Transaction.find(query)
        .sort({ date: -1, createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Transaction.countDocuments(query),
    ]);

    return NextResponse.json({
      transactions: transactions.map((t) => ({
        ...t,
        _id: t._id.toString(),
        workspaceId: t.workspaceId.toString(),
        createdBy: t.createdBy.toString(),
        linkedUdhaarId: t.linkedUdhaarId?.toString() || null,
      })),
      totalCount,
      page,
      totalPages: Math.ceil(totalCount / limit),
    });
  } catch (error) {
    console.error("Transactions GET error:", error);
    return NextResponse.json({ error: "Failed to fetch transactions" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const ctx = await getWorkspaceContext();
    if (!ctx) {
      return NextResponse.json({ error: "Unauthorized or no workspace" }, { status: 401 });
    }

    const body = await req.json();
    const type = body.type === "income" ? "income" : "expense";
    const amount = Number(body.amount);
    const category = String(body.category || "").trim();
    const note = String(body.note || "").trim();
    const date = body.date ? new Date(body.date) : new Date();
    const isInvestment = Boolean(body.isInvestment);

    if (!Number.isFinite(amount) || amount <= 0) {
      return NextResponse.json({ error: "Valid positive amount is required." }, { status: 400 });
    }
    if (!category) {
      return NextResponse.json({ error: "Category is required." }, { status: 400 });
    }

    const tx = await Transaction.create({
      workspaceId: ctx.workspace._id,
      type,
      amount,
      category,
      date,
      note,
      createdBy: ctx.user._id,
      createdByName: ctx.user.name,
      status: "active",
      editCount: 0,
      revisions: [],
      isInvestment,
    });

    return NextResponse.json(
      {
        transaction: {
          ...tx.toObject(),
          _id: tx._id.toString(),
          workspaceId: tx.workspaceId.toString(),
          createdBy: tx.createdBy.toString(),
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Transaction POST error:", error);
    return NextResponse.json({ error: "Failed to create transaction" }, { status: 500 });
  }
}
