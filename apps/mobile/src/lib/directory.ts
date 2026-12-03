import { useAuth } from '@clerk/expo';
import * as Sentry from '@sentry/react-native';
import { useEffect, useState } from 'react';

import { apiRequest, ApiRequestError, NetworkError } from '@/lib/api';

/** Mirrors apps/api/src/lib/directory/queries.ts. */
export type CraftName = { slug: string; nameAr: string; nameFr: string; nameEn: string };
export type CommuneName = { slug: string; nameAr: string; nameFr: string };

export type CraftsmanCard = {
  id: string;
  firstName: string;
  lastName: string;
  photoPath: string | null;
  availableNow: boolean;
  experienceYears: number;
  primaryCraft: CraftName;
  otherCraftName: string | null;
  mainCommune: CommuneName;
  /** Average of the client reviews (one decimal), null when there are none (Phase 8). */
  rating: { average: number | null; count: number };
  /** Phase 9: certificates checked by an admin. Optional so an older API can't break the app. */
  verified?: boolean;
};

export type CraftsmanDetails = Omit<CraftsmanCard, 'primaryCraft' | 'otherCraftName'> & {
  qualification: 'certificate' | 'experience_only';
  bio: string | null;
  crafts: (CraftName & { isPrimary: boolean; customName: string | null })[];
  servedCommunes: CommuneName[];
  workingHours: { weekday: number; start: string; end: string }[];
  portfolio: { fileId: string; filePath: string }[];
  /** The latest reviews, newest first; the reviewer by first name only. */
  reviews: { rating: number; comment: string | null; reviewerFirstName: string | null; createdAt: string }[];
};

export type DirectoryFilters = {
  craft?: string | null;
  commune?: string | null;
  availableNow?: boolean;
  q?: string | null;
};

type ListResponse = { items: CraftsmanCard[]; nextOffset: number | null };

/** Query string for GET /api/craftsmen; empty filters are left out. */
export function directoryQuery(f: DirectoryFilters, offset = 0, limit = 20): string {
  const params = new URLSearchParams();
  if (f.craft) params.set('craft', f.craft);
  if (f.commune) params.set('commune', f.commune);
  if (f.availableNow) params.set('available', '1');
  const q = f.q?.trim();
  if (q) params.set('q', q);
  if (offset) params.set('offset', String(offset));
  params.set('limit', String(limit));
  return params.toString();
}

export function fetchCraftsmen(token: string | null, f: DirectoryFilters, offset = 0, limit = 20) {
  return apiRequest<ListResponse>(`/api/craftsmen?${directoryQuery(f, offset, limit)}`, { token });
}

export async function fetchCraftsman(token: string | null, id: string) {
  return (await apiRequest<{ craftsman: CraftsmanDetails }>(`/api/craftsmen/${encodeURIComponent(id)}`, { token }))
    .craftsman;
}

/** The craft name to show: the typed name for "Other", otherwise the Arabic catalog name. */
export function craftLabel(craft: CraftName, customName: string | null): string {
  return craft.slug === 'other' && customName ? customName : craft.nameAr;
}

type LoadState<T> = { data: T | null; error: unknown; loading: boolean };

/**
 * Loads data with the current Clerk token whenever `key` changes; `reload()` retries.
 * A stale response (from an older key) never overwrites a newer one.
 */
export function useLoad<T>(key: string | null, load: (token: string | null) => Promise<T>) {
  const { getToken } = useAuth();
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<LoadState<T>>({ data: null, error: null, loading: key !== null });

  useEffect(() => {
    if (key === null) return;
    let current = true;
    setState((s) => ({ ...s, loading: true, error: null }));
    (async () => {
      try {
        const data = await load(await getToken());
        if (current) setState({ data, error: null, loading: false });
      } catch (error) {
        if (!current) return;
        // No connection or an expired session isn't a bug: the screen shows a retry, Sentry stays quiet.
        const expected = error instanceof NetworkError || (error instanceof ApiRequestError && error.status === 401);
        if (!expected) Sentry.captureException(error, { tags: { area: 'directory' } });
        setState((s) => ({ ...s, error, loading: false }));
      }
    })();
    return () => {
      current = false;
    };
    // `load` is recreated each render; `key` captures everything it depends on.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, attempt, getToken]);

  return { ...state, reload: () => setAttempt((n) => n + 1) };
}
