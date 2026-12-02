import { eq } from "drizzle-orm";
import { db } from "@/db";
import { conversations, messages } from "@/db/schema";
import { requireClerkUserId } from "@/lib/auth";
import { loadConversation, type ChatMessage } from "@/lib/chat/queries";
import { validateMessage } from "@/lib/chat/validation";
import { ApiError, handler, json, preflight, readJson } from "@/lib/http";
import { verifyUserImage } from "@/lib/imagekit";
import { isBlocked } from "@/lib/blocks";
import { emit } from "@/lib/events";
import { ensureUser } from "@/lib/users";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
type Ctx = { params: Promise<{ id: string }> };

/**
 * POST /api/conversations/:id/messages  { kind: "text", body } | { kind: "image", image } | { kind: "location", latitude, longitude }
 * Sends a message; images must already be on ImageKit in the sender's folder.
 */
export const POST = handler<Ctx>("POST /api/conversations/:id/messages", async (req, ctx) => {
  const user = await ensureUser(await requireClerkUserId(req));
  const { id } = await ctx.params;
  if (!UUID_PATTERN.test(id)) throw new ApiError(404, "not_found");
  const ref = await loadConversation(id, user);
  if (!ref) throw new ApiError(404, "not_found");
  if (await isBlocked(user.id, ref.counterpartUserId)) throw new ApiError(403, "blocked");

  const result = validateMessage(await readJson(req));
  if (!result.ok) throw new ApiError(422, result.code);
  const m = result.value;
  const image = m.kind === "image" ? await verifyUserImage(m.image, user.id) : null;

  const message: ChatMessage = {
    id: crypto.randomUUID(),
    kind: m.kind,
    body: m.kind === "text" ? m.body : null,
    imagePath: image?.filePath ?? null,
    latitude: m.kind === "location" ? m.latitude : null,
    longitude: m.kind === "location" ? m.longitude : null,
    mine: true,
    createdAt: new Date().toISOString(),
    readAt: null,
  };
  const now = new Date(message.createdAt);

  // neon-http runs a batch as one transaction.
  await db.batch([
    db.insert(messages).values({
      id: message.id,
      conversationId: id,
      senderUserId: user.id,
      kind: message.kind,
      body: message.body,
      imageFileId: image?.fileId ?? null,
      imagePath: message.imagePath,
      latitude: message.latitude,
      longitude: message.longitude,
      createdAt: now,
    }),
    db.update(conversations).set({ lastMessageAt: now }).where(eq(conversations.id, id)),
  ]);

  await emit("craft/message.sent", { messageId: message.id });
  return json(req, { message }, 201);
});

export const OPTIONS = preflight;
