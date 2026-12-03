import type { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';

import { Icon } from '@/components/onboarding/icon';
import { colors } from '@/constants/colors';

type IconName = Pick<Parameters<typeof Icon>[0], 'ios' | 'material'>;

/** Icon per craft slug (labels come from the server catalog). Unknown slugs get a generic tool. */
export const CRAFT_ICONS: Record<string, IconName> = {
  plumber: { ios: 'wrench.and.screwdriver', material: 'plumbing' },
  electrician: { ios: 'bolt', material: 'bolt' },
  painter: { ios: 'paintbrush.pointed', material: 'format_paint' },
  carpenter: { ios: 'hammer', material: 'carpenter' },
  mason: { ios: 'building.2', material: 'foundation' },
  tiler: { ios: 'square.grid.2x2', material: 'grid_view' },
  hvac: { ios: 'snowflake', material: 'ac_unit' },
  blacksmith: { ios: 'flame', material: 'construction' },
  aluminium: { ios: 'window.vertical.closed', material: 'window' },
  plasterer: { ios: 'square.stack.3d.up', material: 'layers' },
  appliance_repair: { ios: 'wrench.adjustable', material: 'build' },
  other: { ios: 'ellipsis', material: 'more_horiz' },
};
const FALLBACK_ICON: IconName = { ios: 'wrench.adjustable', material: 'build' };

/**
 * Icons an admin can pick for a craft (crafts.icon). Keys mirror apps/api/src/lib/craft-icons.ts;
 * keep both lists in sync.
 */
export const CRAFT_ICON_CHOICES: Record<string, IconName> = {
  plumbing: { ios: 'wrench.and.screwdriver', material: 'plumbing' },
  bolt: { ios: 'bolt', material: 'bolt' },
  format_paint: { ios: 'paintbrush.pointed', material: 'format_paint' },
  carpenter: { ios: 'hammer', material: 'carpenter' },
  foundation: { ios: 'building.2', material: 'foundation' },
  grid_view: { ios: 'square.grid.2x2', material: 'grid_view' },
  ac_unit: { ios: 'snowflake', material: 'ac_unit' },
  construction: { ios: 'flame', material: 'construction' },
  window: { ios: 'window.vertical.closed', material: 'window' },
  layers: { ios: 'square.stack.3d.up', material: 'layers' },
  build: { ios: 'wrench.adjustable', material: 'build' },
  cleaning_services: { ios: 'sparkles', material: 'cleaning_services' },
  yard: { ios: 'leaf', material: 'yard' },
  roofing: { ios: 'house', material: 'roofing' },
  handyman: { ios: 'hammer.fill', material: 'handyman' },
  local_shipping: { ios: 'truck.box', material: 'local_shipping' },
  lock: { ios: 'lock', material: 'lock' },
  chair: { ios: 'sofa', material: 'chair' },
  water_drop: { ios: 'drop', material: 'water_drop' },
  solar_power: { ios: 'sun.max', material: 'solar_power' },
  tv: { ios: 'tv', material: 'tv' },
  car_repair: { ios: 'car', material: 'car_repair' },
  more_horiz: { ios: 'ellipsis', material: 'more_horiz' },
};

/** The admin-chosen icon first, then the built-in one for the slug, then a generic tool. */
export const craftIcon = (slug: string, icon?: string | null) =>
  (icon ? CRAFT_ICON_CHOICES[icon] : undefined) ?? CRAFT_ICONS[slug] ?? FALLBACK_ICON;

const cardShadow = '0px 2px 8px rgba(120, 84, 40, 0.07)';

/** Check badge in the top corner of a selected card (as on the role cards). */
function SelectedBadge() {
  return (
    <View
      className="absolute -right-1.5 -top-1.5 h-[22px] w-[22px] items-center justify-center rounded-full bg-ob-teal"
      style={{ borderWidth: 2, borderColor: colors.ob.sand }}>
      <Icon ios="checkmark" material="check" size={12} color="#FFFFFF" />
    </View>
  );
}

/** Square craft tile for the primary-craft grid (single choice, radio semantics). */
export function CraftTile({
  slug,
  icon,
  label,
  selected,
  onPress,
}: {
  slug: string;
  /** Admin-chosen icon key from the catalog. */
  icon?: string | null;
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityLabel={label}
      accessibilityState={{ checked: selected, selected }}
      className="flex-1 active:opacity-80">
      <View
        className="min-h-[88px] items-center justify-center gap-1.5 rounded-[16px] px-1 py-3"
        style={{
          borderWidth: selected ? 1.5 : 1,
          borderColor: selected ? colors.ob.teal : colors.ob.border,
          backgroundColor: selected ? colors.ob.tealSoft : colors.ob.card,
          boxShadow: cardShadow,
        }}>
        <Icon {...craftIcon(slug, icon)} size={28} />
        <Text numberOfLines={2} className="text-center font-tajawal-bold text-[13.5px] leading-[19px] text-ob-text">
          {label}
        </Text>
      </View>
      {selected ? <SelectedBadge /> : null}
    </Pressable>
  );
}

/** Toggle chip (multi-select): teal and checked when on, white outline when off. */
export function Chip({
  label,
  selected,
  onPress,
  disabled = false,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      accessibilityState={{ checked: selected, disabled }}
      className="active:opacity-80"
      style={{ opacity: disabled ? 0.45 : 1 }}>
      <View
        className="min-h-[40px] flex-row-reverse items-center gap-1.5 rounded-full px-3.5"
        style={{
          borderWidth: 1,
          borderColor: selected ? colors.ob.teal : colors.ob.border,
          backgroundColor: selected ? colors.ob.teal : colors.ob.card,
        }}>
        {selected ? <Icon ios="checkmark" material="check" size={14} color="#FFFFFF" /> : null}
        <Text className="font-tajawal-bold text-[13.5px]" style={{ color: selected ? '#FFFFFF' : colors.ob.text }}>
          {label}
        </Text>
      </View>
    </Pressable>
  );
}

/** Label on the right, − value + on the left (RTL), with the value read as a number. */
export function Stepper({
  label,
  value,
  min,
  max,
  onChange,
  error,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
  error?: string;
}) {
  const button = (kind: 'inc' | 'dec') => {
    const disabled = kind === 'inc' ? value >= max : value <= min;
    return (
      <Pressable
        onPress={() => onChange(kind === 'inc' ? value + 1 : value - 1)}
        disabled={disabled}
        hitSlop={6}
        accessibilityRole="button"
        accessibilityLabel={kind === 'inc' ? `زيادة ${label}` : `إنقاص ${label}`}
        accessibilityState={{ disabled }}
        className="h-[40px] w-[40px] items-center justify-center rounded-full border active:opacity-70"
        style={{ borderColor: colors.ob.border, backgroundColor: colors.ob.card, opacity: disabled ? 0.4 : 1 }}>
        <Icon ios={kind === 'inc' ? 'plus' : 'minus'} material={kind === 'inc' ? 'add' : 'remove'} size={18} />
      </Pressable>
    );
  };
  return (
    <View>
      <View
        accessibilityRole="adjustable"
        accessibilityLabel={label}
        accessibilityValue={{ min, max, now: value }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) => {
          if (e.nativeEvent.actionName === 'increment' && value < max) onChange(value + 1);
          if (e.nativeEvent.actionName === 'decrement' && value > min) onChange(value - 1);
        }}
        className="min-h-[66px] flex-row-reverse items-center justify-between rounded-[16px] border px-4"
        style={{ borderColor: error ? colors.ob.danger : colors.ob.border, backgroundColor: colors.ob.card, boxShadow: cardShadow }}>
        <View className="flex-row-reverse items-center gap-3">
          <Icon ios="briefcase" material="work" size={24} />
          <Text className="font-tajawal-bold text-[15px] text-ob-text">{label}</Text>
        </View>
        <View className="flex-row items-center gap-3" style={{ direction: 'ltr' }}>
          {button('dec')}
          <Text className="min-w-[32px] text-center font-tajawal-extrabold text-[20px] text-ob-text">{value}</Text>
          {button('inc')}
        </View>
      </View>
      {error ? (
        <Text accessibilityRole="alert" className="mt-1.5 px-2 text-right font-tajawal-medium text-[13px] text-ob-danger">
          {error}
        </Text>
      ) : null}
    </View>
  );
}

