import { router } from 'expo-router';
import { Pressable, Text, View } from 'react-native';

import { Avatar } from '@/components/directory/avatar';
import { RatingBadge } from '@/components/directory/stars';
import { Icon } from '@/components/onboarding/icon';
import { colors } from '@/constants/colors';
import { craftLabel, type CraftsmanCard as Card } from '@/lib/directory';

const cardShadow = '0px 2px 8px rgba(120, 84, 40, 0.07)';

/** "موثّق" — certificates checked by an admin (Phase 9). */
export function VerifiedBadge({ size = 15 }: { size?: number }) {
  return (
    <View accessible accessibilityLabel="حرفي موثّق" className="flex-row-reverse items-center gap-0.5">
      <Icon ios="checkmark.seal.fill" material="verified" size={size} color={colors.ob.teal} />
      <Text className="font-tajawal-bold text-[12px] text-ob-teal">موثّق</Text>
    </View>
  );
}

export function AvailableBadge({ compact = false }: { compact?: boolean }) {
  return (
    <View className={`flex-row-reverse items-center gap-1 rounded-full bg-ob-tealSoft ${compact ? 'px-2 py-0.5' : 'px-3 py-1'}`}>
      <View className="h-[7px] w-[7px] rounded-full bg-ob-success" />
      <Text className={`font-tajawal-bold text-ob-success ${compact ? 'text-[11.5px]' : 'text-[13px]'}`}>متاح الآن</Text>
    </View>
  );
}

export function experienceLabel(years: number): string {
  if (years === 0) return 'خبرة أقل من سنة';
  if (years === 1) return 'سنة خبرة';
  if (years === 2) return 'سنتان خبرة';
  if (years <= 10) return `${years} سنوات خبرة`;
  return `${years} سنة خبرة`;
}

/** A craftsman row: photo, name, craft, commune, experience and availability. Opens the profile. */
export function CraftsmanCard({ craftsman: c }: { craftsman: Card }) {
  const craft = craftLabel(c.primaryCraft, c.otherCraftName);
  return (
    <Pressable
      onPress={() => router.push({ pathname: '/craftsmen/[id]', params: { id: c.id } })}
      accessibilityRole="button"
      accessibilityLabel={`${c.firstName} ${c.lastName}، ${craft}، ${c.mainCommune.nameAr}${c.availableNow ? '، متاح الآن' : ''}`}
      className="flex-row-reverse items-center gap-3 rounded-[16px] border bg-ob-card p-3 active:opacity-80"
      style={{ borderColor: colors.ob.border, boxShadow: cardShadow }}>
      <Avatar path={c.photoPath} firstName={c.firstName} lastName={c.lastName} size={64} radius={14} />
      <View className="flex-1 gap-1">
        <View className="flex-row-reverse items-center justify-between gap-2">
          <Text numberOfLines={1} className="flex-1 text-right font-tajawal-bold text-[16px] text-ob-text">
            {c.firstName} {c.lastName}
          </Text>
          {c.verified ? <VerifiedBadge /> : null}
          {c.availableNow ? <AvailableBadge compact /> : null}
        </View>
        <Text numberOfLines={1} className="text-right font-tajawal-medium text-[14px] text-ob-teal">
          {craft}
        </Text>
        <View className="flex-row-reverse items-center gap-3">
          <View className="flex-row-reverse items-center gap-1">
            <Icon ios="mappin.and.ellipse" material="location_on" size={14} color={colors.ob.muted} />
            <Text className="font-tajawal text-[12.5px] text-ob-muted">{c.mainCommune.nameAr}</Text>
          </View>
          <Text className="font-tajawal text-[12.5px] text-ob-muted">{experienceLabel(c.experienceYears)}</Text>
          <RatingBadge rating={c.rating} />
        </View>
      </View>
      {/* In RTL, "open" points left. */}
      <Icon ios="chevron.left" material="arrow_back_ios_new" size={16} color={colors.ob.muted} />
    </Pressable>
  );
}
