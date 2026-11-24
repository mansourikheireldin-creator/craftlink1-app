import { ActivityIndicator, Pressable, Text } from 'react-native';

/**
 * Onboarding actions. `primary` is the full-width teal button; `link` is the terracotta text
 * action under it. Disabled while loading, so a double tap can't submit twice.
 */
export function OnboardingButton({
  label,
  onPress,
  variant = 'primary',
  loading = false,
  disabled = false,
}: {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'link';
  loading?: boolean;
  disabled?: boolean;
}) {
  const inactive = loading || disabled;

  if (variant === 'link') {
    return (
      <Pressable
        onPress={onPress}
        disabled={inactive}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ disabled: inactive }}
        className="min-h-[44px] items-center justify-center active:opacity-60">
        <Text className="font-tajawal-bold text-[16px] text-ob-terracotta">{label}</Text>
      </Pressable>
    );
  }

  return (
    <Pressable
      onPress={onPress}
      disabled={inactive}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: inactive, busy: loading }}
      className="h-[52px] items-center justify-center rounded-[14px] bg-ob-teal active:opacity-85"
      style={{
        opacity: disabled && !loading ? 0.5 : 1,
        boxShadow: disabled ? undefined : '0px 4px 12px rgba(15, 94, 99, 0.22)',
      }}>
      {loading ? (
        <ActivityIndicator color="#fff" />
      ) : (
        <Text className="font-tajawal-bold text-[17px] text-white">{label}</Text>
      )}
    </Pressable>
  );
}
