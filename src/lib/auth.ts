import type { NextAuthOptions } from "next-auth";
import GoogleProvider from "next-auth/providers/google";
import CredentialsProvider from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { connectDB } from "@/lib/mongodb";
import { User } from "@/models/User";

export const authOptions: NextAuthOptions = {
  session: {
    strategy: "jwt",
    maxAge: 30 * 24 * 60 * 60, // 30 days
  },
  pages: {
    signIn: "/login",
  },
  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID || "",
      clientSecret: process.env.GOOGLE_CLIENT_SECRET || "",
    }),
    CredentialsProvider({
      name: "Email & Password",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) {
          throw new Error("Please enter both email and password.");
        }

        await connectDB();
        const email = credentials.email.toLowerCase().trim();
        const user = await User.findOne({ email });

        if (!user) {
          throw new Error("No account found with this email.");
        }

        if (!user.passwordHash) {
          throw new Error("This account uses Google Sign-In. Please continue with Google.");
        }

        const isValid = await bcrypt.compare(credentials.password, user.passwordHash);
        if (!isValid) {
          throw new Error("Incorrect password.");
        }

        return {
          id: user._id.toString(),
          name: user.name,
          email: user.email,
          image: user.image,
        };
      },
    }),
  ],
  callbacks: {
    async signIn({ user, account }) {
      if (account?.provider === "google" && user.email) {
        await connectDB();
        const email = user.email.toLowerCase().trim();
        let dbUser = await User.findOne({ email });

        if (!dbUser) {
          dbUser = await User.create({
            name: user.name || email.split("@")[0],
            email,
            image: user.image || undefined,
            provider: "google",
          });
        } else {
          let dirty = false;
          if (dbUser.provider === "credentials") {
            dbUser.provider = "both";
            dirty = true;
          }
          if (!dbUser.image && user.image) {
            dbUser.image = user.image;
            dirty = true;
          }
          if (dirty) await dbUser.save();
        }
        user.id = dbUser._id.toString();
      }
      return true;
    },
    async jwt({ token, user, trigger }) {
      if (user) {
        token.userId = user.id;
      }
      if (token.email && (user || trigger === "update" || !token.userId)) {
        await connectDB();
        const dbUser = await User.findOne({ email: token.email.toLowerCase() }).lean();
        if (dbUser) {
          token.userId = dbUser._id.toString();
          token.name = dbUser.name;
          token.activeWorkspaceId = dbUser.activeWorkspaceId?.toString() || null;
          token.language = dbUser.language || "en";
          token.theme = dbUser.theme || "light";
        }
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.userId as string;
        session.user.activeWorkspaceId = (token.activeWorkspaceId as string | null) ?? null;
        session.user.language = (token.language as "en" | "hi") ?? "en";
        session.user.theme = (token.theme as "light" | "dark") ?? "light";
      }
      return session;
    },
  },
  secret: process.env.NEXTAUTH_SECRET,
};
