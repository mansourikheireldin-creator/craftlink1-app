import { and, asc, desc, eq, gt, isNull, ne, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  clientProfiles,
  conversations,
  crafts,
  craftsmanCrafts,
  craftsmanProfiles,
  messages,
  type MessageKind,
  type User,
} from "@/db/schema";
import { blockedBetween } from "@/lib/safety";

/** Which side of a conversation the signed-in user is on. */
export type Side = "client" | "craftsman";

export type ConversationRef = {
  id: string;
  side: Side;
  clientUserId: string;
  craftsmanProfileId: string;
  /** The other person's user id (for blocks and reports). */
  counterpartUserId: string;
};

/**
 * The conversation if the user takes part in it; the side follows the active mode when an account
 * could match both (it never does in practice: a client can't open a chat with their own profile).
 */
export async function loadConversation(id: string, user: User): Promise<ConversationRef | null> {
  const [row] = await db
    .select({
      id: conversations.id,
      clientUserId: conversations.clientUserId,
      craftsmanProfileId: conversations.craftsmanProfileId,
      craftsmanUserId: craftsmanProfiles.userId,
    })
    .from(conversations)
    .innerJoin(craftsmanProfiles, eq(craftsmanProfiles.id, conversations.craftsmanProfileId))
    .where(eq(conversations.id, id))
    .limit(1);
  if (!row) return null;
  const isClient = row.clientUserId === user.id;
  const isCraftsman = row.craftsmanUserId === user.id;
  if (!isClient && !isCraftsman) return null;
  const side: Side = isClient && isCraftsman ? (user.role === "craftsman" ? "craftsman" : "client") : isClient ? "client" : "craftsman";
  return {
    id: row.id,
    side,
    clientUserId: row.clientUserId,
    craftsmanProfileId: row.craftsmanProfileId,
    counterpartUserId: side === "client" ? row.craftsmanUserId : row.clientUserId,
  };
}

/** The other person, as shown in the conversation header and list. */
export type Counterpart = { name: string; photoPath: string | null; craftAr: string | null; craftsmanId: string | null };

export type ConversationSummary = {
  id: string;
  counterpart: Counterpart;
  lastMessage: { kind: MessageKind; body: string | null; mine: boolean; createdAt: string } | null;
  unreadCount: number;
  /** Phase 10: either side blocked the other; the chat is read-only. */
  blocked: boolean;
  /** My messages up to this time have been read by the other side (read receipts). */
  readUpTo: string | null;
  updatedAt: string;
};

const primaryCraftAr = sql<string | null>`(select ${crafts.nameAr} from ${craftsmanCrafts} join ${crafts} on ${crafts.slug} = ${craftsmanCrafts.craftSlug} where ${craftsmanCrafts.profileId} = ${conversations.craftsmanProfileId} and ${craftsmanCrafts.isPrimary} limit 1)`;

function summaryQuery(userId: string) {
  return db
    .select({
      id: conversations.id,
      createdAt: conversations.createdAt,
      lastMessageAt: conversations.lastMessageAt,
      craftsmanId: craftsmanProfiles.id,
      craftsmanFirst: craftsmanProfiles.firstName,
      craftsmanLast: craftsmanProfiles.lastName,
      craftsmanPhoto: craftsmanProfiles.photoPath,
      clientFirst: clientProfiles.firstName,
      clientLast: clientProfiles.lastName,
      craftAr: primaryCraftAr,
      lastKind: sql<MessageKind | null>`(select ${messages.kind} from ${messages} where ${messages.conversationId} = ${conversations.id} order by ${messages.createdAt} desc limit 1)`,
      lastBody: sql<string | null>`(select ${messages.body} from ${messages} where ${messages.conversationId} = ${conversations.id} order by ${messages.createdAt} desc limit 1)`,
      lastSender: sql<string | null>`(select ${messages.senderUserId} from ${messages} where ${messages.conversationId} = ${conversations.id} order by ${messages.createdAt} desc limit 1)`,
      blocked: sql<boolean>`${blockedBetween(conversations.clientUserId, craftsmanProfiles.userId)}`,
      unread: sql<number>`(select count(*)::int from ${messages} where ${messages.conversationId} = ${conversations.id} and ${messages.senderUserId} <> ${userId} and ${messages.readAt} is null)`,
      readUpTo: sql<string | null>`(select max(${messages.createdAt}) from ${messages} where ${messages.conversationId} = ${conversations.id} and ${messages.senderUserId} = ${userId} and ${messages.readAt} is not null)`,
    })
    .from(conversations)
    .innerJoin(craftsmanProfiles, eq(craftsmanProfiles.id, conversations.craftsmanProfileId))
    .leftJoin(clientProfiles, eq(clientProfiles.userId, conversations.clientUserId));
}

