import * as SecureStore from 'expo-secure-store';

import { EMPTY_DRAFT } from '../craftsman-form';
import {
  clearCraftsmanDraft,
  loadCompletedHint,
  loadCraftsmanDraft,
  loadDraft,
  saveCompletedHint,
  saveCraftsmanSection,
  saveDraft,
} from '../local-store';
import { EMPTY_FORM } from '../profile-form';

const USER = 'user_abc';

describe('client draft (survives an app restart)', () => {
  it('reads back what was saved', async () => {
    const form = { ...EMPTY_FORM, firstName: 'Amine', birthDate: '2000-05-10', showPhone: true };
    await saveDraft(USER, form);
    await expect(loadDraft(USER)).resolves.toEqual(form);
  });

  it('keeps drafts per user, so another account never sees them', async () => {
    await saveDraft(USER, { ...EMPTY_FORM, firstName: 'Amine' });
    await expect(loadDraft('user_other')).resolves.toBeNull();
  });

  it('ignores a corrupt or partial draft instead of crashing', async () => {
    await SecureStore.setItemAsync(`onboarding.draft.${USER}`, '{not json');
    await expect(loadDraft(USER)).resolves.toBeNull();

    await SecureStore.setItemAsync(`onboarding.draft.${USER}`, JSON.stringify({ firstName: 42, phone: '555' }));
    await expect(loadDraft(USER)).resolves.toEqual({ ...EMPTY_FORM, phone: '555' });
  });
});

describe('completed-onboarding hint (offline launch)', () => {
  it('remembers which role finished onboarding', async () => {
    await saveCompletedHint(USER, 'craftsman');
    await expect(loadCompletedHint(USER)).resolves.toBe('craftsman');
  });

  it('reads the legacy "1" value as a client', async () => {
    await SecureStore.setItemAsync(`onboarding.complete.${USER}`, '1');
    await expect(loadCompletedHint(USER)).resolves.toBe('client');
  });

  it('clears the hint when onboarding is no longer complete', async () => {
    await saveCompletedHint(USER, 'client');
    await saveCompletedHint(USER, null);
    await expect(loadCompletedHint(USER)).resolves.toBeNull();
  });

  it('treats a keychain failure as "no hint" rather than crashing', async () => {
    jest.mocked(SecureStore.getItemAsync).mockRejectedValueOnce(new Error('keychain locked'));
    await expect(loadCompletedHint(USER)).resolves.toBeNull();
  });
});

describe('craftsman draft', () => {
  it('merges saved sections over the defaults', async () => {
    await saveCraftsmanSection(USER, 'crafts', { primary: 'plumber', specialties: [], otherName: '' });
    const draft = await loadCraftsmanDraft(USER);
    expect(draft.crafts.primary).toBe('plumber');
    expect(draft.hours).toEqual(EMPTY_DRAFT.hours);
  });

  it('clears the draft after submission but keeps the picked photos', async () => {
    await saveCraftsmanSection(USER, 'crafts', { primary: 'plumber', specialties: [], otherName: '' });
    await saveCraftsmanSection(USER, 'profile', { bio: 'x', photoUri: 'file:///me.jpg', portfolio: [] });

    await clearCraftsmanDraft(USER);

    const draft = await loadCraftsmanDraft(USER);
    expect(draft.crafts).toEqual(EMPTY_DRAFT.crafts);
    expect(draft.profile.photoUri).toBe('file:///me.jpg');
  });
});
