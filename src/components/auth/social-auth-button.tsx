import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import { ActivityIndicator, Platform, Pressable } from 'react-native';

import { colors } from '@/constants/colors';

export type Provider = 'google' | 'apple';

const LABELS: Record<Provider, string> = {
  google: 'المتابعة باستخدام Google',
  apple: 'المتابعة باستخدام Apple',
};

function ProviderMark({ provider }: { provider: Provider }) {
  if (provider === 'apple') {
    const svg = (
      <Image
        source={require('@/assets/images/brands/apple-logo.svg')}
        style={{ width: 24, height: 28 }}
        contentFit="contain"
      />
    );
    // SF Symbol on iOS, vector fallback everywhere else.
    return Platform.OS === 'ios' ? (
      <SymbolView name="apple.logo" size={28} tintColor="#000" fallback={svg} />
    ) : (
      svg
    );
  }
  return (
    <Image
      source={require('@/assets/images/brands/google-g.svg')}
      style={{ width: 27, height: 27 }}
      contentFit="contain"
    />
  );
}

export function SocialAuthButton({
  provider,
  onPress,
  loading = false,
  disabled = false,
}: {
  provider: Provider;
  onPress?: () => void;
  loading?: boolean;
  disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={loading || disabled}
      accessibilityRole="button"
      accessibilityLabel={LABELS[provider]}
      accessibilityState={{ disabled: loading || disabled, busy: loading }}
      className="h-[54px] w-[69px] items-center justify-center rounded-full border border-field-border bg-field active:opacity-70"
      style={{
        boxShadow: '0px 2px 5px rgba(60, 40, 20, 0.10)',
        opacity: disabled && !loading ? 0.55 : 1,
      }}>
      {loading ? (
        <ActivityIndicator color={colors.brand.teal} />
      ) : (
        <ProviderMark provider={provider} />
      )}
    </Pressable>
  );
}
