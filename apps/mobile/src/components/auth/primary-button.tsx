import { ActivityIndicator, Pressable, Text } from 'react-native';

export function PrimaryButton({
  label,
  onPress,
  loading = false,
  disabled = false,
}: {
  label: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
}) {
  const inactive = loading || disabled;
  return (
    <Pressable
      onPress={onPress}
      disabled={inactive}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: inactive, busy: loading }}
      className="h-[41px] items-center justify-center rounded-[16px] bg-brand-teal active:opacity-85"
      style={{ opacity: disabled && !loading ? 0.55 : 1 }}>
      {loading ? (
        <ActivityIndicator color="#fff" />
      ) : (
        <Text className="font-tajawal-bold text-[16.5px] text-white">{label}</Text>
      )}
    </Pressable>
  );
}