/** Two or more mutually exclusive options side by side (first option on the right). */
export function SegmentedChoice<T extends string>({
  label,
  options,
  value,
  onChange,
  error,
}: {
  label: string;
  options: { value: T; label: string }[];
  value: T | null;
  onChange: (value: T) => void;
  error?: string;
}) {
  return (
    <View>
      <Text className="mb-2 px-1 text-right font-tajawal-bold text-[15px] text-ob-text">{label}</Text>
      <View accessibilityRole="radiogroup" accessibilityLabel={label} className="flex-row-reverse gap-3">
        {options.map((o) => {
          const selected = o.value === value;
          return (
            <Pressable
              key={o.value}
              onPress={() => onChange(o.value)}
              accessibilityRole="radio"
              accessibilityLabel={o.label}
              accessibilityState={{ checked: selected, selected }}
              className="flex-1 active:opacity-80">
              <View
                className="min-h-[48px] items-center justify-center rounded-[14px] px-3"
                style={{
                  borderWidth: 1,
                  borderColor: selected ? colors.ob.teal : error ? colors.ob.danger : colors.ob.border,
                  backgroundColor: selected ? colors.ob.teal : colors.ob.card,
                  boxShadow: cardShadow,
                }}>
                <Text className="font-tajawal-bold text-[15px]" style={{ color: selected ? '#FFFFFF' : colors.ob.text }}>
                  {o.label}
                </Text>
              </View>
            </Pressable>
          );
        })}
      </View>
      {error ? (
        <Text accessibilityRole="alert" className="mt-1.5 px-2 text-right font-tajawal-medium text-[13px] text-ob-danger">
          {error}
        </Text>
      ) : null}
    </View>
  );
}

