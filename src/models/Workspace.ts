import mongoose, { Schema, Document, Model } from "mongoose";

export interface IWorkspaceMember {
  userId: mongoose.Types.ObjectId;
  role: "admin" | "member";
  joinedAt: Date;
}

export interface IWorkspace extends Document {
  name: string;
  createdBy: mongoose.Types.ObjectId;
  members: IWorkspaceMember[];
  inviteCode: string;
  incomeCategories: string[];
  expenseCategories: string[];
  createdAt: Date;
  updatedAt: Date;
}

const WorkspaceMemberSchema = new Schema<IWorkspaceMember>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    role: { type: String, enum: ["admin", "member"], default: "member" },
    joinedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const WorkspaceSchema = new Schema<IWorkspace>(
  {
    name: { type: String, required: true, trim: true },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    members: { type: [WorkspaceMemberSchema], default: [] },
    inviteCode: { type: String, required: true, unique: true },
    incomeCategories: {
      type: [String],
      default: ["Job / Salary", "Kheti (Farming)", "Gaay / Dairy", "Udhaar Wapsi", "Other Income"],
    },
    expenseCategories: {
      type: [String],
      default: [
        "Ghar Kharch",
        "Kheti (Farming)",
        "Gaay / Dairy",
        "Dawai / Medical",
        "Bijli / Bill",
        "Shaadi / Function",
        "Udhaar Diya",
        "Other Expense",
      ],
    },
  },
  { timestamps: true }
);

WorkspaceSchema.index({ "members.userId": 1 });

export const Workspace: Model<IWorkspace> =
  mongoose.models.Workspace || mongoose.model<IWorkspace>("Workspace", WorkspaceSchema);
