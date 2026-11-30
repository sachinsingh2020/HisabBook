import mongoose, { Schema, Document, Model } from "mongoose";

export interface IWebAuthnCredential {
  credentialId: string;
  publicKey: string;
  counter: number;
  deviceName: string;
  createdAt: Date;
}

export interface IUser extends Document {
  name: string;
  email: string;
  passwordHash?: string;
  image?: string;
  provider: "credentials" | "google" | "both";
  activeWorkspaceId?: mongoose.Types.ObjectId;
  language: "en" | "hi";
  theme: "light" | "dark";
  appLock: {
    enabled: boolean;
    mode: "none" | "pin" | "pattern" | "biometric";
    pinHash?: string;
    patternHash?: string;
  };
  webauthnCredentials: IWebAuthnCredential[];
  createdAt: Date;
  updatedAt: Date;
}

const WebAuthnCredentialSchema = new Schema<IWebAuthnCredential>(
  {
    credentialId: { type: String, required: true },
    publicKey: { type: String, required: true },
    counter: { type: Number, default: 0 },
    deviceName: { type: String, default: "My Device" },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const UserSchema = new Schema<IUser>(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String },
    image: { type: String },
    provider: {
      type: String,
      enum: ["credentials", "google", "both"],
      default: "credentials",
    },
    activeWorkspaceId: { type: Schema.Types.ObjectId, ref: "Workspace" },
    language: { type: String, enum: ["en", "hi"], default: "en" },
    theme: { type: String, enum: ["light", "dark"], default: "light" },
    appLock: {
      enabled: { type: Boolean, default: false },
      mode: {
        type: String,
        enum: ["none", "pin", "pattern", "biometric"],
        default: "none",
      },
      pinHash: { type: String },
      patternHash: { type: String },
    },
    webauthnCredentials: { type: [WebAuthnCredentialSchema], default: [] },
  },
  { timestamps: true }
);

export const User: Model<IUser> =
  mongoose.models.User || mongoose.model<IUser>("User", UserSchema);
