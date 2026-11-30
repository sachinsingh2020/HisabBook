import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { getAuthUser } from "@/lib/session-helper";

export async function GET() {
  try {
    const user = await getAuthUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    return NextResponse.json({
      profile: {
        name: user.name,
        email: user.email,
        image: user.image,
      },
      language: user.language || "en",
      theme: user.theme || "light",
      appLock: {
        enabled: user.appLock?.enabled || false,
        mode: user.appLock?.mode || "none",
        hasPin: Boolean(user.appLock?.pinHash),
        hasPattern: Boolean(user.appLock?.patternHash),
        biometricCount: user.webauthnCredentials?.length || 0,
      },
      webauthnCredentials: (user.webauthnCredentials || []).map((c) => ({
        credentialId: c.credentialId,
        deviceName: c.deviceName,
        createdAt: c.createdAt,
      })),
    });
  } catch (error) {
    console.error("Settings GET error:", error);
    return NextResponse.json({ error: "Failed to load settings" }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const user = await getAuthUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();

    if (body.name && String(body.name).trim()) {
      user.name = String(body.name).trim();
    }
    if (body.language === "en" || body.language === "hi") {
      user.language = body.language;
    }
    if (body.theme === "light" || body.theme === "dark") {
      user.theme = body.theme;
    }

    if (body.appLock) {
      const { enabled, mode, pin, pattern } = body.appLock;
      if (enabled === false || mode === "none") {
        user.appLock.enabled = false;
        user.appLock.mode = "none";
      } else if (mode === "pin") {
        if (pin) {
          const pinStr = String(pin).trim();
          if (!/^\d{4,6}$/.test(pinStr)) {
            return NextResponse.json({ error: "PIN must be 4 to 6 digits." }, { status: 400 });
          }
          user.appLock.pinHash = await bcrypt.hash(pinStr, 10);
        } else if (!user.appLock.pinHash) {
          return NextResponse.json({ error: "Please enter a new PIN." }, { status: 400 });
        }
        user.appLock.enabled = true;
        user.appLock.mode = "pin";
      } else if (mode === "pattern") {
        if (pattern) {
          const patternStr = String(pattern).trim();
          if (patternStr.split("-").length < 4) {
            return NextResponse.json(
              { error: "Pattern must connect at least 4 dots." },
              { status: 400 }
            );
          }
          user.appLock.patternHash = await bcrypt.hash(patternStr, 10);
        } else if (!user.appLock.patternHash) {
          return NextResponse.json({ error: "Please draw a pattern." }, { status: 400 });
        }
        user.appLock.enabled = true;
        user.appLock.mode = "pattern";
      } else if (mode === "biometric") {
        if (!user.webauthnCredentials || user.webauthnCredentials.length === 0) {
          return NextResponse.json(
            { error: "Register a fingerprint/passkey first." },
            { status: 400 }
          );
        }
        user.appLock.enabled = true;
        user.appLock.mode = "biometric";
      }
    }

    await user.save();

    return NextResponse.json({
      message: "Settings updated.",
      language: user.language,
      theme: user.theme,
      appLock: {
        enabled: user.appLock.enabled,
        mode: user.appLock.mode,
      },
    });
  } catch (error) {
    console.error("Settings PATCH error:", error);
    return NextResponse.json({ error: "Failed to update settings" }, { status: 500 });
  }
}
