import { Pressable, Switch, Text, View } from 'react-native';

import { Icon } from '@/components/onboarding/icon';
import { colors } from '@/constants/colors';

/** Label on the right, native switch on the left. */
export function ToggleRow({
  label,
  value,
  onValueChange,
  disabled = false,
  hint,
}: {
  label: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
  disabled?: boolean;
  hint?: string;
}) {
  return (
    <View className="min-h-[48px] flex-row-reverse items-center justify-between" style={{ opacity: disabled ? 0.55 : 1 }}>
      <Text className="flex-1 text-right font-tajawal-bold text-[15px] text-ob-text">{label}</Text>
      <Switch
        value={value}
        onValueChange={onValueChange}
        disabled={disabled}
        accessibilityLabel={label}
        accessibilityHint={hint}
        trackColor={{ true: colors.ob.teal, false: '#D8D3CB' }}
        thumbColor="#FFFFFF"
        ios_backgroundColor="#D8D3CB"
      />
    </View>
  );
}

/** Square checkbox to the right of its label. The whole row is the touch target. */
export function CheckboxRow({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <Pressable
      onPress={() => onChange(!checked)}
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      accessibilityState={{ checked }}
      className="min-h-[48px] flex-row-reverse items-center justify-center gap-3 active:opacity-70">
      <View
        className="h-[24px] w-[24px] items-center justify-center rounded-[6px] border-2"
        style={{
          borderColor: colors.ob.teal,
          backgroundColor: checked ? colors.ob.teal : colors.ob.card,
        }}>
        {checked ? <Icon ios="checkmark" material="check" size={16} color="#FFFFFF" /> : null}
      </View>
      <Text className="font-tajawal-bold text-[15px] text-ob-text">{label}</Text>
    </Pressable>
  );
}
