import {
  acknowledgeSafetyNotice,
  saveClientProfile,
  saveRole,
  submitCraftsmanProfile,
  type CraftsmanProfileInput,
  type OnboardingState,
} from '../onboarding-api';
import { jsonResponse, mockFetch, sentBody } from '@/test-utils/fetch';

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

describe('choosing a role', () => {
  it('saves the client role and returns the next step from the server', async () => {
    const fetchMock = mockFetch().mockResolvedValue(
      jsonResponse(200, { state: state({ role: 'client', step: 'client_profile' }) }),
    );

    const next = await saveRole('tok', 'client');

    expect(fetchMock.mock.calls[0][0]).toBe('https://api.test/api/onboarding/role');
    expect(fetchMock.mock.calls[0][1].method).toBe('PUT');
    expect(sentBody(fetchMock)).toEqual({ role: 'client' });
    expect(next.step).toBe('client_profile');
  });

  it('saves the craftsman role and returns the next step from the server', async () => {
    const fetchMock = mockFetch().mockResolvedValue(
      jsonResponse(200, { state: state({ role: 'craftsman', step: 'craftsman_profile' }) }),
    );

    const next = await saveRole('tok', 'craftsman');

    expect(sentBody(fetchMock)).toEqual({ role: 'craftsman' });
    expect(next).toMatchObject({ role: 'craftsman', step: 'craftsman_profile' });
  });
});

describe('saving onboarding data', () => {
  it('sends the client profile to the API', async () => {
    const fetchMock = mockFetch().mockResolvedValue(jsonResponse(200, { state: state({ step: 'safety_notice' }) }));
    const input = {
      firstName: 'Amine',
      lastName: 'Benali',
      birthDate: '2000-05-10',
      publicPhone: '555123456',
      showPublicPhone: true,
    };

    await expect(saveClientProfile('tok', input)).resolves.toMatchObject({ step: 'safety_notice' });
    expect(fetchMock.mock.calls[0][0]).toBe('https://api.test/api/onboarding/client-profile');
    expect(sentBody(fetchMock)).toEqual(input);
  });

  it('acknowledges the safety notice', async () => {
    const fetchMock = mockFetch().mockResolvedValue(jsonResponse(200, { state: state({ step: 'complete' }) }));
    await acknowledgeSafetyNotice('tok');
    expect(fetchMock.mock.calls[0][1].method).toBe('POST');
    expect(sentBody(fetchMock)).toEqual({ acknowledged: true });
  });

  it('submits the craftsman profile', async () => {
    const fetchMock = mockFetch().mockResolvedValue(
      jsonResponse(200, { state: state({ role: 'craftsman', step: 'complete' }) }),
    );
    const input = { firstName: 'Karim', primaryCraft: 'plumber' } as CraftsmanProfileInput;

    await expect(submitCraftsmanProfile('tok', input)).resolves.toMatchObject({ step: 'complete' });
    expect(fetchMock.mock.calls[0][0]).toBe('https://api.test/api/onboarding/craftsman-profile');
    expect(sentBody(fetchMock)).toEqual(input);
  });

  it('propagates a validation error so the screen can show it', async () => {
    mockFetch().mockResolvedValue(
      jsonResponse(422, { error: { code: 'validation_failed', fields: [{ field: 'firstName', code: 'required' }] } }),
    );
    await expect(saveRole('tok', 'client')).rejects.toMatchObject({ status: 422 });
  });
});
