import { useAuth } from '@clerk/expo';
import * as Sentry from '@sentry/react-native';
import { createContext, use, useEffect, useState, type ReactNode } from 'react';

import { NetworkError } from '@/lib/api';
import type { ImageRef } from '@/lib/uploads';
import {
  acknowledgeSafetyNotice,
  fetchOnboardingState,
  saveAreaHours,
  saveAvailability,
  saveClientProfile,
  saveClientProfileEdit,
  saveCrafts,
  saveProfessionalProfile,
  saveRole,
  submitCraftsmanProfile,
  submitVerification,
  switchMode,
  type AreaHoursInput,
  type ClientProfileEditInput,
  type ClientProfileInput,
  type CraftsInput,
  type CraftsmanProfileInput,
  type OnboardingState,
  type ProfessionalProfileInput,
  type Role,
} from '@/lib/onboarding/onboarding-api';
import {
  clearCraftsmanDraft,
  clearDraft,
  loadCompletedHint,
  saveCompletedHint,
} from '@/lib/onboarding/local-store';

/**
 * Where a signed-in user belongs:
 * - `loading`: first server answer pending, no offline hint yet;
 * - `error`: the server couldn't be reached and there is no offline hint;
 * - `onboarding`: onboarding not finished (or the success screen is still showing);
 * - `app`: onboarding finished — `appRole` says which home (client tabs or craftsman dashboard).
 */
export type OnboardingGate = 'loading' | 'error' | 'onboarding' | 'app';

type OnboardingContextValue = {
  /** Last state returned by the server. The only source of truth for the flow. */
  state: OnboardingState | null;
  gate: OnboardingGate;
  /** Whose home to open when `gate` is `app`. */
  appRole: Role | null;
  retry: () => void;
  chooseRole: (role: Role) => Promise<OnboardingState>;
  submitProfile: (input: ClientProfileInput) => Promise<OnboardingState>;
  acknowledgeSafety: () => Promise<OnboardingState>;
  submitCraftsman: (input: CraftsmanProfileInput) => Promise<OnboardingState>;
  setAvailability: (availableNow: boolean) => Promise<OnboardingState>;
  /** Saves the craftsman's bio, photo and portfolio (Phase 5). */
  saveProfessional: (input: ProfessionalProfileInput) => Promise<OnboardingState>;
  /** Saves the craftsman's main commune, served communes and working hours (Phase 5). */
  saveAreaHours: (input: AreaHoursInput) => Promise<OnboardingState>;
  /** Saves the client's names and public phone after onboarding (Phase 5). */
  saveClientEdits: (input: ClientProfileEditInput) => Promise<OnboardingState>;
  /**
   * Switches the active mode. To a mode without a profile yet, it starts that sign-up
   * ("become a craftsman"); the root layout's guards follow the new state.
   */
  switchMode: (role: Role) => Promise<OnboardingState>;
  /** Saves the craftsman's primary craft and specialties (Phase 5). */
  saveCrafts: (input: CraftsInput) => Promise<OnboardingState>;
  /** Sends certificates (already uploaded as private files) for verification (Phase 9). */
  sendVerification: (certificates: ImageRef[]) => Promise<OnboardingState>;
  /** Leaves the success screen; the root layout's guards then open the role's home. */
  finishWelcome: () => void;
};

const OnboardingContext = createContext<OnboardingContextValue | null>(null);

/** Everything known about one Clerk user's onboarding. Tagged with the user id, so signing out
 * or switching accounts can never show another user's state. */
type Session = {
  uid: string;
  state: OnboardingState | null;
  status: 'loading' | 'ready' | 'error';
  /** Device hint: the role whose onboarding the server previously confirmed (offline launch). */
  completedHint: Role | null;
  showWelcome: boolean;
};

const completedRole = (s: OnboardingState): Role | null => (s.step === 'complete' ? s.role : null);

