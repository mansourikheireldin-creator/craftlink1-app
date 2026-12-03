import { apiRequest } from '@/lib/api';
import type { ImageRef } from '@/lib/uploads';

/** Mirrors apps/api/src/lib/onboarding/state.ts. The server computes it; the app routes from it. */
export type OnboardingStep = 'role' | 'client_profile' | 'safety_notice' | 'craftsman_profile' | 'complete';
export type Role = 'client' | 'craftsman';

export type CraftsmanSummary = {
  /** The public profile id (/craftsmen/[id]). */
  id: string;
  firstName: string;
  lastName: string;
  primaryCraft: { slug: string; nameAr: string };
  otherCraftName: string | null;
  specialtiesCount: number;
  /** Specialty craft slugs (never the primary one). */
  specialties: string[];
  mainCommune: { slug: string; nameAr: string };
  servedCommunesCount: number;
  workingDaysCount: number;
  /** Served commune slugs (always includes the main commune). */
  servedCommunes: string[];
  /** Sorted by weekday (0 = Sunday); times HH:MM. */
  workingHours: WorkingHour[];
  availableNow: boolean;
  /** Phase 9: certificate review status, and the admin's note when rejected. */
  verification?: { status: VerificationStatus; note: string | null };
  bio: string | null;
  photo: ImageRef | null;
  portfolio: ImageRef[];
};

export type VerificationStatus = 'none' | 'pending' | 'verified' | 'rejected';

/** weekday as Date#getDay (0 = Sunday); times HH:MM. */
export type WorkingHour = { weekday: number; start: string; end: string };

/** Service area and hours (PUT /api/craftsman/area-hours), replaced together. */
export type AreaHoursInput = { mainCommune: string; servedCommunes: string[]; workingHours: WorkingHour[] };

/** The editable professional profile (PUT /api/craftsman/profile). */
export type ProfessionalProfileInput = { bio: string | null; photo: ImageRef | null; portfolio: ImageRef[] };

export type OnboardingState = {
  /** The active mode. */
  role: Role | null;
  step: OnboardingStep;
  /** Modes with a finished profile; the account can switch between them. */
  modes: Role[];
  requiresSafetyNotice: boolean;
  completedAt: string | null;
  profile: {
    firstName: string;
    lastName: string;
    birthDate: string;
    publicPhone: string | null;
    showPublicPhone: boolean;
  } | null;
  craftsman: CraftsmanSummary | null;
};

export type ClientProfileInput = {
  firstName: string;
  lastName: string;
  /** YYYY-MM-DD */
  birthDate: string;
  /** National number typed after the +213 prefix, or null. */
  publicPhone: string | null;
  showPublicPhone: boolean;
};

/** Mirrors apps/api/src/lib/onboarding/craftsman-validation.ts (CraftsmanProfileInput). */
export type CraftsmanProfileInput = {
  firstName: string;
  lastName: string;
  birthDate: string;
  birthPlace: string;
  experienceYears: number;
  qualification: 'certificate' | 'experience_only';
  primaryCraft: string;
  specialties: string[];
  otherCraftName: string | null;
  mainCommune: string;
  servedCommunes: string[];
  /** weekday as Date#getDay (0 = Sunday); times HH:MM. */
  workingHours: { weekday: number; start: string; end: string }[];
  availableNow: boolean;
  bio: string | null;
  /** ImageKit references from uploadImages(); never local device URIs. */
  photo?: ImageRef | null;
  portfolio?: ImageRef[];
};

export type CatalogCraft = {
  slug: string;
  nameAr: string;
  nameFr: string;
  nameEn: string;
  /** Admin-chosen icon key (Phase 11); missing from older API versions. */
  icon?: string | null;
};
export type CatalogCommune = { slug: string; wilayaCode: number; nameAr: string; nameFr: string };
export type Catalog = { crafts: CatalogCraft[]; communes: CatalogCommune[] };

type StateResponse = { state: OnboardingState };

export async function fetchOnboardingState(token: string | null) {
  return (await apiRequest<StateResponse>('/api/onboarding', { token })).state;
}

export async function saveRole(token: string | null, role: Role) {
  return (await apiRequest<StateResponse>('/api/onboarding/role', { token, method: 'PUT', body: { role } }))
    .state;
}

export async function saveClientProfile(token: string | null, input: ClientProfileInput) {
  return (
    await apiRequest<StateResponse>('/api/onboarding/client-profile', {
      token,
      method: 'PUT',
      body: input,
    })
  ).state;
}

export async function acknowledgeSafetyNotice(token: string | null) {
  return (
    await apiRequest<StateResponse>('/api/onboarding/safety-acknowledgement', {
      token,
      method: 'POST',
      body: { acknowledged: true },
    })
  ).state;
}

export async function fetchCatalog(token: string | null) {
  return apiRequest<Catalog>('/api/onboarding/catalog', { token });
}

export async function submitCraftsmanProfile(token: string | null, input: CraftsmanProfileInput) {
  return (
    await apiRequest<StateResponse>('/api/onboarding/craftsman-profile', {
      token,
      method: 'POST',
      body: input,
    })
  ).state;
}

export async function saveProfessionalProfile(token: string | null, input: ProfessionalProfileInput) {
  return (await apiRequest<StateResponse>('/api/craftsman/profile', { token, method: 'PUT', body: input })).state;
}

/** Client profile edit after onboarding (PUT /api/client/profile). The birth date isn't editable. */
export type ClientProfileEditInput = Omit<ClientProfileInput, 'birthDate'>;

export async function saveClientProfileEdit(token: string | null, input: ClientProfileEditInput) {
  return (await apiRequest<StateResponse>('/api/client/profile', { token, method: 'PUT', body: input })).state;
}

/** Crafts edit (PUT /api/craftsman/crafts), replaced together. */
export type CraftsInput = Pick<CraftsmanProfileInput, 'primaryCraft' | 'specialties' | 'otherCraftName'>;

export async function saveCrafts(token: string | null, input: CraftsInput) {
  return (await apiRequest<StateResponse>('/api/craftsman/crafts', { token, method: 'PUT', body: input })).state;
}

/** POST /api/craftsman/verification: certificates (private ImageKit files) sent for review. */
export async function submitVerification(token: string | null, certificates: ImageRef[]) {
  return (
    await apiRequest<StateResponse>('/api/craftsman/verification', { token, method: 'POST', body: { certificates } })
  ).state;
}

/** PUT /api/account/mode: switch the active mode (or start "become a craftsman"). */
export async function switchMode(token: string | null, role: Role) {
  return (await apiRequest<StateResponse>('/api/account/mode', { token, method: 'PUT', body: { role } })).state;
}

export async function saveAreaHours(token: string | null, input: AreaHoursInput) {
  return (await apiRequest<StateResponse>('/api/craftsman/area-hours', { token, method: 'PUT', body: input })).state;
}

export async function saveAvailability(token: string | null, availableNow: boolean) {
  return (
    await apiRequest<StateResponse>('/api/craftsman/availability', {
      token,
      method: 'PUT',
      body: { availableNow },
    })
  ).state;
}
