import { View } from 'react-native';

import { colors } from '@/constants/colors';

/** One eight-point star (khatam): two overlapping outlined squares, the second turned 45°. */
function Star({ size, top, left, right, bottom, opacity }: StarProps) {
  const square = {
    position: 'absolute' as const,
    width: size,
    height: size,
    borderWidth: 1.2,
    borderColor: colors.ob.terracotta,
  };
  return (
    <View style={{ position: 'absolute', width: size, height: size, top, left, right, bottom, opacity }}>
      <View style={square} />
      <View style={[square, { transform: [{ rotate: '45deg' }] }]} />
      <View
        style={[
          square,
          { width: size * 0.42, height: size * 0.42, top: size * 0.29, left: size * 0.29, transform: [{ rotate: '22.5deg' }] },
        ]}
      />
    </View>
  );
}

type StarProps = {
  size: number;
  top?: number;
  left?: number;
  right?: number;
  bottom?: number;
  opacity: number;
};

/** Faint Islamic geometric detail in the screen corners, behind all content. */
export function GeometricPattern() {
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, overflow: 'hidden' }}>
      <Star size={120} top={-34} right={-40} opacity={0.1} />
      <Star size={64} top={70} right={58} opacity={0.06} />
      <Star size={110} bottom={60} left={-46} opacity={0.08} />
      <Star size={56} bottom={170} left={44} opacity={0.05} />
    </View>
  );
}
