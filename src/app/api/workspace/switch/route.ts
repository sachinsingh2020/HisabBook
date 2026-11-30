import { NextResponse } from "next/server";
import { getAuthUser } from "@/lib/session-helper";
import { Workspace } from "@/models/Workspace";

export async function POST(req: Request) {
  try {
    const user = await getAuthUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { workspaceId } = await req.json();
    const workspace = await Workspace.findOne({
      _id: workspaceId,
      "members.userId": user._id,
    });

    if (!workspace) {
      return NextResponse.json({ error: "Workspace not found" }, { status: 404 });
    }

    user.activeWorkspaceId = workspace._id;
    await user.save();

    return NextResponse.json({ activeWorkspaceId: workspace._id.toString() });
  } catch (error) {
    console.error("Switch workspace error:", error);
    return NextResponse.json({ error: "Failed to switch workspace" }, { status: 500 });
  }
}
