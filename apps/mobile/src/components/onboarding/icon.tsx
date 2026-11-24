import { SymbolView, type SymbolViewProps } from 'expo-symbols';

import { colors } from '@/constants/colors';

type IconName = Extract<SymbolViewProps['name'], { ios?: unknown }>;

/**
 * Line icon: SF Symbol on iOS, Material Symbol (outlined) on Android and web.
 * Decorative by default; give the surrounding control the accessible label.
 */
export function Icon({
  ios,
  material,
  size = 24,
  color = colors.ob.teal,
}: {
  ios: NonNullable<IconName['ios']>;
  material: NonNullable<IconName['android']>;
  size?: number;
  color?: string;
}) {
  return (
    <SymbolView
      name={{ ios, android: material, web: material }}
      size={size}
      tintColor={color}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    />
  );
}
