import { getAuth } from "@/lib/auth";

// Everything under /api/auth belongs to Better Auth: starting a sign-in,
// Google's reply (/api/auth/callback/google), signing out.
const handler = (request: Request) => getAuth().handler(request);

export { handler as GET, handler as POST };
