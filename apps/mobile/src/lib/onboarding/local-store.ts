import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import { EMPTY_DRAFT, type CraftsmanDraft, type DraftSection } from './craftsman-form';
import type { Role } from './onboarding-api';
import type { ProfileForm } from './profile-form';

/**
 * Small per-user values kept on the device, in the encrypted keychain/keystore:
 * - the unsaved personal-information draft (client) and the multi-step craftsman draft, so
 *   typing survives a restart;
 * - a hint that the server already confirmed onboarding as complete, so a returning user can
 *   open the app offline. The hint only picks the first screen; the server stays the authority.
 *
 * SecureStore isn't available on web, where these become no-ops (personal data is not put in
 * browser storage).
 */
const enabled = Platform.OS !== 'web';
// SecureStore keys allow only [A-Za-z0-9._-]; Clerk ids (user_…) fit.
const draftKey = (userId: string) => `onboarding.draft.${userId}`;
const completeKey = (userId: string) => `onboarding.complete.${userId}`;

async function read(key: string): Promise<string | null> {
  if (!enabled) return null;
  try {
    return await SecureStore.getItemAsync(key);
  } catch {
    return null;
  }
}

async function write(key: string, value: string | null): Promise<void> {
  if (!enabled) return;
  try {
    if (value === null) await SecureStore.deleteItemAsync(key);
    else await SecureStore.setItemAsync(key, value);
  } catch {
    // Losing a draft or a hint is harmless: the server state still drives the flow.
  }
}

export async function loadDraft(userId: string): Promise<ProfileForm | null> {
  const raw = await read(draftKey(userId));
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<ProfileForm>;
    return {
      firstName: typeof value.firstName === 'string' ? value.firstName : '',
      lastName: typeof value.lastName === 'string' ? value.lastName : '',
      birthDate: typeof value.birthDate === 'string' ? value.birthDate : null,
      phone: typeof value.phone === 'string' ? value.phone : '',
      showPhone: value.showPhone === true,
    };
  } catch {
    return null;
  }
}

export const saveDraft = (userId: string, form: ProfileForm) =>
  write(draftKey(userId), JSON.stringify(form));
export const clearDraft = (userId: string) => write(draftKey(userId), null);

/**
 * The role whose onboarding the server confirmed complete, or null. Older builds stored '1'
 * (client only at the time), which still reads as a client.
 */
export async function loadCompletedHint(userId: string): Promise<Role | null> {
  const value = await read(completeKey(userId));
  if (value === 'craftsman') return 'craftsman';
  if (value === 'client' || value === '1') return 'client';
  return null;
}
export const saveCompletedHint = (userId: string, role: Role | null) => write(completeKey(userId), role);

// ---------- Craftsman draft ----------
// One key per section: SecureStore values should stay under ~2 KB, and the whole draft (communes,
// hours, bio, image URIs) can exceed that.

const craftsmanKey = (userId: string, section: DraftSection) => `onboarding.craftsman.${section}.${userId}`;
const SECTIONS = Object.keys(EMPTY_DRAFT) as DraftSection[];

/** The saved craftsman draft merged over the defaults (missing or corrupt sections → defaults). */
export async function loadCraftsmanDraft(userId: string): Promise<CraftsmanDraft> {
  const draft: CraftsmanDraft = structuredClone(EMPTY_DRAFT);
  await Promise.all(
    SECTIONS.map(async (section) => {
      const raw = await read(craftsmanKey(userId, section));
      if (!raw) return;
      try {
        const value = JSON.parse(raw) as object;
        if (value && typeof value === 'object') {
          (draft as Record<DraftSection, object>)[section] = { ...EMPTY_DRAFT[section], ...value };
        }
      } catch {
        // Corrupt section: keep the defaults.
      }
    }),
  );
  return draft;
}

export const saveCraftsmanSection = <S extends DraftSection>(userId: string, section: S, value: CraftsmanDraft[S]) =>
  write(craftsmanKey(userId, section), JSON.stringify(value));

/**
 * Clears the draft after the server saved the profile. The picked images are kept (`keepMedia`):
 * they were not uploaded, and a future upload step can still offer them.
 */
export async function clearCraftsmanDraft(userId: string, { keepMedia = true } = {}): Promise<void> {
  await Promise.all(
    SECTIONS.filter((s) => !(keepMedia && s === 'profile')).map((s) => write(craftsmanKey(userId, s), null)),
  );
}
