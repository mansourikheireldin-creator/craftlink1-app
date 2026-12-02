import { apiRequest } from '@/lib/api';
import type { ImageRef } from '@/lib/uploads';

/** Mirrors apps/api/src/lib/chat (Phase 7). */
export type MessageKind = 'text' | 'image' | 'location';

export type ChatMessage = {
  id: string;
  kind: MessageKind;
  body: string | null;
  imagePath: string | null;
  latitude: number | null;
  longitude: number | null;
  mine: boolean;
  createdAt: string;
  readAt: string | null;
};

export type ConversationSummary = {
  id: string;
  counterpart: { name: string; photoPath: string | null; craftAr: string | null; craftsmanId: string | null };
  lastMessage: { kind: MessageKind; body: string | null; mine: boolean; createdAt: string } | null;
  unreadCount: number;
  /** Phase 10: either side blocked the other; the chat is read-only. Optional for older APIs. */
  blocked?: boolean;
  /** My messages up to this time have been read by the other side. */
  readUpTo: string | null;
  updatedAt: string;
};

export type MessageInput =
  | { kind: 'text'; body: string }
  | { kind: 'image'; image: ImageRef }
  | { kind: 'location'; latitude: number; longitude: number };

export const MESSAGE_MAX = 2000;
/** How often an open chat checks for new messages, and how often the list refreshes. */
export const CHAT_POLL_MS = 4000;
export const LIST_POLL_MS = 30000;

export async function fetchConversations(token: string | null) {
  return (await apiRequest<{ conversations: ConversationSummary[] }>('/api/conversations', { token })).conversations;
}

/** Opens (or reopens) the client's chat with a craftsman; returns the conversation id. */
export async function openConversation(token: string | null, craftsmanId: string, jobId?: string) {
  return (
    await apiRequest<{ id: string }>('/api/conversations', { token, method: 'POST', body: { craftsmanId, jobId } })
  ).id;
}

export async function fetchConversation(token: string | null, id: string, after?: string) {
  const query = after ? `?after=${encodeURIComponent(after)}` : '';
  return apiRequest<{ conversation: ConversationSummary; messages: ChatMessage[] }>(
    `/api/conversations/${encodeURIComponent(id)}${query}`,
    { token },
  );
}

export async function sendMessage(token: string | null, id: string, input: MessageInput) {
  return (
    await apiRequest<{ message: ChatMessage }>(`/api/conversations/${encodeURIComponent(id)}/messages`, {
      token,
      method: 'POST',
      body: input,
    })
  ).message;
}

/** One line for the conversation list. */
export function previewOf(last: ConversationSummary['lastMessage']): string {
  if (!last) return 'ابدأ المحادثة';
  const text = last.kind === 'image' ? '📷 صورة' : last.kind === 'location' ? '📍 موقع' : (last.body ?? '');
  return last.mine ? `أنت: ${text}` : text;
}

/** Time for a message or list row: hh:mm today, otherwise the date. */
export function chatTime(iso: string): string {
  const d = new Date(iso);
  const today = new Date().toDateString() === d.toDateString();
  return today
    ? d.toLocaleTimeString('ar-DZ', { hour: '2-digit', minute: '2-digit' })
    : d.toLocaleDateString('ar-DZ', { day: 'numeric', month: 'short' });
}
