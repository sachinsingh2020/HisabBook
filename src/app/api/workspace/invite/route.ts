import { NextResponse } from "next/server";
import crypto from "crypto";
import { getWorkspaceContext } from "@/lib/session-helper";
import { Invite } from "@/models/Invite";
import { sendInviteEmail } from "@/lib/mailer";

export async function POST(req: Request) {
  try {
    const ctx = await getWorkspaceContext();
    if (!ctx) {
      return NextResponse.json({ error: "Unauthorized or no active workspace" }, { status: 401 });
    }

    const { user, workspace } = ctx;
    const body = await req.json();
    const email = String(body.email || "").toLowerCase().trim();

    if (!email || !email.includes("@")) {
      return NextResponse.json({ error: "Valid email is required." }, { status: 400 });
    }

    if (email === user.email) {
      return NextResponse.json({ error: "You are already in this workspace." }, { status: 400 });
    }

    const token = crypto.randomBytes(24).toString("hex");
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days

    await Invite.updateMany(
      { workspaceId: workspace._id, email, status: "pending" },
      { status: "expired" }
    );

    const invite = await Invite.create({
      workspaceId: workspace._id,
      email,
      token,
      invitedBy: user._id,
      invitedByName: user.name,
      status: "pending",
      expiresAt,
    });

    const baseUrl = process.env.NEXTAUTH_URL || "http://localhost:3000";
    const inviteUrl = `${baseUrl}/invite/${token}`;

    const mailResult = await sendInviteEmail({
      to: email,
      inviterName: user.name,
      workspaceName: workspace.name,
      inviteUrl,
    });

    return NextResponse.json(
      {
        inviteId: invite._id.toString(),
        inviteUrl,
        emailSent: mailResult.sent,
        emailError: mailResult.error,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Invite POST error:", error);
    return NextResponse.json({ error: "Failed to create invite" }, { status: 500 });
  }
}
