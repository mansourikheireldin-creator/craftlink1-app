import * as Sentry from "@sentry/nextjs";

/**
 * Shared helpers for JSON API routes called by the mobile app.
 * Error format: `{ error: { code, fields? } }`. The app maps codes to localized messages.
 */

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    readonly fields?: { field: string; code: string }[],
  ) {
    super(code);
  }
}

/**
 * Native apps send no Origin header and need no CORS. Browser builds (Expo web) do: allow only
 * origins listed in CORS_ALLOWED_ORIGINS (comma-separated), e.g. http://localhost:8081.
 */
function corsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get("origin");
  const allowed = (process.env.CORS_ALLOWED_ORIGINS ?? "")
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean);
  if (!origin || !allowed.includes(origin)) return {};
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "GET, PUT, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Authorization, Content-Type",
    "Access-Control-Max-Age": "600",
    Vary: "Origin",
  };
}

export function preflight(req: Request): Response {
  return new Response(null, { status: 204, headers: corsHeaders(req) });
}

export function json(req: Request, body: unknown, status = 200): Response {
  return Response.json(body, {
    status,
    headers: { ...corsHeaders(req), "Cache-Control": "no-store" },
  });
}

export async function readJson(req: Request): Promise<unknown> {
  try {
    return await req.json();
  } catch {
    throw new ApiError(400, "invalid_json");
  }
}

/**
 * Wraps a route handler: maps ApiError to its response and logs anything else without PII.
 * Dynamic routes receive Next's route context (`await ctx.params`) as the second argument.
 */
export function handler<Ctx = unknown>(route: string, fn: (req: Request, ctx: Ctx) => Promise<Response>) {
  return async (req: Request, ctx: Ctx): Promise<Response> => {
    try {
      return await fn(req, ctx);
    } catch (err) {
      if (err instanceof ApiError) {
        return json(req, { error: { code: err.code, fields: err.fields } }, err.status);
      }
      // Log the route and error only: never request bodies, tokens or personal data.
      console.error(`[api] ${route} failed:`, err instanceof Error ? err.message : err);
      // Phase 13: report to Sentry (craft-api); scrubEvent strips headers, bodies and user data.
      Sentry.captureException(err, { tags: { route } });
      return json(req, { error: { code: "server_error" } }, 500);
    }
  };
}
