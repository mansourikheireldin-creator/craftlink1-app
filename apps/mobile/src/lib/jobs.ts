import { apiRequest } from '@/lib/api';
import type { ImageRef } from '@/lib/uploads';

/** Mirrors apps/api/src/lib/jobs (Phase 6). */
export type JobStatus = 'open' | 'in_progress' | 'completed' | 'cancelled';
export type JobUrgency = 'normal' | 'urgent';

export type MyJob = {
  id: string;
  status: JobStatus;
  urgency: JobUrgency;
  description: string;
  craft: { slug: string; nameAr: string };
  commune: { slug: string; nameAr: string };
  /** Offers still in play (pending or accepted). */
  offersCount: number;
  photoPath: string | null;
  createdAt: string;
};

export type JobInput = {
  craftSlug: string;
  communeSlug: string;
  description: string;
  urgency: JobUrgency;
  location: { latitude: number; longitude: number } | null;
  /** ImageKit references from uploadImages(); never local device URIs. */
  photos: ImageRef[];
};

export const DESCRIPTION_MIN = 10;
export const DESCRIPTION_MAX = 1000;
export const MAX_JOB_PHOTOS = 5;

export const JOB_STATUS_LABELS: Record<JobStatus, string> = {
  open: 'مفتوح',
  in_progress: 'قيد التنفيذ',
  completed: 'مكتمل',
  cancelled: 'ملغى',
};

export type JobOffer = {
  id: string;
  priceDzd: number;
  message: string;
  status: 'pending' | 'accepted' | 'withdrawn' | 'declined';
  createdAt: string;
  /** Phase 8: who marked the work done first, when the other side confirmed, and the review. */
  doneRequestedBy: 'client' | 'craftsman' | null;
  completedAt: string | null;
  review: { rating: number; comment: string | null } | null;
  craftsman: {
    id: string;
    firstName: string;
    lastName: string;
    photoPath: string | null;
    craftAr: string | null;
    availableNow: boolean;
  };
};

export type MyJobDetail = MyJob & { photos: string[]; offersClosed: boolean; offers: JobOffer[] };

export async function fetchMyJob(token: string | null, id: string) {
  return (await apiRequest<{ job: MyJobDetail }>(`/api/jobs/${encodeURIComponent(id)}`, { token })).job;
}

/** Accepts an offer; closeOthers stops new offers and declines the other pending ones. */
export async function acceptOffer(token: string | null, jobId: string, offerId: string, closeOthers: boolean) {
  return (
    await apiRequest<{ job: MyJobDetail }>(
      `/api/jobs/${encodeURIComponent(jobId)}/offers/${encodeURIComponent(offerId)}/accept`,
      { token, method: 'POST', body: { closeOthers } },
    )
  ).job;
}

/** The client marks the accepted work done, or confirms the craftsman's "done". */
export async function markDoneAsClient(token: string | null, offerId: string) {
  return (await apiRequest<{ job: MyJobDetail }>(`/api/offers/${encodeURIComponent(offerId)}/done`, { token, method: 'POST' })).job;
}

export const REVIEW_COMMENT_MAX = 1000;

export async function sendReview(token: string | null, offerId: string, rating: number, comment: string | null) {
  return (
    await apiRequest<{ job: MyJobDetail }>(`/api/offers/${encodeURIComponent(offerId)}/review`, {
      token,
      method: 'POST',
      body: { rating, comment },
    })
  ).job;
}

export async function cancelJob(token: string | null, id: string) {
  return (await apiRequest<{ job: MyJobDetail }>(`/api/jobs/${encodeURIComponent(id)}/cancel`, { token, method: 'POST' })).job;
}

export async function fetchMyJobs(token: string | null) {
  return (await apiRequest<{ jobs: MyJob[] }>('/api/jobs', { token })).jobs;
}

export async function createJob(token: string | null, input: JobInput) {
  return apiRequest<{ id: string; jobs: MyJob[] }>('/api/jobs', { token, method: 'POST', body: input });
}

/** Arabic message for a server field error from POST /api/jobs. */
export function jobFieldMessage(field: string, code: string): string {
  if (code === 'not_found') return 'هذا الاختيار لم يعد متاحاً، اختر من جديد';
  if (field === 'description') {
    if (code === 'too_short') return `اكتب ${DESCRIPTION_MIN} أحرف على الأقل`;
    if (code === 'too_long') return `${DESCRIPTION_MAX} حرف كحد أقصى`;
  }
  if (code === 'required') return 'هذا الحقل مطلوب';
  return 'تعذّر حفظ الطلب. تحقّق من المعلومات وحاول مرة أخرى.';
}