/** List row with a checkbox on the right (RTL), e.g. a commune. */
export function CheckListRow({
  label,
  detail,
  checked,
  onPress,
  disabled = false,
  trailing,
}: {
  label: string;
  /** Secondary text (e.g. the French name). */
  detail?: string;
  checked: boolean;
  onPress: () => void;
  disabled?: boolean;
  trailing?: ReactNode;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="checkbox"
      accessibilityLabel={detail ? `${label}، ${detail}` : label}
      accessibilityState={{ checked, disabled }}
      className="min-h-[48px] flex-row-reverse items-center gap-3 px-3 active:bg-ob-tealSoft">
      <View
        className="h-[22px] w-[22px] items-center justify-center rounded-[6px] border-2"
        style={{
          borderColor: colors.ob.teal,
          backgroundColor: checked ? colors.ob.teal : colors.ob.card,
          opacity: disabled ? 0.6 : 1,
        }}>
        {checked ? <Icon ios="checkmark" material="check" size={14} color="#FFFFFF" /> : null}
      </View>
      <Text className="flex-1 text-right font-tajawal-bold text-[15px] text-ob-text">{label}</Text>
      {trailing}
      {detail ? <Text className="font-tajawal text-[13px] text-ob-muted">{detail}</Text> : null}
    </Pressable>
  );
}

/** Round weekday chip: teal when it's a working day. */
export function DayChip({
  short,
  full,
  selected,
  onPress,
}: {
  short: string;
  full: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={4}
      accessibilityRole="checkbox"
      accessibilityLabel={full}
      accessibilityState={{ checked: selected }}
      className="active:opacity-75">
      <View
        className="h-[42px] w-[42px] items-center justify-center rounded-full"
        style={{
          borderWidth: 1,
          borderColor: selected ? colors.ob.teal : colors.ob.border,
          backgroundColor: selected ? colors.ob.teal : colors.ob.card,
        }}>
        <Text className="font-tajawal-bold text-[15px]" style={{ color: selected ? '#FFFFFF' : colors.ob.text }}>
          {short}
        </Text>
      </View>
    </Pressable>
  );
}

/** "من 08:00" / "إلى 17:00" button that opens the time picker. */
export function TimeField({
  label,
  value,
  onPress,
  invalid = false,
  accessibilityLabel,
}: {
  label: string;
  value: string;
  onPress: () => void;
  invalid?: boolean;
  accessibilityLabel?: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? `${label} ${value}`}
      accessibilityHint="يفتح منتقي الوقت"
      className="flex-1 active:opacity-80">
      <View
        className="min-h-[52px] flex-row-reverse items-center justify-between rounded-[14px] px-4"
        style={{
          borderWidth: invalid ? 1.5 : 1,
          borderColor: invalid ? colors.ob.danger : colors.ob.border,
          backgroundColor: invalid ? colors.ob.dangerSoft : colors.ob.card,
          boxShadow: cardShadow,
        }}>
        <Text className="font-tajawal-medium text-[14px] text-ob-muted">{label}</Text>
        <View className="flex-row items-center gap-1.5" style={{ direction: 'ltr' }}>
          <Text className="font-tajawal-extrabold text-[17px] text-ob-text">{value}</Text>
          <Icon ios="chevron.down" material="expand_more" size={16} color={colors.ob.muted} />
        </View>
      </View>
    </Pressable>
  );
}

/** Small section heading inside a screen. */
export function SectionLabel({ children, action }: { children: string; action?: ReactNode }) {
  return (
    <View className="mb-2 mt-5 flex-row-reverse items-center justify-between px-1">
      <Text accessibilityRole="header" className="font-tajawal-extrabold text-[16px] text-ob-text">
        {children}
      </Text>
      {action}
    </View>
  );
}