type SummaryRow = Awaited<ReturnType<ReturnType<typeof summaryQuery>["execute"]>>[number];

function toSummary(r: SummaryRow, side: Side, userId: string): ConversationSummary {
  const counterpart: Counterpart =
    side === "client"
      ? {
          name: `${r.craftsmanFirst} ${r.craftsmanLast}`,
          photoPath: r.craftsmanPhoto,
          craftAr: r.craftAr,
          craftsmanId: r.craftsmanId,
        }
      : { name: [r.clientFirst, r.clientLast].filter(Boolean).join(" ") || "عميل", photoPath: null, craftAr: null, craftsmanId: null };
  return {
    id: r.id,
    counterpart,
    lastMessage:
      r.lastKind && r.lastMessageAt
        ? { kind: r.lastKind, body: r.lastBody, mine: r.lastSender === userId, createdAt: r.lastMessageAt.toISOString() }
        : null,
    unreadCount: Number(r.unread),
    blocked: Boolean(r.blocked),
    readUpTo: r.readUpTo ? new Date(r.readUpTo).toISOString() : null,
    updatedAt: (r.lastMessageAt ?? r.createdAt).toISOString(),
  };
}

/** The conversations of the active mode: as a client, or as the craftsman profile. Newest activity first. */
export async function listConversations(user: User, side: Side, craftsmanProfileId: string | null): Promise<ConversationSummary[]> {
  const where =
    side === "client"
      ? eq(conversations.clientUserId, user.id)
      : eq(conversations.craftsmanProfileId, craftsmanProfileId ?? "00000000-0000-0000-0000-000000000000");
  const rows = await summaryQuery(user.id)
    // Blocked pairs disappear from each other's list.
    .where(and(where, sql`not ${blockedBetween(conversations.clientUserId, craftsmanProfiles.userId)}`))
    .orderBy(desc(sql`coalesce(${conversations.lastMessageAt}, ${conversations.createdAt})`))
    .limit(100);
  return rows.map((r) => toSummary(r, side, user.id));
}

export async function getConversationSummary(ref: ConversationRef, user: User): Promise<ConversationSummary | null> {
  const [row] = await summaryQuery(user.id).where(eq(conversations.id, ref.id)).limit(1);
  return row ? toSummary(row, ref.side, user.id) : null;
}

export type ChatMessage = {
  id: string;
  kind: MessageKind;
  body: string | null;
  imagePath: string | null;
  latitude: number | null;
  longitude: number | null;
  mine: boolean;
  createdAt: string;
  /** When the other side opened it (for the sender's read receipt). */
  readAt: string | null;
};

/** Messages oldest first; with `after`, only newer ones (the app polls with its last timestamp). */
export async function listMessages(conversationId: string, userId: string, after: Date | null): Promise<ChatMessage[]> {
  const rows = await db
    .select()
    .from(messages)
    .where(after ? and(eq(messages.conversationId, conversationId), gt(messages.createdAt, after)) : eq(messages.conversationId, conversationId))
    .orderBy(after ? asc(messages.createdAt) : desc(messages.createdAt))
    .limit(200);
  // Without `after` the newest 200 were taken; show them oldest first.
  const ordered = after ? rows : rows.reverse();
  return ordered.map((m) => ({
    id: m.id,
    kind: m.kind,
    body: m.body,
    imagePath: m.imagePath,
    latitude: m.latitude,
    longitude: m.longitude,
    mine: m.senderUserId === userId,
    createdAt: m.createdAt.toISOString(),
    readAt: m.readAt?.toISOString() ?? null,
  }));
}

/** Marks the other side's unread messages as read. */
export async function markRead(conversationId: string, userId: string): Promise<void> {
  await db
    .update(messages)
    .set({ readAt: new Date() })
    .where(and(eq(messages.conversationId, conversationId), ne(messages.senderUserId, userId), isNull(messages.readAt)));
}
