import { NextResponse } from "next/server";
import { getWorkspaceContext } from "@/lib/session-helper";
import { Udhaar } from "@/models/Udhaar";
import { Transaction } from "@/models/Transaction";

export async function GET(req: Request) {
  try {
    const ctx = await getWorkspaceContext();
    if (!ctx) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const direction = searchParams.get("direction"); // "given" | "taken" | "all"
    const status = searchParams.get("status"); // "open" | "partial" | "settled" | "all"
    const q = searchParams.get("q")?.trim();

    const query: Record<string, unknown> = {
      workspaceId: ctx.workspace._id,
    };
    if (direction === "given" || direction === "taken") query.direction = direction;
    if (status && status !== "all") query.status = status;
    if (q) {
      const regex = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
      query.$or = [{ personName: regex }, { note: regex }, { personPhone: regex }];
    }

    const entries = await Udhaar.find(query).sort({ date: -1, createdAt: -1 }).lean();

    let totalReceivable = 0;
    let totalPayable = 0;
    for (const u of entries) {
      if (u.status !== "voided") {
        if (u.direction === "given") totalReceivable += u.remainingAmount;
        if (u.direction === "taken") totalPayable += u.remainingAmount;
      }
    }

    return NextResponse.json({
      entries: entries.map((u) => ({
        ...u,
        _id: u._id.toString(),
        workspaceId: u.workspaceId.toString(),
        createdBy: u.createdBy.toString(),
      })),
      summary: { totalReceivable, totalPayable },
    });
  } catch (error) {
    console.error("Udhaar GET error:", error);
    return NextResponse.json({ error: "Failed to fetch udhaar entries" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const ctx = await getWorkspaceContext();
    if (!ctx) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const personName = String(body.personName || "").trim();
    const personPhone = String(body.personPhone || "").trim();
    const direction = body.direction === "taken" ? "taken" : "given";
    const principalAmount = Number(body.amount);
    const date = body.date ? new Date(body.date) : new Date();
    const dueDate = body.dueDate ? new Date(body.dueDate) : undefined;
    const note = String(body.note || "").trim();
    const affectCommonFund = body.affectCommonFund !== false; // default true

    if (!personName) {
      return NextResponse.json({ error: "Person name is required." }, { status: 400 });
    }
    if (!Number.isFinite(principalAmount) || principalAmount <= 0) {
      return NextResponse.json({ error: "Valid positive amount is required." }, { status: 400 });
    }

    const udhaar = await Udhaar.create({
      workspaceId: ctx.workspace._id,
      personName,
      personPhone: personPhone || undefined,
      direction,
      principalAmount,
      remainingAmount: principalAmount,
      date,
      dueDate,
      note,
      status: "open",
      createdBy: ctx.user._id,
      createdByName: ctx.user.name,
      payments: [],
      editCount: 0,
      revisions: [],
    });

    if (affectCommonFund) {
      const tx = await Transaction.create({
        workspaceId: ctx.workspace._id,
        type: direction === "given" ? "expense" : "income",
        amount: principalAmount,
        category: direction === "given" ? "Udhaar Diya" : "Udhaar Liya",
        date,
        note: `${direction === "given" ? "Udhaar given to" : "Udhaar taken from"} ${personName}${note ? ` — ${note}` : ""}`,
        createdBy: ctx.user._id,
        createdByName: ctx.user.name,
        status: "active",
        linkedUdhaarId: udhaar._id,
      });
      udhaar.initialTransactionId = tx._id;
      await udhaar.save();
    }

    return NextResponse.json(
      {
        entry: {
          ...udhaar.toObject(),
          _id: udhaar._id.toString(),
          workspaceId: udhaar.workspaceId.toString(),
          createdBy: udhaar.createdBy.toString(),
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Udhaar POST error:", error);
    return NextResponse.json({ error: "Failed to create udhaar entry" }, { status: 500 });
  }
}
