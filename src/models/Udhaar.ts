import mongoose, { Schema, Document, Model } from "mongoose";

export interface IUdhaarPayment {
  amount: number;
  date: Date;
  note: string;
  recordedBy: mongoose.Types.ObjectId;
  recordedByName: string;
  transactionId?: mongoose.Types.ObjectId;
}

export interface IUdhaarRevision {
  editedBy: mongoose.Types.ObjectId;
  editedByName: string;
  editedAt: Date;
  changes: { field: string; oldValue: string; newValue: string }[];
}

export interface IUdhaar extends Document {
  workspaceId: mongoose.Types.ObjectId;
  personName: string;
  personPhone?: string;
  direction: "given" | "taken"; // given = bahar diya (receivable), taken = bahar se liya (payable)
  principalAmount: number;
  remainingAmount: number;
  date: Date;
  dueDate?: Date;
  note: string;
  status: "open" | "partial" | "settled" | "voided";
  createdBy: mongoose.Types.ObjectId;
  createdByName: string;
  payments: IUdhaarPayment[];
  editCount: number;
  revisions: IUdhaarRevision[];
  initialTransactionId?: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const UdhaarPaymentSchema = new Schema<IUdhaarPayment>(
  {
    amount: { type: Number, required: true, min: 0.01 },
    date: { type: Date, default: Date.now },
    note: { type: String, default: "" },
    recordedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    recordedByName: { type: String, required: true },
    transactionId: { type: Schema.Types.ObjectId, ref: "Transaction" },
  },
  { _id: true }
);

const UdhaarRevisionSchema = new Schema<IUdhaarRevision>(
  {
    editedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    editedByName: { type: String, required: true },
    editedAt: { type: Date, default: Date.now },
    changes: [
      {
        field: { type: String, required: true },
        oldValue: { type: String, required: true },
        newValue: { type: String, required: true },
        _id: false,
      },
    ],
  },
  { _id: false }
);

const UdhaarSchema = new Schema<IUdhaar>(
  {
    workspaceId: { type: Schema.Types.ObjectId, ref: "Workspace", required: true },
    personName: { type: String, required: true, trim: true },
    personPhone: { type: String, trim: true },
    direction: { type: String, enum: ["given", "taken"], required: true },
    principalAmount: { type: Number, required: true, min: 0.01 },
    remainingAmount: { type: Number, required: true, min: 0 },
    date: { type: Date, required: true, default: Date.now },
    dueDate: { type: Date },
    note: { type: String, default: "", trim: true },
    status: {
      type: String,
      enum: ["open", "partial", "settled", "voided"],
      default: "open",
    },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    createdByName: { type: String, required: true },
    payments: { type: [UdhaarPaymentSchema], default: [] },
    editCount: { type: Number, default: 0 },
    revisions: { type: [UdhaarRevisionSchema], default: [] },
    initialTransactionId: { type: Schema.Types.ObjectId, ref: "Transaction" },
  },
  { timestamps: true }
);

UdhaarSchema.index({ workspaceId: 1, status: 1, date: -1 });
UdhaarSchema.index({ workspaceId: 1, personName: 1 });

export const Udhaar: Model<IUdhaar> =
  mongoose.models.Udhaar || mongoose.model<IUdhaar>("Udhaar", UdhaarSchema);