export function OnboardingProvider({ children }: { children: ReactNode }) {
  const { isLoaded, isSignedIn, userId, getToken } = useAuth();
  const [stored, setStored] = useState<Session | null>(null);
  const [attempt, setAttempt] = useState(0);

  const session = isSignedIn && userId && stored?.uid === userId ? stored : null;

  const patch = (uid: string, changes: Partial<Omit<Session, 'uid'>>) =>
    setStored((current) => ({
      ...(current?.uid === uid
        ? current
        : { uid, state: null, status: 'loading' as const, completedHint: null, showWelcome: false }),
      ...changes,
    }));

  // Load the server state for the signed-in user (again on `retry`). A user with no session yet
  // already reads as `loading`, so all state updates happen in the async callbacks.
  useEffect(() => {
    if (!isLoaded || !isSignedIn || !userId) return;
    const uid = userId;
    let cancelled = false;

    void (async () => {
      const completedHint = await loadCompletedHint(uid);
      if (cancelled) return;
      patch(uid, { completedHint, status: 'loading' });
      try {
        const next = await fetchOnboardingState(await getToken());
        if (cancelled) return;
        setStored((current) => {
          const prev = current?.uid === uid ? current : null;
          // A refresh that finds onboarding newly complete (e.g. a submit that timed out after the
          // server saved it) still shows the success screen; a cold launch goes straight home.
          const becameComplete = !!prev?.state && prev.state.step !== 'complete' && next.step === 'complete';
          return {
            uid,
            completedHint: prev?.completedHint ?? completedHint,
            showWelcome: becameComplete || (prev?.showWelcome ?? false),
            state: next,
            status: 'ready',
          };
        });
        void saveCompletedHint(uid, completedRole(next));
      } catch (error) {
        if (cancelled) return;
        if (!(error instanceof NetworkError)) {
          Sentry.captureException(error, { tags: { area: 'onboarding', action: 'load' } });
        }
        patch(uid, { status: 'error' });
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [isLoaded, isSignedIn, userId, getToken, attempt]);

  const apply = (next: OnboardingState) => {
    if (!userId) return next;
    patch(userId, {
      state: next,
      status: 'ready',
      // Raised in the same update as the completed state, so the guards never see "complete"
      // without it and skip the success screen.
      // Only for a newly finished mode: switching back to an existing mode skips it.
      ...(next.step === 'complete' && next.role && !(session?.state?.modes ?? []).includes(next.role)
        ? { showWelcome: true }
        : {}),
    });
    void saveCompletedHint(userId, completedRole(next));
    if (next.step === 'complete') {
      void clearDraft(userId);
      void clearCraftsmanDraft(userId);
    }
    return next;
  };

  let gate: OnboardingGate;
  let appRole: Role | null = null;
  // Once the server has answered, route from that answer; a background refresh (retry after a
  // conflict) or a failed refresh keeps the last known state instead of blanking the screen.
  if (session?.state) {
    const done = session.state.step === 'complete' && !session.showWelcome;
    gate = done ? 'app' : 'onboarding';
    appRole = done ? session.state.role : null;
  } else if (session?.completedHint) {
    gate = 'app';
    appRole = session.completedHint;
  } else {
    gate = session?.status === 'error' ? 'error' : 'loading';
  }

  const value: OnboardingContextValue = {
    state: session?.state ?? null,
    gate,
    appRole,
    retry: () => setAttempt((n) => n + 1),
    chooseRole: async (role) => apply(await saveRole(await getToken(), role)),
    submitProfile: async (input) => apply(await saveClientProfile(await getToken(), input)),
    acknowledgeSafety: async () => apply(await acknowledgeSafetyNotice(await getToken())),
    submitCraftsman: async (input) => apply(await submitCraftsmanProfile(await getToken(), input)),
    setAvailability: async (availableNow) => apply(await saveAvailability(await getToken(), availableNow)),
    saveProfessional: async (input) => apply(await saveProfessionalProfile(await getToken(), input)),
    saveAreaHours: async (input) => apply(await saveAreaHours(await getToken(), input)),
    saveClientEdits: async (input) => apply(await saveClientProfileEdit(await getToken(), input)),
    switchMode: async (role) => apply(await switchMode(await getToken(), role)),
    saveCrafts: async (input) => apply(await saveCrafts(await getToken(), input)),
    sendVerification: async (certificates) => apply(await submitVerification(await getToken(), certificates)),
    finishWelcome: () => {
      if (userId) patch(userId, { showWelcome: false });
    },
  };

  return <OnboardingContext value={value}>{children}</OnboardingContext>;
}

export function useOnboarding(): OnboardingContextValue {
  const value = use(OnboardingContext);
  if (!value) throw new Error('useOnboarding must be used inside <OnboardingProvider>');
  return value;
}
