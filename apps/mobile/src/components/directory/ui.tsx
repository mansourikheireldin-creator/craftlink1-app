import type { ReactNode } from 'react';
import { ActivityIndicator, Platform, Pressable, Text, TextInput, View } from 'react-native';

import { Icon } from '@/components/onboarding/icon';
import { colors } from '@/constants/colors';

/** Small building blocks shared by the client screens (Home, search, profile, tabs). */

const fieldShadow = '0px 2px 8px rgba(120, 84, 40, 0.06)';
const inputReset = Platform.select<object>({ web: { outlineStyle: 'none' }, default: {} });

export const SEARCH_PLACEHOLDER = 'ابحث عن خدمة أو حرفي...';

/** Looks like a search field; on Home it opens the search screen. */
export function SearchButton({ onPress }: { onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="search"
      accessibilityLabel="ابحث عن خدمة أو حرفي"
      className="h-[50px] flex-row-reverse items-center gap-2 rounded-[14px] border bg-ob-card px-4 active:opacity-80"
      style={{ borderColor: colors.ob.border, boxShadow: fieldShadow }}>
      <Icon ios="magnifyingglass" material="search" size={20} color={colors.ob.teal} />
      <Text className="flex-1 text-right font-tajawal text-[14.5px] text-ob-muted">{SEARCH_PLACEHOLDER}</Text>
    </Pressable>
  );
}

export function SearchInput({
  value,
  onChangeText,
  autoFocus,
}: {
  value: string;
  onChangeText: (text: string) => void;
  autoFocus?: boolean;
}) {
  return (
    <View
      className="h-[50px] flex-row-reverse items-center gap-2 rounded-[14px] border bg-ob-card px-4"
      style={{ borderColor: colors.ob.border, boxShadow: fieldShadow }}>
      <Icon ios="magnifyingglass" material="search" size={20} color={colors.ob.teal} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={SEARCH_PLACEHOLDER}
        placeholderTextColor={colors.ob.muted}
        autoFocus={autoFocus}
        returnKeyType="search"
        maxLength={50}
        accessibilityLabel="ابحث عن خدمة أو حرفي"
        className="h-full flex-1 text-right font-tajawal text-[14.5px] text-ob-text"
        style={inputReset}
      />
      {value ? (
        <Pressable onPress={() => onChangeText('')} hitSlop={10} accessibilityRole="button" accessibilityLabel="مسح البحث">
          <Icon ios="xmark.circle.fill" material="cancel" size={18} color={colors.ob.muted} />
        </Pressable>
      ) : null}
    </View>
  );
}

export function SectionHeader({ title, action }: { title: string; action?: { label: string; onPress: () => void } }) {
  return (
    <View className="mb-3 flex-row-reverse items-center justify-between">
      <Text accessibilityRole="header" className="font-tajawal-bold text-[17px] text-ob-text">
        {title}
      </Text>
      {action ? (
        <Pressable onPress={action.onPress} hitSlop={8} accessibilityRole="button" className="flex-row-reverse items-center gap-0.5">
          <Text className="font-tajawal-bold text-[13.5px] text-ob-terracotta">{action.label}</Text>
          <Icon ios="chevron.left" material="arrow_back_ios_new" size={12} color={colors.ob.terracotta} />
        </Pressable>
      ) : null}
    </View>
  );
}

/** Filter chip: teal when selected. */
export function FilterChip({
  label,
  selected,
  onPress,
  icon,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  icon?: ReactNode;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      className={`h-[38px] flex-row-reverse items-center gap-1.5 rounded-full border px-4 ${selected ? 'bg-ob-teal' : 'bg-ob-card'}`}
      style={{ borderColor: selected ? colors.ob.teal : colors.ob.border }}>
      {icon}
      <Text className={`font-tajawal-bold text-[13.5px] ${selected ? 'text-white' : 'text-ob-text'}`}>{label}</Text>
    </Pressable>
  );
}

/** Centered message for empty results, errors and features that aren't built yet. */
export function EmptyState({
  icon,
  title,
  message,
  action,
}: {
  icon: { ios: Parameters<typeof Icon>[0]['ios']; material: Parameters<typeof Icon>[0]['material'] };
  title: string;
  message: string;
  action?: { label: string; onPress: () => void };
}) {
  return (
    <View className="items-center gap-3 px-8 py-12">
      <View className="h-[84px] w-[84px] items-center justify-center rounded-full bg-ob-tealSoft">
        <Icon {...icon} size={38} />
      </View>
      <Text className="text-center font-tajawal-bold text-[18px] text-ob-text">{title}</Text>
      <Text className="text-center font-tajawal text-[14.5px] leading-[23px] text-ob-muted">{message}</Text>
      {action ? (
        <Pressable
          onPress={action.onPress}
          accessibilityRole="button"
          className="mt-2 h-[44px] items-center justify-center rounded-[12px] bg-ob-teal px-6 active:opacity-80">
          <Text className="font-tajawal-bold text-[15px] text-white">{action.label}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export function LoadingRow() {
  return (
    <View className="items-center py-6" accessibilityLabel="جارٍ التحميل">
      <ActivityIndicator color={colors.ob.teal} />
    </View>
  );
}

export const LOAD_ERROR = {
  icon: { ios: 'wifi.exclamationmark', material: 'wifi_off' } as const,
  title: 'تعذّر التحميل',
  message: 'تحقّق من اتصالك بالإنترنت وحاول مرة أخرى.',
};
