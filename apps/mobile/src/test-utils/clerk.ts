/**
 * Test-only stand-in for Clerk's `useAuth`, wired up in jest.setup.ts. Tests set
 * `mockAuth.current` to sign a user in or out.
 */
export type MockAuth = {
  isLoaded: boolean;
  isSignedIn: boolean;
  userId: string | null;
  getToken: () => Promise<string | null>;
};

// One stable function, like Clerk's: the provider re-fetches when getToken's identity changes.
const getToken = async () => 'test-session-token';

export const signedIn = (userId = 'user_test123'): MockAuth => ({
  isLoaded: true,
  isSignedIn: true,
  userId,
  getToken,
});

export const signedOut = (): MockAuth => ({
  isLoaded: true,
  isSignedIn: false,
  userId: null,
  getToken: async () => null,
});

export const mockAuth: { current: MockAuth } = { current: signedOut() };
