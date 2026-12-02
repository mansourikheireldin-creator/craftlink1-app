// Pure part of the onboarding state (no database import), so it can be unit-tested.
import type { ClientProfile, User, UserRole } from "@/db/schema";
import { ADULT_AGE, ageOn, parseIsoDate, todayIn } from "./age";

export type OnboardingStep = "role" | "client_profile" | "safety_notice" | "craftsman_profile" | "complete";

/** What the craftsman dashboard shows. Present only once craftsman onboarding is complete. */
export type CraftsmanSummary = {
  /** craftsman_profiles.id — the public profile is /api/craftsmen/:id. */
  id: string;
  firstName: string;
  lastName: string;
  primaryCraft: { slug: string; nameAr: string };
  /** The typed craft name when "other" was chosen (as primary or specialty). */
  otherCraftName: string | null;
  specialtiesCount: number;
  /** Specialty craft slugs (never the primary one), for the crafts editor. */
  specialties: string[];
  mainCommune: { slug: string; nameAr: string };
  servedCommunesCount: number;
  workingDaysCount: number;
  /** Served commune slugs (always includes the main commune), for the area/hours editor. */
  servedCommunes: string[];
  /** One entry per working day, sorted by weekday (0 = Sunday); times are HH:MM. */
  workingHours: { weekday: number; start: string; end: string }[];
  availableNow: boolean;
  /** Phase 9: certificate review status, and the admin's note when rejected. */
  verification: { status: "none" | "pending" | "verified" | "rejected"; note: string | null };
  /** Editable professional profile (Phase 5). */
  bio: string | null;
  photo: { fileId: string; filePath: string } | null;
  portfolio: { fileId: string; filePath: string }[];
};

export type LoadedCraftsman = CraftsmanSummary & { completedAt: Date };

/** The single, server-computed view of a user's onboarding. The app routes from this. */
export type OnboardingState = {
  /** The active mode. */
  role: User["role"];
  step: OnboardingStep;
  /** Modes with a completed profile: the account can switch between these. */
  modes: UserRole[];
  /** True when the saved birth date makes the user 15–17. */
  requiresSafetyNotice: boolean;
  completedAt: string | null;
  /** Client profile (client flow). */
  profile: {
    firstName: string;
    lastName: string;
    birthDate: string;
    /** National number without +213, as the app's field shows it. */
    publicPhone: string | null;
    showPublicPhone: boolean;
  } | null;
  /** Craftsman profile summary (craftsman flow), once complete. */
  craftsman: CraftsmanSummary | null;
};

export function isMinor(birthDate: string, now: Date = new Date()): boolean {
  const birth = parseIsoDate(birthDate);
  return birth !== null && ageOn(birth, todayIn(undefined, now)) < ADULT_AGE;
}

export function toOnboardingState(
  user: User,
  profile: ClientProfile | undefined | null,
  craftsman: LoadedCraftsman | null = null,
): OnboardingState {
  const requiresSafetyNotice = profile ? isMinor(profile.birthDate) : false;
  const clientDone = !!profile?.onboardingCompletedAt;

  // `role` is the active mode; an account can hold both profiles and switch (Phase 5).
  let step: OnboardingStep;
  if (user.role === "craftsman") step = craftsman ? "complete" : "craftsman_profile";
  else if (user.role === "client") {
    if (clientDone) step = "complete";
    else step = profile && requiresSafetyNotice ? "safety_notice" : "client_profile";
  } else step = craftsman || clientDone ? "complete" : "role";

  const completedAt = (user.role === "craftsman" ? craftsman?.completedAt : profile?.onboardingCompletedAt) ?? null;
  const modes: UserRole[] = [...(clientDone ? ["client" as const] : []), ...(craftsman ? ["craftsman" as const] : [])];
  let summary: CraftsmanSummary | null = null;
  if (craftsman) {
    const { completedAt: _completedAt, ...rest } = craftsman;
    summary = rest;
  }

  return {
    role: user.role,
    step,
    modes,
    requiresSafetyNotice,
    completedAt: completedAt?.toISOString() ?? null,
    profile: profile
      ? {
          firstName: profile.firstName,
          lastName: profile.lastName,
          birthDate: profile.birthDate,
          publicPhone: profile.publicPhone?.replace(/^\+213/, "") ?? null,
          showPublicPhone: profile.showPublicPhone,
        }
      : null,
    craftsman: summary,
  };
}
