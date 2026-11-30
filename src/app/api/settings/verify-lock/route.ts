import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { getAuthUser } from "@/lib/session-helper";

export async function POST(req: Request) {
  try {
    const user = await getAuthUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const { mode, value, credentialId } = body;

    if (mode === "pin") {
      if (!user.appLock?.pinHash) {
        return NextResponse.json({ verified: false, error: "PIN not configured" }, { status: 400 });
      }
      const match = await bcrypt.compare(String(value || ""), user.appLock.pinHash);
      return NextResponse.json({ verified: match }, { status: match ? 200 : 401 });
    }

    if (mode === "pattern") {
      if (!user.appLock?.patternHash) {
        return NextResponse.json(
          { verified: false, error: "Pattern not configured" },
          { status: 400 }
        );
      }
      const match = await bcrypt.compare(String(value || ""), user.appLock.patternHash);
      return NextResponse.json({ verified: match }, { status: match ? 200 : 401 });
    }

    if (mode === "biometric") {
      const exists = user.webauthnCredentials?.some((c) => c.credentialId === credentialId);
      if (!exists) {
        return NextResponse.json({ verified: false, error: "Unknown passkey" }, { status: 401 });
      }
      return NextResponse.json({ verified: true });
    }

    return NextResponse.json({ verified: false, error: "Unsupported lock mode" }, { status: 400 });
  } catch (error) {
    console.error("Verify lock error:", error);
    return NextResponse.json({ error: "Failed to verify lock" }, { status: 500 });
  }
}
