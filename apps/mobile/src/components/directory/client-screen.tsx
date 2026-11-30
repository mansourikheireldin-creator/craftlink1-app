import { StatusBar } from 'expo-status-bar';
import type { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/onboarding/icon';
import { colors } from '@/constants/colors';

export const CLIENT_MAX_WIDTH = 560;

/**
 * Frame for the client screens: sand background, top safe area, centered column on wide
 * screens, and an optional title bar with a back button (back points right in RTL).
 */
export function ClientScreen({
  title,
  onBack,
  headerLeft,
  children,
}: {
  title?: string;
  onBack?: () => void;
  headerLeft?: ReactNode;
  children: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  return (
    <View className="flex-1 items-center bg-ob-sand">
      <StatusBar style="dark" />
      <View className="w-full flex-1" style={{ maxWidth: CLIENT_MAX_WIDTH, paddingTop: insets.top }}>
        {title || onBack ? (
          <View className="h-[56px] flex-row-reverse items-center gap-2 px-3">
            {onBack ? (
              <Pressable
                onPress={onBack}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="رجوع"
                className="h-[44px] w-[44px] items-center justify-center rounded-full active:bg-ob-tealSoft">
                <Icon ios="chevron.right" material="arrow_forward_ios" size={20} color={colors.ob.text} />
              </Pressable>
            ) : null}
            {title ? (
              <Text accessibilityRole="header" className={`flex-1 text-right font-tajawal-bold text-[20px] text-ob-text ${onBack ? '' : 'px-2'}`}>
                {title}
              </Text>
            ) : (
              <View className="flex-1" />
            )}
            {headerLeft}
          </View>
        ) : null}
        {children}
      </View>
    </View>
  );
}
