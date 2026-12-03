import * as Sentry from '@sentry/react-native';

import { apiRequest, ApiRequestError, NetworkError } from '@/lib/api';
import { describeSaveError, OFFLINE_MESSAGE } from '@/lib/onboarding/errors';
import { jsonResponse, mockFetch, nonJsonResponse } from '@/test-utils/fetch';

describe('apiRequest', () => {
  it('calls the API with the Clerk token and a JSON body, without a trailing-slash double', async () => {
    const fetchMock = mockFetch().mockResolvedValue(jsonResponse(200, { ok: true }));

    await expect(apiRequest('/api/x', { token: 'tok', method: 'PUT', body: { a: 1 } })).resolves.toEqual({
      ok: true,
    });

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://api.test/api/x');
    expect(init.method).toBe('PUT');
    expect(init.headers).toMatchObject({ Authorization: 'Bearer tok', 'Content-Type': 'application/json' });
    expect(init.body).toBe('{"a":1}');
  });

  it('refuses to call the API without a session token', async () => {
    const fetchMock = mockFetch();
    await expect(apiRequest('/api/x', { token: null })).rejects.toMatchObject({ status: 401, code: 'unauthenticated' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('turns a failed connection into a NetworkError', async () => {
    mockFetch().mockRejectedValue(new TypeError('Network request failed'));
    await expect(apiRequest('/api/x', { token: 'tok' })).rejects.toBeInstanceOf(NetworkError);
  });

  it('retries a read once after a dropped connection', async () => {
    const fetchMock = mockFetch()
      .mockRejectedValueOnce(new TypeError('Network request failed'))
      .mockResolvedValueOnce(jsonResponse(200, { ok: true }));
    await expect(apiRequest('/api/x', { token: 'tok' })).resolves.toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('never repeats a write automatically', async () => {
    const fetchMock = mockFetch().mockRejectedValue(new TypeError('Network request failed'));
    await expect(apiRequest('/api/x', { token: 'tok', method: 'POST', body: {} })).rejects.toBeInstanceOf(NetworkError);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('surfaces the server error code and field errors', async () => {
    mockFetch().mockResolvedValue(
      jsonResponse(422, { error: { code: 'validation_failed', fields: [{ field: 'birthDate', code: 'too_young' }] } }),
    );
    const error = await apiRequest('/api/x', { token: 'tok' }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiRequestError);
    expect(error).toMatchObject({
      status: 422,
      code: 'validation_failed',
      fields: [{ field: 'birthDate', code: 'too_young' }],
    });
  });

  it('falls back to server_error when the error body is not JSON', async () => {
    mockFetch().mockResolvedValue(nonJsonResponse(502));
    await expect(apiRequest('/api/x', { token: 'tok' })).rejects.toMatchObject({ status: 502, code: 'server_error' });
  });
});

describe('describeSaveError (what the user sees when saving fails)', () => {
  it('tells an offline user to check the connection, without reporting to Sentry', () => {
    expect(describeSaveError(new NetworkError('offline'), 'role')).toBe(OFFLINE_MESSAGE);
    expect(Sentry.captureException).not.toHaveBeenCalled();
  });

  it('asks the user to sign in again on 401', () => {
    expect(describeSaveError(new ApiRequestError(401, 'unauthenticated'), 'role')).toMatch(/سجّل الدخول/);
    expect(Sentry.captureException).not.toHaveBeenCalled();
  });

  it('reports server failures to Sentry with context but no personal data', () => {
    const error = new ApiRequestError(500, 'server_error');
    expect(describeSaveError(error, 'client_profile')).toMatch(/حاول مرة أخرى/);
    expect(Sentry.captureException).toHaveBeenCalledWith(error, {
      tags: { area: 'onboarding', action: 'client_profile' },
    });
  });

  it('does not report expected 4xx validation errors', () => {
    describeSaveError(new ApiRequestError(422, 'validation_failed'), 'client_profile');
    expect(Sentry.captureException).not.toHaveBeenCalled();
  });
});
