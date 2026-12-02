import { NextResponse } from "next/server";
import { getWorkspaceContext } from "@/lib/session-helper";
import { Udhaar } from "@/models/Udhaar";
import { Transaction } from "@/models/Transaction";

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

    const udhaar = await Udhaar.findOne({
      _id: id,
      workspaceId: ctx.workspace._id,
    });
    if (!udhaar) {
      return NextResponse.json({ error: "Udhaar entry not found" }, { status: 404 });
    }

    const body = await req.json();

    // Soft Delete (Void / Cancel)
    if (body.action === "void") {
      if (udhaar.status === "voided") {
        return NextResponse.json({ error: "Already voided." }, { status: 400 });
      }
      const prevStatus = udhaar.status;
      udhaar.status = "voided";
      udhaar.editCount += 1;
      udhaar.revisions.push({
        editedBy: ctx.user._id,
        editedByName: ctx.user.name,
        editedAt: new Date(),
        changes: [{ field: "status", oldValue: prevStatus, newValue: "voided" }],
      });
      await udhaar.save();

      await Transaction.updateMany(
        { workspaceId: ctx.workspace._id, linkedUdhaarId: udhaar._id, status: "active" },
        {
          status: "voided",
          voidedBy: ctx.user._id,
          voidedByName: ctx.user.name,
          voidedAt: new Date(),
          voidReason: "Linked Udhaar voided",
        }
      );

      return NextResponse.json({ entry: udhaar });
    }

    // Restore from Voided
    if (body.action === "restore") {
      if (udhaar.status !== "voided") {
        return NextResponse.json({ error: "Entry is not voided." }, { status: 400 });
      }
      const paidSum = udhaar.payments.reduce((s, p) => s + p.amount, 0);
      const nextRemaining = Math.max(0, Number((udhaar.principalAmount - paidSum).toFixed(2)));
      udhaar.remainingAmount = nextRemaining;
      udhaar.status =
        nextRemaining === 0 ? "settled" : paidSum > 0 ? "partial" : "open";
      udhaar.editCount += 1;
      udhaar.revisions.push({
        editedBy: ctx.user._id,
        editedByName: ctx.user.name,
        editedAt: new Date(),
        changes: [{ field: "status", oldValue: "voided", newValue: udhaar.status }],
      });
      await udhaar.save();

      await Transaction.updateMany(
        { workspaceId: ctx.workspace._id, linkedUdhaarId: udhaar._id, status: "voided" },
        { status: "active" }
      );

      return NextResponse.json({ entry: udhaar });
    }

    // Field edits
    const changes: { field: string; oldValue: string; newValue: string }[] = [];

    if (body.personName !== undefined) {
      const next = String(body.personName).trim();
      if (!next) return NextResponse.json({ error: "Person name required." }, { status: 400 });
      if (next !== udhaar.personName) {
        changes.push({ field: "personName", oldValue: udhaar.personName, newValue: next });
        udhaar.personName = next;
      }
    }

    if (body.personPhone !== undefined) {
      const next = String(body.personPhone || "").trim();
      if (next !== (udhaar.personPhone || "")) {
        changes.push({
          field: "personPhone",
          oldValue: udhaar.personPhone || "(empty)",
          newValue: next || "(empty)",
        });
        udhaar.personPhone = next || undefined;
      }
    }

    if (body.direction === "given" || body.direction === "taken") {
      if (body.direction !== udhaar.direction) {
        changes.push({
          field: "direction",
          oldValue: udhaar.direction,
          newValue: body.direction,
        });
        udhaar.direction = body.direction;
      }
    }

    if (body.amount !== undefined) {
      const nextAmount = Number(body.amount);
      if (!Number.isFinite(nextAmount) || nextAmount <= 0) {
        return NextResponse.json({ error: "Valid positive amount required." }, { status: 400 });
      }
      if (nextAmount !== udhaar.principalAmount) {
        changes.push({
          field: "principalAmount",
          oldValue: String(udhaar.principalAmount),
          newValue: String(nextAmount),
        });
        udhaar.principalAmount = nextAmount;
      }
    }

    if (body.dueDate !== undefined) {
      const oldDue = udhaar.dueDate ? udhaar.dueDate.toISOString().slice(0, 10) : "(none)";
      const newDue = body.dueDate ? String(body.dueDate).slice(0, 10) : "(none)";
      if (oldDue !== newDue) {
        changes.push({ field: "dueDate", oldValue: oldDue, newValue: newDue });
        udhaar.dueDate = body.dueDate ? new Date(body.dueDate) : undefined;
      }
    }

    if (body.note !== undefined) {
      const nextNote = String(body.note || "").trim();
      if (nextNote !== udhaar.note) {
        changes.push({
          field: "note",
          oldValue: udhaar.note || "(empty)",
          newValue: nextNote || "(empty)",
        });
        udhaar.note = nextNote;
      }
    }

    if (changes.length === 0) {
      return NextResponse.json({ error: "No changes detected." }, { status: 400 });
    }

    if (udhaar.status !== "voided") {
      const paidSum = udhaar.payments.reduce((s, p) => s + p.amount, 0);
      udhaar.remainingAmount = Math.max(
        0,
        Number((udhaar.principalAmount - paidSum).toFixed(2))
      );
      udhaar.status =
        udhaar.remainingAmount === 0 ? "settled" : paidSum > 0 ? "partial" : "open";
    }

    udhaar.editCount += 1;
    udhaar.revisions.push({
      editedBy: ctx.user._id,
      editedByName: ctx.user.name,
      editedAt: new Date(),
      changes,
    });
    await udhaar.save();

    // Sync initial linked Common Fund transaction if present
    if (udhaar.initialTransactionId) {
      await Transaction.findOneAndUpdate(
        { _id: udhaar.initialTransactionId, workspaceId: ctx.workspace._id },
        {
          type: udhaar.direction === "given" ? "expense" : "income",
          amount: udhaar.principalAmount,
          category: udhaar.direction === "given" ? "Udhaar Diya" : "Udhaar Liya",
          note: `${udhaar.direction === "given" ? "Udhaar given to" : "Udhaar taken from"} ${udhaar.personName}${udhaar.note ? ` — ${udhaar.note}` : ""}`,
        }
      );
    }

    return NextResponse.json({
      entry: {
        ...udhaar.toObject(),
        _id: udhaar._id.toString(),
        workspaceId: udhaar.workspaceId.toString(),
        createdBy: udhaar.createdBy.toString(),
      },
    });
  } catch (error) {
    console.error("Udhaar PATCH error:", error);
    return NextResponse.json({ error: "Failed to update udhaar" }, { status: 500 });
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const ctx = await getWorkspaceContext();
    if (!ctx) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const { id } = await context.params;

    const udhaar = await Udhaar.findOneAndDelete({
      _id: id,
      workspaceId: ctx.workspace._id,
    });

    if (!udhaar) {
      return NextResponse.json({ error: "Udhaar entry not found" }, { status: 404 });
    }

    // Also permanently remove any Common Fund transactions linked to this Udhaar
    await Transaction.deleteMany({
      workspaceId: ctx.workspace._id,
      linkedUdhaarId: udhaar._id,
    });

    return NextResponse.json({ message: "Udhaar permanently deleted." });
  } catch (error) {
    console.error("Udhaar DELETE error:", error);
    return NextResponse.json({ error: "Failed to delete udhaar" }, { status: 500 });
  }
}
