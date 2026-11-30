import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { connectDB } from "@/lib/mongodb";
import { User } from "@/models/User";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const name = String(body.name || "").trim();
    const email = String(body.email || "").toLowerCase().trim();
    const password = String(body.password || "");

    if (!name || !email || password.length < 6) {
      return NextResponse.json(
        { error: "Name, valid email, and password (min 6 chars) are required." },
        { status: 400 }
      );
    }

    await connectDB();
    const existing = await User.findOne({ email });

    if (existing) {
      if (existing.provider === "google" && !existing.passwordHash) {
        existing.passwordHash = await bcrypt.hash(password, 10);
        existing.provider = "both";
        if (!existing.name) existing.name = name;
        await existing.save();
        return NextResponse.json({ message: "Password added to your Google account." }, { status: 200 });
      }
      return NextResponse.json(
        { error: "An account with this email already exists." },
        { status: 409 }
      );
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({
      name,
      email,
      passwordHash,
      provider: "credentials",
    });

    return NextResponse.json(
      {
        message: "Account created successfully.",
        user: { id: user._id.toString(), name: user.name, email: user.email },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Register error:", error);
    return NextResponse.json({ error: "Failed to register user." }, { status: 500 });
  }
}
