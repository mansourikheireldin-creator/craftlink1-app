import { apiRequest } from '@/lib/api';
import type { JobStatus, JobUrgency } from '@/lib/jobs';

/** Mirrors apps/api/src/lib/jobs/craftsman-queries.ts (Phase 6). */
export type OfferStatus = 'pending' | 'accepted' | 'withdrawn' | 'declined';
export type MyOffer = {
  id: string;
  priceDzd: number;
  message: string;
  status: OfferStatus;
  /** Phase 8: who marked the work done first, when it was confirmed, and the client's rating. */
  doneRequestedBy: 'client' | 'craftsman' | null;
  completedAt: string | null;
  reviewRating: number | null;
};

export type CraftsmanJob = {
  id: string;
  status: JobStatus;
  urgency: JobUrgency;
  description: string;
  craft: { slug: string; nameAr: string };
  commune: { slug: string; nameAr: string };
  photoPath: string | null;
  createdAt: string;
  myOffer: MyOffer | null;
};

export type CraftsmanJobDetail = CraftsmanJob & {
  photos: string[];
  clientFirstName: string | null;
  acceptingOffers: boolean;
};

export const PRICE_MAX = 10_000_000;
export const OFFER_MESSAGE_MAX = 500;

export const OFFER_STATUS_LABELS: Record<OfferStatus, string> = {
  pending: 'عرضك قيد الانتظار',
  accepted: 'تم قبول عرضك',
  withdrawn: 'سحبت عرضك',
  declined: 'لم يُقبل عرضك',
};

/** 4500 → "4 500 د.ج" (grouped digits, wrapped so it reads left-to-right inside Arabic). */
export function formatDzd(amount: number): string {
  const grouped = String(amount).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return `⁦${grouped} د.ج⁩`;
}

export async function fetchCraftsmanJobs(token: string | null) {
  return (await apiRequest<{ jobs: CraftsmanJob[] }>('/api/craftsman/jobs', { token })).jobs;
}

export async function fetchCraftsmanJob(token: string | null, id: string) {
  return (await apiRequest<{ job: CraftsmanJobDetail }>(`/api/craftsman/jobs/${encodeURIComponent(id)}`, { token })).job;
}

export async function sendOffer(token: string | null, id: string, input: { priceDzd: number; message: string }) {
  return (
    await apiRequest<{ job: CraftsmanJobDetail }>(`/api/craftsman/jobs/${encodeURIComponent(id)}/offer`, {
      token,
      method: 'PUT',
      body: input,
    })
  ).job;
}

/** The craftsman marks the accepted work done, or confirms the client's "done". */
export async function markDoneAsCraftsman(token: string | null, offerId: string) {
  return (
    await apiRequest<{ job: CraftsmanJobDetail }>(`/api/offers/${encodeURIComponent(offerId)}/done`, { token, method: 'POST' })
  ).job;
}

export async function withdrawOffer(token: string | null, id: string) {
  return (
    await apiRequest<{ job: CraftsmanJobDetail }>(`/api/craftsman/jobs/${encodeURIComponent(id)}/offer`, {
      token,
      method: 'DELETE',
    })
  ).job;
}
