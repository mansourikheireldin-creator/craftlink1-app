import type { ReactNode } from 'react';
import { Platform, Pressable, Text, View } from 'react-native';

import { Icon } from '@/components/onboarding/icon';
import { colors } from '@/constants/colors';

/** Person with a magnifier. Material has `person_search`; on iOS it's composed from two symbols. */
export function ClientRoleIcon() {
  if (Platform.OS !== 'ios') return <Icon ios="person" material="person_search" size={46} />;
  return (
    <View className="h-[46px] w-[46px]">
      <Icon ios="person" material="person" size={40} />
      <View className="absolute bottom-0 left-0 rounded-full bg-transparent">
        <Icon ios="magnifyingglass" material="search" size={20} />
      </View>
    </View>
  );
}

export function CraftsmanRoleIcon() {
  return <Icon ios="hammer" material="hardware" size={44} />;
}

/** Selectable role option (radio). Selected: teal border, light teal fill, check badge. */
export function RoleCard({
  title,
  description,
  icon,
  selected,
  onPress,
}: {
  title: string;
  description: string;
  icon: ReactNode;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityLabel={`${title}، ${description}`}
      accessibilityState={{ checked: selected, selected }}
      className="active:opacity-85">
      <View
        className="min-h-[104px] flex-row-reverse items-center gap-4 rounded-[18px] px-5 py-4"
        style={{
          borderWidth: selected ? 1.5 : 1,
          borderColor: selected ? colors.ob.teal : colors.ob.border,
          backgroundColor: selected ? colors.ob.tealSoft : colors.ob.card,
          boxShadow: '0px 3px 10px rgba(120, 84, 40, 0.08)',
        }}>
        <View className="flex-1 gap-1">
          <Text className="text-right font-tajawal-extrabold text-[19px] text-ob-text">{title}</Text>
          <Text className="text-right font-tajawal text-[13.5px] leading-[21px] text-ob-muted">{description}</Text>
        </View>
        {icon}
      </View>
      {selected ? (
        <View
          className="absolute -right-1.5 -top-1.5 h-[24px] w-[24px] items-center justify-center rounded-full bg-ob-teal"
          style={{ borderWidth: 2, borderColor: colors.ob.sand }}>
          <Icon ios="checkmark" material="check" size={14} color="#FFFFFF" />
        </View>
      ) : null}
    </Pressable>
  );
}
