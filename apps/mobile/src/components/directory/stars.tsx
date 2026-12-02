import { Pressable, Text, View } from 'react-native';

import { colors } from '@/constants/colors';

const STAR = '★';

/** Five stars, filled up to `value` (rounded to the nearest whole star). Read-only. */
export function Stars({ value, size = 15 }: { value: number; size?: number }) {
  const filled = Math.round(value);
  return (
    <View className="flex-row-reverse" accessible accessibilityLabel={`${value} من 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Text key={n} style={{ fontSize: size, color: n <= filled ? colors.brand.orange : colors.ob.border }}>
          {STAR}
        </Text>
      ))}
    </View>
  );
}

/**
 * "4.8 (12)" next to a star, or nothing when there are no reviews yet. Tolerates a missing rating
 * (an API deployed before Phase 8) instead of crashing the screen.
 */
export function RatingBadge({ rating }: { rating: { average: number | null; count: number } | undefined }) {
  if (!rating?.average) return null;
  return (
    <View className="flex-row-reverse items-center gap-1" accessible accessibilityLabel={`التقييم ${rating.average} من 5، ${rating.count} تقييمات`}>
      <Text style={{ color: colors.brand.orange, fontSize: 14 }}>{STAR}</Text>
      <Text className="font-tajawal-bold text-[13px] text-ob-text">{`⁦${rating.average.toFixed(1)}⁩`}</Text>
      <Text className="font-tajawal text-[12.5px] text-ob-muted">{`(⁦${rating.count}⁩)`}</Text>
    </View>
  );
}

/** Tap a star to choose 1–5. */
export function StarPicker({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  return (
    <View className="flex-row-reverse justify-center gap-2" accessibilityRole="radiogroup" accessibilityLabel="التقييم">
      {[1, 2, 3, 4, 5].map((n) => (
        <Pressable
          key={n}
          onPress={() => onChange(n)}
          hitSlop={4}
          accessibilityRole="radio"
          accessibilityLabel={`${n} من 5`}
          accessibilityState={{ checked: value === n }}>
          <Text style={{ fontSize: 34, color: n <= value ? colors.brand.orange : colors.ob.border }}>{STAR}</Text>
        </Pressable>
      ))}
    </View>
  );
}
