import { render, screen } from '@testing-library/react-native';

import OnboardingIndex from '@/app/onboarding/index';
import type { OnboardingState, OnboardingStep } from '@/lib/onboarding/onboarding-api';

// The route reads the server state from the provider and redirects; stub both edges.
const mockOnboarding: { state: Partial<OnboardingState> | null } = { state: null };
jest.mock('@/components/onboarding/onboarding-provider', () => ({
  useOnboarding: () => mockOnboarding,
}));
jest.mock('expo-router', () => {
  const { createElement } = jest.requireActual('react');
  const { Text } = jest.requireActual('react-native');
  return { Redirect: ({ href }: { href: string }) => createElement(Text, null, `redirect:${href}`) };
});

describe('onboarding entry route', () => {
  it.each<[OnboardingStep, string]>([
    ['role', '/onboarding/role'],
    ['client_profile', '/onboarding/profile'],
    ['safety_notice', '/onboarding/safety'],
    ['craftsman_profile', '/onboarding/craftsman'],
    ['complete', '/onboarding/welcome'],
  ])('step %s → %s', async (step, href) => {
    mockOnboarding.state = { step };
    await render(<OnboardingIndex />);
    expect(screen.getByText(`redirect:${href}`)).toBeOnTheScreen();
  });

  it('shows a spinner (no redirect) until the server state arrives', async () => {
    mockOnboarding.state = null;
    await render(<OnboardingIndex />);
    expect(screen.queryByText(/redirect:/)).toBeNull();
  });
});
