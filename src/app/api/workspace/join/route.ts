import { NextResponse } from "next/server";
import { getAuthUser } from "@/lib/session-helper";
import { Workspace } from "@/models/Workspace";
import { Invite } from "@/models/Invite";

export async function POST(req: Request) {
  try {
    const user = await getAuthUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const token = body.token ? String(body.token).trim() : null;
    const inviteCode = body.inviteCode ? String(body.inviteCode).trim().toUpperCase() : null;

    let workspace = null;

    if (token) {
      const invite = await Invite.findOne({ token, status: "pending" });
      if (!invite || invite.expiresAt < new Date()) {
        return NextResponse.json({ error: "Invite link is invalid or expired." }, { status: 400 });
      }
      workspace = await Workspace.findById(invite.workspaceId);
      if (!workspace) {
        return NextResponse.json({ error: "Workspace no longer exists." }, { status: 404 });
      }
      invite.status = "accepted";
      await invite.save();
    } else if (inviteCode) {
      workspace = await Workspace.findOne({ inviteCode });
      if (!workspace) {
        return NextResponse.json({ error: "Invalid workspace code." }, { status: 404 });
      }
    } else {
      return NextResponse.json({ error: "Invite token or code is required." }, { status: 400 });
    }

    const alreadyMember = workspace.members.some(
      (m) => m.userId.toString() === user._id.toString()
    );
    if (!alreadyMember) {
      workspace.members.push({ userId: user._id, role: "member", joinedAt: new Date() });
      await workspace.save();
    }

    user.activeWorkspaceId = workspace._id;
    await user.save();

    return NextResponse.json({
      message: `Joined ${workspace.name}!`,
      workspaceId: workspace._id.toString(),
      workspaceName: workspace.name,
    });
  } catch (error) {
    console.error("Join workspace error:", error);
    return NextResponse.json({ error: "Failed to join workspace" }, { status: 500 });
  }
}
