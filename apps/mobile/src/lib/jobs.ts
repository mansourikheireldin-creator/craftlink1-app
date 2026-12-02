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
