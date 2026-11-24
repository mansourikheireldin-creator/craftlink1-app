import { useAuth } from '@clerk/expo';
import * as Sentry from '@sentry/react-native';
import { createContext, use, useEffect, useRef, useState, type ReactNode } from 'react';

import { NetworkError } from '@/lib/api';
import { EMPTY_DRAFT, type CraftsmanDraft, type DraftSection } from '@/lib/onboarding/craftsman-form';
import { loadCraftsmanDraft, saveCraftsmanSection } from '@/lib/onboarding/local-store';
import { fetchCatalog, type Catalog } from '@/lib/onboarding/onboarding-api';

const SAVE_DELAY_MS = 400;

type CraftsmanDraftValue = {
  draft: CraftsmanDraft;
  /** False until the saved draft has been read (screens wait so they don't overwrite it). */
  hydrated: boolean;
  update: <S extends DraftSection>(section: S, patch: Partial<CraftsmanDraft[S]>) => void;
  catalog: Catalog | null;
  catalogStatus: 'loading' | 'ready' | 'error';
  reloadCatalog: () => void;
  craftSlugs: ReadonlySet<string>;
  communeSlugs: ReadonlySet<string>;
  /** Field messages from a rejected submission (server field name → Arabic message). */
  serverErrors: Record<string, string>;
  setServerErrors: (errors: Record<string, string>) => void;
};

const CraftsmanDraftContext = createContext<CraftsmanDraftValue | null>(null);

/**
 * The craftsman flow's shared state: the multi-step draft (kept encrypted on the device and saved
 * shortly after every change, so a restart resumes where the user stopped) and the craft/commune
 * catalog from the server. Nothing is written to the server until the last step submits.
 */
export function CraftsmanDraftProvider({ children }: { children: ReactNode }) {
  const { userId, getToken } = useAuth();
  const [draft, setDraft] = useState<CraftsmanDraft>(EMPTY_DRAFT);
  const [hydratedFor, setHydratedFor] = useState<string | null>(null);
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [catalogStatus, setCatalogStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [catalogAttempt, setCatalogAttempt] = useState(0);
  const [serverErrors, setServerErrors] = useState<Record<string, string>>({});
  const timers = useRef<Partial<Record<DraftSection, ReturnType<typeof setTimeout>>>>({});

  const hydrated = !!userId && hydratedFor === userId;

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    void loadCraftsmanDraft(userId).then((saved) => {
      if (cancelled) return;
      setDraft(saved);
      setHydratedFor(userId);
    });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const next = await fetchCatalog(await getToken());
        if (cancelled) return;
        setCatalog(next);
        setCatalogStatus('ready');
      } catch (error) {
        if (cancelled) return;
        if (!(error instanceof NetworkError)) {
          Sentry.captureException(error, { tags: { area: 'onboarding', action: 'catalog' } });
        }
        setCatalogStatus('error');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [getToken, catalogAttempt]);

  // Pending saves are deliberately not cancelled on unmount: leaving the flow right after a change
  // must still persist it.

  const update: CraftsmanDraftValue['update'] = (section, patch) => {
    setDraft((current) => {
      const next = { ...current, [section]: { ...current[section], ...patch } };
      if (userId && hydrated) {
        const pending = timers.current[section];
        if (pending) clearTimeout(pending);
        timers.current[section] = setTimeout(() => void saveCraftsmanSection(userId, section, next[section]), SAVE_DELAY_MS);
      }
      return next;
    });
  };

  const value: CraftsmanDraftValue = {
    draft,
    hydrated,
    update,
    catalog,
    catalogStatus,
    reloadCatalog: () => {
      setCatalogStatus('loading');
      setCatalogAttempt((n) => n + 1);
    },
    craftSlugs: new Set(catalog?.crafts.map((c) => c.slug) ?? []),
    communeSlugs: new Set(catalog?.communes.map((c) => c.slug) ?? []),
    serverErrors,
    setServerErrors,
  };

  return <CraftsmanDraftContext value={value}>{children}</CraftsmanDraftContext>;
}

export function useCraftsmanDraft(): CraftsmanDraftValue {
  const value = use(CraftsmanDraftContext);
  if (!value) throw new Error('useCraftsmanDraft must be used inside <CraftsmanDraftProvider>');
  return value;
}
