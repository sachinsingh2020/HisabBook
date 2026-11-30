import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { connectDB } from "@/lib/mongodb";
import { User, IUser } from "@/models/User";
import { Workspace, IWorkspace } from "@/models/Workspace";

export async function getAuthUser(): Promise<IUser | null> {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) return null;

  await connectDB();
  const user = await User.findOne({ email: session.user.email.toLowerCase() });
  return user;
}

export async function getWorkspaceContext(): Promise<{
  user: IUser;
  workspace: IWorkspace;
} | null> {
  const user = await getAuthUser();
  if (!user) return null;

  let workspace: IWorkspace | null = null;
  if (user.activeWorkspaceId) {
    workspace = await Workspace.findOne({
      _id: user.activeWorkspaceId,
      "members.userId": user._id,
    });
  }

  if (!workspace) {
    workspace = await Workspace.findOne({ "members.userId": user._id });
    if (workspace) {
      user.activeWorkspaceId = workspace._id;
      await user.save();
    }
  }

  if (!workspace) return null;
  return { user, workspace };
}
