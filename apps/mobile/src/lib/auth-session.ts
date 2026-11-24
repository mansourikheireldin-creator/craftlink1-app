import type { useClerk } from '@clerk/expo';
import * as Sentry from '@sentry/react-native';

type Clerk = ReturnType<typeof useClerk>;

/**
 * Clerk answers `session_exists` when this device already holds a signed-in session (for example
 * a Google sign-in that finished in another tab or popup) but the screen still shows the auth
 * form. Instead of an error, make that session active: the root layout's guards then move the
 * user on. Returns false if there was no session to activate.
 */
export async function activateExistingSession(clerk: Clerk, screen: string): Promise<boolean> {
  const sessionId = clerk.client?.lastActiveSessionId ?? clerk.client?.sessions[0]?.id;
  if (!sessionId) return false;
  try {
    await clerk.setActive({ session: sessionId });
    return true;
  } catch (error) {
    Sentry.captureException(error, { tags: { area: 'auth', screen, action: 'activate_existing_session' } });
    return false;
  }
}
