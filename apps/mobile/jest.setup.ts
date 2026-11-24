/**
 * Shared Jest setup for apps/mobile. Mocks only the native/network edges; the app's own logic
 * (validation, API client, onboarding provider) runs for real.
 */

// Read by src/lib/api.ts at import time. A fake host: tests never reach the network.
process.env.EXPO_PUBLIC_API_URL = 'https://api.test/';

// Sentry: record calls, send nothing.
jest.mock('@sentry/react-native', () => ({
  captureException: jest.fn(),
  setUser: jest.fn(),
}));

// SecureStore: an in-memory keychain shared across a test file, so a "restart" (re-mounting the
// provider) can read what the previous mount wrote. Cleared between tests.
jest.mock('expo-secure-store', () => {
  const store = new Map<string, string>();
  return {
    __store: store,
    getItemAsync: jest.fn(async (key: string) => store.get(key) ?? null),
    setItemAsync: jest.fn(async (key: string, value: string) => {
      store.set(key, value);
    }),
    deleteItemAsync: jest.fn(async (key: string) => {
      store.delete(key);
    }),
  };
});

// Clerk: tests drive the session through `mockAuth` (see src/test-utils/clerk.ts).
jest.mock('@clerk/expo', () => {
  const { mockAuth } = jest.requireActual('./src/test-utils/clerk');
  return {
    useAuth: () => mockAuth.current,
    isClerkAPIResponseError: (error: unknown) =>
      !!error && typeof error === 'object' && 'clerkError' in error,
  };
});

beforeEach(() => {
  (jest.requireMock('expo-secure-store') as { __store: Map<string, string> }).__store.clear();
  jest.clearAllMocks();
});
