import { requireClerkUserId } from "@/lib/auth";
import { parseDirectoryFilters } from "@/lib/directory/filters";
import { listCraftsmen } from "@/lib/directory/queries";
import { ApiError, handler, json, preflight } from "@/lib/http";
import { ensureUser } from "@/lib/users";

/**
 * GET /api/craftsmen?craft=&commune=&available=1&q=&limit=&offset=
 * The craftsman directory for signed-in users: available now first, then newest.
 */
export const GET = handler("GET /api/craftsmen", async (req) => {
  const user = await ensureUser(await requireClerkUserId(req));

  const filters = parseDirectoryFilters(new URL(req.url).searchParams);
  if (!filters.ok) throw new ApiError(400, "invalid_filters", filters.errors);

  const { items, hasMore } = await listCraftsmen(filters.value, user.id);
  const nextOffset = hasMore ? filters.value.offset + filters.value.limit : null;
  return json(req, { items, nextOffset });
});

export const OPTIONS = preflight;
