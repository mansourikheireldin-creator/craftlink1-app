import { verifyToken } from "@clerk/nextjs/server";
import { ApiError } from "./http";

/**
 * Verifies the Clerk session token the app sends as `Authorization: Bearer <token>` and returns
 * the Clerk user id (`sub`). The user id always comes from the verified token, never the body.
 */
export async function requireClerkUserId(req: Request): Promise<string> {
  const header = req.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  if (!token) throw new ApiError(401, "unauthenticated");

  const secretKey = process.env.CLERK_SECRET_KEY;
  if (!secretKey) throw new Error("CLERK_SECRET_KEY is not set");

  try {
    const payload = await verifyToken(token, { secretKey });
    if (!payload.sub) throw new ApiError(401, "unauthenticated");
    return payload.sub;
  } catch (err) {
    if (err instanceof ApiError) throw err;
    throw new ApiError(401, "unauthenticated");
  }
}
