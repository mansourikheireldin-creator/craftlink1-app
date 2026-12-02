import { clerkMiddleware } from "@clerk/nextjs/server";

/**
 * Clerk's web session handling for the admin panel only (Phase 11). The mobile API routes keep
 * verifying their own Bearer tokens (lib/auth.ts) and don't pass through here.
 */
export default clerkMiddleware();

export const config = { matcher: ["/admin/:path*"] };
