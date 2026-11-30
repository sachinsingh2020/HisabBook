import { NextResponse } from "next/server";
import crypto from "crypto";
import { getAuthUser } from "@/lib/session-helper";

export async function GET() {
  try {
    const user = await getAuthUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const challenge = crypto.randomBytes(32).toString("base64url");
    return NextResponse.json({
      challenge,
      user: {
        id: user._id.toString(),
        name: user.email,
        displayName: user.name,
      },
      credentialIds: (user.webauthnCredentials || []).map((c) => c.credentialId),
    });
  } catch (error) {
    console.error("WebAuthn GET error:", error);
    return NextResponse.json({ error: "Failed to generate challenge" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const user = await getAuthUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const { credentialId, publicKey, deviceName } = body;

    if (!credentialId || !publicKey) {
      return NextResponse.json({ error: "Invalid passkey payload" }, { status: 400 });
    }

    const already = user.webauthnCredentials.some((c) => c.credentialId === credentialId);
    if (!already) {
      user.webauthnCredentials.push({
        credentialId,
        publicKey,
        counter: 0,
        deviceName: String(deviceName || "My Device").slice(0, 60),
        createdAt: new Date(),
      });
    }

    user.appLock.enabled = true;
    user.appLock.mode = "biometric";
    await user.save();

    return NextResponse.json({
      message: "Fingerprint / Passkey registered!",
      biometricCount: user.webauthnCredentials.length,
    });
  } catch (error) {
    console.error("WebAuthn POST error:", error);
    return NextResponse.json({ error: "Failed to save passkey" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const user = await getAuthUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const credentialId = searchParams.get("credentialId");

    user.webauthnCredentials = user.webauthnCredentials.filter(
      (c) => c.credentialId !== credentialId
    );
    if (user.webauthnCredentials.length === 0 && user.appLock.mode === "biometric") {
      user.appLock.enabled = false;
      user.appLock.mode = "none";
    }
    await user.save();

    return NextResponse.json({ message: "Passkey removed" });
  } catch (error) {
    console.error("WebAuthn DELETE error:", error);
    return NextResponse.json({ error: "Failed to remove passkey" }, { status: 500 });
  }
}
