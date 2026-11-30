import { NextResponse } from "next/server";
import { getWorkspaceContext } from "@/lib/session-helper";
import { Transaction, IRevisionChange } from "@/models/Transaction";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const ctx = await getWorkspaceContext();
    if (!ctx) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const { id } = await context.params;

    const tx = await Transaction.findOne({
      _id: id,
      workspaceId: ctx.workspace._id,
    }).lean();

    if (!tx) {
      return NextResponse.json({ error: "Transaction not found" }, { status: 404 });
    }

    return NextResponse.json({
      transaction: {
        ...tx,
        _id: tx._id.toString(),
        workspaceId: tx.workspaceId.toString(),
        createdBy: tx.createdBy.toString(),
      },
    });
  } catch (error) {
    console.error("Transaction GET error:", error);
    return NextResponse.json({ error: "Failed to load transaction" }, { status: 500 });
  }
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const ctx = await getWorkspaceContext();
    if (!ctx) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const { id } = await context.params;

    const tx = await Transaction.findOne({
      _id: id,
      workspaceId: ctx.workspace._id,
    });

    if (!tx) {
      return NextResponse.json({ error: "Transaction not found" }, { status: 404 });
    }

    const body = await req.json();

    // Handle Void / Cancel (soft delete, never permanent delete)
    if (body.action === "void") {
      if (tx.status === "voided") {
        return NextResponse.json({ error: "Transaction is already voided." }, { status: 400 });
      }
      const reason = String(body.reason || "Marked as cancelled/void").trim();
      tx.status = "voided";
      tx.voidedBy = ctx.user._id;
      tx.voidedByName = ctx.user.name;
      tx.voidedAt = new Date();
      tx.voidReason = reason;
      tx.editCount += 1;
      tx.revisions.push({
        editedBy: ctx.user._id,
        editedByName: ctx.user.name,
        editedAt: new Date(),
        changes: [{ field: "status", oldValue: "active", newValue: "voided" }],
        reason,
      });
      await tx.save();
      return NextResponse.json({ transaction: tx });
    }

    // Handle Restore from voided
    if (body.action === "restore") {
      if (tx.status === "active") {
        return NextResponse.json({ error: "Transaction is already active." }, { status: 400 });
      }
      tx.status = "active";
      tx.editCount += 1;
      tx.revisions.push({
        editedBy: ctx.user._id,
        editedByName: ctx.user.name,
        editedAt: new Date(),
        changes: [{ field: "status", oldValue: "voided", newValue: "active" }],
        reason: String(body.reason || "Restored entry"),
      });
      await tx.save();
      return NextResponse.json({ transaction: tx });
    }

    // Handle field edits with full diff tracking
    const changes: IRevisionChange[] = [];

    if (body.type && (body.type === "income" || body.type === "expense") && body.type !== tx.type) {
      changes.push({ field: "type", oldValue: tx.type, newValue: body.type });
      tx.type = body.type;
    }

    if (body.amount !== undefined) {
      const nextAmount = Number(body.amount);
      if (!Number.isFinite(nextAmount) || nextAmount <= 0) {
        return NextResponse.json({ error: "Amount must be positive." }, { status: 400 });
      }
      if (nextAmount !== tx.amount) {
        changes.push({
          field: "amount",
          oldValue: String(tx.amount),
          newValue: String(nextAmount),
        });
        tx.amount = nextAmount;
      }
    }

    if (body.category !== undefined) {
      const nextCat = String(body.category).trim();
      if (nextCat && nextCat !== tx.category) {
        changes.push({ field: "category", oldValue: tx.category, newValue: nextCat });
        tx.category = nextCat;
      }
    }

    if (body.date !== undefined) {
      const nextDate = new Date(body.date);
      const oldDay = tx.date.toISOString().slice(0, 10);
      const newDay = nextDate.toISOString().slice(0, 10);
      if (!isNaN(nextDate.getTime()) && oldDay !== newDay) {
        changes.push({ field: "date", oldValue: oldDay, newValue: newDay });
        tx.date = nextDate;
      }
    }

    if (body.note !== undefined) {
      const nextNote = String(body.note).trim();
      if (nextNote !== tx.note) {
        changes.push({
          field: "note",
          oldValue: tx.note || "(empty)",
          newValue: nextNote || "(empty)",
        });
        tx.note = nextNote;
      }
    }

    if (body.isInvestment !== undefined) {
      const nextInv = Boolean(body.isInvestment);
      if (nextInv !== Boolean(tx.isInvestment)) {
        changes.push({
          field: "isInvestment",
          oldValue: tx.isInvestment ? "Yes" : "No",
          newValue: nextInv ? "Yes" : "No",
        });
        tx.isInvestment = nextInv;
      }
    }

    if (changes.length === 0) {
      return NextResponse.json({ error: "No changes detected." }, { status: 400 });
    }

    tx.editCount += 1;
    tx.revisions.push({
      editedBy: ctx.user._id,
      editedByName: ctx.user.name,
      editedAt: new Date(),
      changes,
      reason: body.reason ? String(body.reason).trim() : undefined,
    });

    await tx.save();

    return NextResponse.json({
      transaction: {
        ...tx.toObject(),
        _id: tx._id.toString(),
        workspaceId: tx.workspaceId.toString(),
        createdBy: tx.createdBy.toString(),
      },
    });
  } catch (error) {
    console.error("Transaction PATCH error:", error);
    return NextResponse.json({ error: "Failed to update transaction" }, { status: 500 });
  }
}
