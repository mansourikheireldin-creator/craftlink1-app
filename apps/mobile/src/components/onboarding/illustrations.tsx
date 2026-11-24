import { Text, View } from 'react-native';
import Animated, { FadeIn, ZoomIn } from 'react-native-reanimated';

import { Icon } from '@/components/onboarding/icon';
import { colors } from '@/constants/colors';

/** Shield with a house, flanked by two soft leaves (safety notice). */
export function SafetyIllustration() {
  return (
    <View
      className="h-[150px] items-center justify-center"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants">
      <View className="absolute left-[18%] top-[58px] opacity-60" style={{ transform: [{ rotate: '-35deg' }] }}>
        <Icon ios="leaf.fill" material="eco" size={42} color="#9FCDB6" />
      </View>
      <View className="absolute right-[18%] top-[58px] opacity-60" style={{ transform: [{ scaleX: -1 }, { rotate: '-35deg' }] }}>
        <Icon ios="leaf.fill" material="eco" size={42} color="#9FCDB6" />
      </View>
      <Animated.View entering={ZoomIn.duration(380)} className="items-center justify-center">
        <Icon ios="shield.fill" material="shield" size={128} color={colors.ob.teal} />
        <View className="absolute" style={{ top: 38 }}>
          <Icon ios="house.fill" material="home" size={48} color={'#FFFFFF'} />
        </View>
      </Animated.View>
    </View>
  );
}

// Fixed positions (relative to a 220×190 box) for the success confetti: dots and short bars.
const CONFETTI: { x: number; y: number; color: string; bar?: boolean; rotate?: number }[] = [
  { x: 28, y: 64, color: colors.ob.teal },
  { x: 48, y: 120, color: colors.ob.terracotta, bar: true, rotate: 30 },
  { x: 22, y: 150, color: colors.ob.teal, bar: true, rotate: -20 },
  { x: 70, y: 28, color: colors.ob.terracotta },
  { x: 104, y: 6, color: colors.ob.teal, bar: true, rotate: 70 },
  { x: 152, y: 24, color: colors.ob.teal },
  { x: 186, y: 54, color: colors.ob.terracotta, bar: true, rotate: -35 },
  { x: 198, y: 108, color: colors.ob.teal },
  { x: 176, y: 150, color: colors.ob.terracotta },
  { x: 140, y: 176, color: colors.ob.teal, bar: true, rotate: 15 },
  { x: 76, y: 176, color: colors.ob.terracotta, bar: true, rotate: -60 },
  { x: 204, y: 170, color: colors.ob.info },
];

/** Large teal check in a soft circle with subtle confetti (success screen). */
export function SuccessCheck() {
  return (
    <View
      className="h-[190px] w-[220px] items-center justify-center self-center"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants">
      <Animated.View entering={FadeIn.delay(180).duration(500)} className="absolute inset-0">
        {CONFETTI.map((c, i) => (
          <View
            key={i}
            className="absolute rounded-full"
            style={{
              left: c.x,
              top: c.y,
              width: c.bar ? 10 : 7,
              height: c.bar ? 4 : 7,
              backgroundColor: c.color,
              opacity: 0.75,
              transform: [{ rotate: `${c.rotate ?? 0}deg` }],
            }}
          />
        ))}
      </Animated.View>
      <Animated.View
        entering={ZoomIn.springify().damping(14)}
        className="h-[132px] w-[132px] items-center justify-center rounded-full bg-ob-tealSoft">
        <Icon ios="checkmark" material="check" size={68} color={colors.ob.teal} />
      </Animated.View>
    </View>
  );
}

/** Circular craft shortcut with its label (success screen). */
export function CraftBadge({
  label,
  ios,
  material,
}: {
  label: string;
  ios: Parameters<typeof Icon>[0]['ios'];
  material: Parameters<typeof Icon>[0]['material'];
}) {
  return (
    <View className="items-center gap-2" accessible accessibilityLabel={label}>
      <View
        className="h-[58px] w-[58px] items-center justify-center rounded-full bg-white"
        style={{ borderWidth: 1, borderColor: colors.ob.border, boxShadow: '0px 2px 8px rgba(120, 84, 40, 0.08)' }}>
        <Icon ios={ios} material={material} size={28} />
      </View>
      <Text className="font-tajawal-medium text-[13.5px] text-ob-text">{label}</Text>
    </View>
  );
}
