import mongoose, { Schema, Document, Model } from "mongoose";

export interface IRevisionChange {
  field: string;
  oldValue: string;
  newValue: string;
}

export interface ITransactionRevision {
  editedBy: mongoose.Types.ObjectId;
  editedByName: string;
  editedAt: Date;
  changes: IRevisionChange[];
  reason?: string;
}

export interface ITransaction extends Document {
  workspaceId: mongoose.Types.ObjectId;
  type: "income" | "expense";
  amount: number;
  category: string;
  date: Date;
  note: string;
  createdBy: mongoose.Types.ObjectId;
  createdByName: string;
  status: "active" | "voided";
  voidedBy?: mongoose.Types.ObjectId;
  voidedByName?: string;
  voidedAt?: Date;
  voidReason?: string;
  editCount: number;
  revisions: ITransactionRevision[];
  linkedUdhaarId?: mongoose.Types.ObjectId;
  isInvestment: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const RevisionChangeSchema = new Schema<IRevisionChange>(
  {
    field: { type: String, required: true },
    oldValue: { type: String, required: true },
    newValue: { type: String, required: true },
  },
  { _id: false }
);

const TransactionRevisionSchema = new Schema<ITransactionRevision>(
  {
    editedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    editedByName: { type: String, required: true },
    editedAt: { type: Date, default: Date.now },
    changes: { type: [RevisionChangeSchema], default: [] },
    reason: { type: String },
  },
  { _id: false }
);

const TransactionSchema = new Schema<ITransaction>(
  {
    workspaceId: { type: Schema.Types.ObjectId, ref: "Workspace", required: true },
    type: { type: String, enum: ["income", "expense"], required: true },
    amount: { type: Number, required: true, min: 0.01 },
    category: { type: String, required: true, trim: true },
    date: { type: Date, required: true, default: Date.now },
    note: { type: String, default: "", trim: true },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    createdByName: { type: String, required: true },
    status: { type: String, enum: ["active", "voided"], default: "active" },
    voidedBy: { type: Schema.Types.ObjectId, ref: "User" },
    voidedByName: { type: String },
    voidedAt: { type: Date },
    voidReason: { type: String },
    editCount: { type: Number, default: 0 },
    revisions: { type: [TransactionRevisionSchema], default: [] },
    linkedUdhaarId: { type: Schema.Types.ObjectId, ref: "Udhaar" },
    isInvestment: { type: Boolean, default: false },
  },
  { timestamps: true }
);

TransactionSchema.index({ workspaceId: 1, date: -1 });
TransactionSchema.index({ workspaceId: 1, category: 1 });
TransactionSchema.index({ workspaceId: 1, createdBy: 1 });
TransactionSchema.index({ workspaceId: 1, isInvestment: 1, date: -1 });

export const Transaction: Model<ITransaction> =
  mongoose.models.Transaction ||
  mongoose.model<ITransaction>("Transaction", TransactionSchema);
