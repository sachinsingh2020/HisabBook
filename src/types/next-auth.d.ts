import "next-auth";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      name?: string | null;
      email?: string | null;
      image?: string | null;
      activeWorkspaceId?: string | null;
      language?: "en" | "hi";
      theme?: "light" | "dark";
    };
  }
}
