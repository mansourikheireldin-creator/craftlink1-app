import { apiRequest } from '@/lib/api';

/** Mirrors apps/api/src/lib/safety.ts (Phase 10). */
export type ReportTarget = 'craftsman' | 'job' | 'message' | 'review' | 'user';
export type ReportReason = 'spam' | 'fraud' | 'abuse' | 'inappropriate' | 'other';

export const REPORT_REASONS: { value: ReportReason; label: string }[] = [
  { value: 'fraud', label: 'احتيال أو نصب' },
  { value: 'abuse', label: 'إساءة أو تهديد' },
  { value: 'inappropriate', label: 'محتوى غير لائق' },
  { value: 'spam', label: 'رسائل مزعجة أو إعلانات' },
  { value: 'other', label: 'سبب آخر' },
];
export const REPORT_DETAILS_MAX = 500;

export type BlockedUser = { userId: string; name: string; createdAt: string };

export async function blockUser(token: string | null, target: { craftsmanId: string } | { conversationId: string }) {
  return apiRequest<{ blockedUserId: string }>('/api/blocks', { token, method: 'POST', body: target });
}

export async function fetchBlocked(token: string | null) {
  return (await apiRequest<{ blocked: BlockedUser[] }>('/api/blocks', { token })).blocked;
}

export async function unblockUser(token: string | null, userId: string) {
  return apiRequest<{ ok: true }>(`/api/blocks/${encodeURIComponent(userId)}`, { token, method: 'DELETE' });
}

export async function sendReport(
  token: string | null,
  input: { targetType: ReportTarget; targetId: string; reason: ReportReason; details: string | null },
) {
  return apiRequest<{ ok: true }>('/api/reports', { token, method: 'POST', body: input });
}
