import * as Sentry from '@sentry/react-native';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import * as SecureStore from 'expo-secure-store';

import { OnboardingProvider, useOnboarding } from '../onboarding-provider';
import type { OnboardingState } from '@/lib/onboarding/onboarding-api';
import { mockAuth, signedIn, signedOut } from '@/test-utils/clerk';
import { jsonResponse, mockFetch, sentBody } from '@/test-utils/fetch';

const USER = 'user_test123';

const state = (changes: Partial<OnboardingState>): OnboardingState => ({
  role: null,
  step: 'role',
  modes: [],
  requiresSafetyNotice: false,
  completedAt: null,
  profile: null,
  craftsman: null,
  ...changes,
});
const reply = (s: OnboardingState) => jsonResponse(200, { state: s });

/** Mounts the provider, like a cold start of the app. */
const launchApp = () => renderHook(() => useOnboarding(), { wrapper: OnboardingProvider });

beforeEach(() => {
  mockAuth.current = signedIn(USER);
});

describe('first launch after sign-up', () => {
  it('sends a new user to onboarding', async () => {
    const fetchMock = mockFetch().mockResolvedValue(reply(state({ step: 'role' })));

    const { result } = await launchApp();

    await waitFor(() => expect(result.current.gate).toBe('onboarding'));
    expect(result.current.appRole).toBeNull();
    expect(fetchMock.mock.calls[0][0]).toBe('https://api.test/api/onboarding');
    expect(fetchMock.mock.calls[0][1].headers.Authorization).toBe('Bearer test-session-token');
  });

  it('does not call the API while signed out', async () => {
    mockAuth.current = signedOut();
    const fetchMock = mockFetch();

    const { result } = await launchApp();

    expect(result.current.gate).toBe('loading');
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('switching modes (Phase 5)', () => {
  const client = state({ role: 'client', step: 'complete', modes: ['client'] });

  it('"become a craftsman" opens the craftsman sign-up; cancelling goes straight back home', async () => {
    const fetchMock = mockFetch()
      .mockResolvedValueOnce(reply(client))
      .mockResolvedValueOnce(reply(state({ role: 'craftsman', step: 'craftsman_profile', modes: ['client'] })))
      .mockResolvedValueOnce(reply(client));
    const { result } = await launchApp();
    await waitFor(() => expect(result.current.appRole).toBe('client'));

    await act(() => result.current.switchMode('craftsman'));
    expect(fetchMock.mock.calls[1][0]).toBe('https://api.test/api/account/mode');
    expect(sentBody(fetchMock, 1)).toEqual({ role: 'craftsman' });
    expect(result.current.gate).toBe('onboarding');

    // Back to an existing mode: no welcome screen in between.
    await act(() => result.current.switchMode('client'));
    expect(result.current.gate).toBe('app');
    expect(result.current.appRole).toBe('client');
  });
});

describe('choosing a role', () => {
  it('client: saves the role and moves to the client profile step', async () => {
    const fetchMock = mockFetch()
      .mockResolvedValueOnce(reply(state({ step: 'role' })))
      .mockResolvedValueOnce(reply(state({ role: 'client', step: 'client_profile' })));
    const { result } = await launchApp();
    await waitFor(() => expect(result.current.state?.step).toBe('role'));

    await act(() => result.current.chooseRole('client'));

    expect(sentBody(fetchMock, 1)).toEqual({ role: 'client' });
    expect(result.current.state).toMatchObject({ role: 'client', step: 'client_profile' });
    expect(result.current.gate).toBe('onboarding');
  });

  it('craftsman: saves the role and moves to the craftsman profile step', async () => {
    const fetchMock = mockFetch()
      .mockResolvedValueOnce(reply(state({ step: 'role' })))
      .mockResolvedValueOnce(reply(state({ role: 'craftsman', step: 'craftsman_profile' })));
    const { result } = await launchApp();
    await waitFor(() => expect(result.current.state?.step).toBe('role'));

    await act(() => result.current.chooseRole('craftsman'));

    expect(sentBody(fetchMock, 1)).toEqual({ role: 'craftsman' });
    expect(result.current.state).toMatchObject({ role: 'craftsman', step: 'craftsman_profile' });
  });

  it('rejects so the screen can show an error, and keeps the current step', async () => {
    mockFetch()
      .mockResolvedValueOnce(reply(state({ step: 'role' })))
      .mockResolvedValueOnce(jsonResponse(500, { error: { code: 'server_error' } }));
    const { result } = await launchApp();
    await waitFor(() => expect(result.current.state?.step).toBe('role'));

    await expect(act(() => result.current.chooseRole('client'))).rejects.toMatchObject({ status: 500 });
    expect(result.current.state?.step).toBe('role');
  });
});

describe('routing by role once onboarding is complete', () => {
  it('opens the client home for a completed client', async () => {
    mockFetch().mockResolvedValue(reply(state({ role: 'client', step: 'complete' })));
    const { result } = await launchApp();
    await waitFor(() => expect(result.current.gate).toBe('app'));
    expect(result.current.appRole).toBe('client');
  });

  it('opens the craftsman dashboard for a completed craftsman', async () => {
    mockFetch().mockResolvedValue(reply(state({ role: 'craftsman', step: 'complete' })));
    const { result } = await launchApp();
    await waitFor(() => expect(result.current.gate).toBe('app'));
    expect(result.current.appRole).toBe('craftsman');
  });

  it('shows the welcome screen right after finishing, then opens the home and clears drafts', async () => {
    mockFetch()
      .mockResolvedValueOnce(reply(state({ role: 'client', step: 'safety_notice' })))
      .mockResolvedValueOnce(reply(state({ role: 'client', step: 'complete' })));
    await SecureStore.setItemAsync(`onboarding.draft.${USER}`, '{"firstName":"Amine"}');
    const { result } = await launchApp();
    await waitFor(() => expect(result.current.state?.step).toBe('safety_notice'));

    await act(() => result.current.acknowledgeSafety());

    expect(result.current.gate).toBe('onboarding'); // the success screen is still showing
    await act(() => result.current.finishWelcome());
    expect(result.current.gate).toBe('app');
    expect(result.current.appRole).toBe('client');
    await waitFor(() => expect(SecureStore.deleteItemAsync).toHaveBeenCalledWith(`onboarding.draft.${USER}`));
  });
});

describe('restoring the user after an app restart', () => {
  it('opens the right home offline, from the hint saved on the last launch', async () => {
    mockFetch().mockResolvedValueOnce(reply(state({ role: 'craftsman', step: 'complete' })));
    const first = await launchApp();
    await waitFor(() => expect(first.result.current.appRole).toBe('craftsman'));
    await waitFor(async () =>
      expect(await SecureStore.getItemAsync(`onboarding.complete.${USER}`)).toBe('craftsman'),
    );
    await first.unmount();

    // Restart with no connection.
    mockFetch().mockRejectedValue(new TypeError('Network request failed'));
    const { result } = await launchApp();

    await waitFor(() => expect(result.current.gate).toBe('app'));
    expect(result.current.appRole).toBe('craftsman');
    expect(Sentry.captureException).not.toHaveBeenCalled(); // being offline is not a bug
  });

  it('resumes an unfinished onboarding at the step the server reports', async () => {
    mockFetch().mockResolvedValue(reply(state({ role: 'craftsman', step: 'craftsman_profile' })));
    const { result } = await launchApp();
    await waitFor(() => expect(result.current.state?.step).toBe('craftsman_profile'));
    expect(result.current.gate).toBe('onboarding');
  });

  it('shows a retry screen when offline with no saved hint, and recovers on retry', async () => {
    const fetchMock = mockFetch().mockRejectedValueOnce(new TypeError('Network request failed'));
    const { result } = await launchApp();
    await waitFor(() => expect(result.current.gate).toBe('error'));

    fetchMock.mockResolvedValueOnce(reply(state({ step: 'role' })));
    await act(() => result.current.retry());

    await waitFor(() => expect(result.current.gate).toBe('onboarding'));
  });

  it('reports unexpected load failures to Sentry', async () => {
    mockFetch().mockResolvedValue(jsonResponse(500, { error: { code: 'server_error' } }));
    const { result } = await launchApp();
    await waitFor(() => expect(result.current.gate).toBe('error'));
    expect(Sentry.captureException).toHaveBeenCalledWith(expect.anything(), {
      tags: { area: 'onboarding', action: 'load' },
    });
  });
});
