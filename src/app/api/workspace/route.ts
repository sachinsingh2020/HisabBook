import { NextResponse } from "next/server";
import crypto from "crypto";
import { getAuthUser } from "@/lib/session-helper";
import { Workspace } from "@/models/Workspace";
import { Invite } from "@/models/Invite";
import { User } from "@/models/User";

export async function GET() {
  try {
    const user = await getAuthUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const workspaces = await Workspace.find({ "members.userId": user._id }).lean();

    let activeWorkspace = workspaces.find(
      (w) => w._id.toString() === user.activeWorkspaceId?.toString()
    );
    if (!activeWorkspace && workspaces.length > 0) {
      activeWorkspace = workspaces[0];
      user.activeWorkspaceId = activeWorkspace._id;
      await user.save();
    }

    let members: Array<{
      userId: string;
      name: string;
      email: string;
      role: string;
      joinedAt: Date;
    }> = [];
    let sentInvites: Array<{
      _id: string;
      email: string;
      status: string;
      token: string;
      createdAt: Date;
    }> = [];

    if (activeWorkspace) {
      const memberIds = activeWorkspace.members.map((m) => m.userId);
      const users = await User.find({ _id: { $in: memberIds } })
        .select("name email")
        .lean();
      const userMap = new Map(users.map((u) => [u._id.toString(), u]));

      members = activeWorkspace.members.map((m) => {
        const u = userMap.get(m.userId.toString());
        return {
          userId: m.userId.toString(),
          name: u?.name || "Member",
          email: u?.email || "",
          role: m.role,
          joinedAt: m.joinedAt,
        };
      });

      const invites = await Invite.find({
        workspaceId: activeWorkspace._id,
        status: "pending",
      })
        .sort({ createdAt: -1 })
        .lean();
      sentInvites = invites.map((inv) => ({
        _id: inv._id.toString(),
        email: inv.email,
        status: inv.status,
        token: inv.token,
        createdAt: inv.createdAt,
      }));
    }

    // Pending invites addressed to the current user
    const myPendingInvites = await Invite.find({
      email: user.email,
      status: "pending",
      expiresAt: { $gt: new Date() },
    })
      .populate("workspaceId", "name")
      .lean();

    return NextResponse.json({
      workspaces: workspaces.map((w) => ({
        _id: w._id.toString(),
        name: w.name,
        inviteCode: w.inviteCode,
      })),
      activeWorkspace: activeWorkspace
        ? {
            _id: activeWorkspace._id.toString(),
            name: activeWorkspace.name,
            inviteCode: activeWorkspace.inviteCode,
            incomeCategories: activeWorkspace.incomeCategories,
            expenseCategories: activeWorkspace.expenseCategories,
            members,
            sentInvites,
          }
        : null,
      myPendingInvites: myPendingInvites.map((inv) => ({
        _id: inv._id.toString(),
        token: inv.token,
        invitedByName: inv.invitedByName,
        workspaceName:
          (inv.workspaceId as unknown as { name?: string })?.name || "Family Workspace",
      })),
    });
  } catch (error) {
    console.error("Workspace GET error:", error);
    return NextResponse.json({ error: "Failed to load workspace" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const user = await getAuthUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const name = String(body.name || "").trim();
    if (!name) {
      return NextResponse.json({ error: "Workspace name is required." }, { status: 400 });
    }

    const inviteCode = crypto.randomBytes(4).toString("hex").toUpperCase();
    const workspace = await Workspace.create({
      name,
      createdBy: user._id,
      members: [{ userId: user._id, role: "admin", joinedAt: new Date() }],
      inviteCode,
    });

    user.activeWorkspaceId = workspace._id;
    await user.save();

    return NextResponse.json(
      {
        workspace: {
          _id: workspace._id.toString(),
          name: workspace.name,
          inviteCode: workspace.inviteCode,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Workspace POST error:", error);
    return NextResponse.json({ error: "Failed to create workspace" }, { status: 500 });
  }
}
