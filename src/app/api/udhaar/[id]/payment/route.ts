import { NextResponse } from "next/server";
import { getWorkspaceContext } from "@/lib/session-helper";
import { Udhaar } from "@/models/Udhaar";
import { Transaction } from "@/models/Transaction";

export async function POST(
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
    if (udhaar.status === "settled" || udhaar.status === "voided") {
      return NextResponse.json({ error: "This udhaar is already settled or voided." }, { status: 400 });
    }

    const body = await req.json();
    const amount = Number(body.amount);
    const date = body.date ? new Date(body.date) : new Date();
    const note = String(body.note || "").trim();
    const affectCommonFund = body.affectCommonFund !== false;

    if (!Number.isFinite(amount) || amount <= 0) {
      return NextResponse.json({ error: "Valid payment amount is required." }, { status: 400 });
    }
    if (amount > udhaar.remainingAmount) {
      return NextResponse.json(
        { error: `Payment cannot exceed remaining amount (₹${udhaar.remainingAmount}).` },
        { status: 400 }
      );
    }

    let txId = undefined;
    if (affectCommonFund) {
      const tx = await Transaction.create({
        workspaceId: ctx.workspace._id,
        type: udhaar.direction === "given" ? "income" : "expense",
        amount,
        category: udhaar.direction === "given" ? "Udhaar Wapsi" : "Udhaar Chukaya",
        date,
        note: `${udhaar.direction === "given" ? "Udhaar received from" : "Udhaar repaid to"} ${udhaar.personName}${note ? ` — ${note}` : ""}`,
        createdBy: ctx.user._id,
        createdByName: ctx.user.name,
        status: "active",
        linkedUdhaarId: udhaar._id,
      });
      txId = tx._id;
    }

    udhaar.remainingAmount = Number((udhaar.remainingAmount - amount).toFixed(2));
    udhaar.status = udhaar.remainingAmount === 0 ? "settled" : "partial";
    udhaar.payments.push({
      amount,
      date,
      note,
      recordedBy: ctx.user._id,
      recordedByName: ctx.user.name,
      transactionId: txId,
    });

    await udhaar.save();

    return NextResponse.json({
      entry: {
        ...udhaar.toObject(),
        _id: udhaar._id.toString(),
        workspaceId: udhaar.workspaceId.toString(),
        createdBy: udhaar.createdBy.toString(),
      },
    });
  } catch (error) {
    console.error("Udhaar payment error:", error);
    return NextResponse.json({ error: "Failed to record payment" }, { status: 500 });
  }
}
