import { Image } from 'expo-image';
import { StatusBar } from 'expo-status-bar';
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GeometricPattern } from '@/components/onboarding/geometric-pattern';
import { Icon } from '@/components/onboarding/icon';
import { colors } from '@/constants/colors';

const MAX_CONTENT_WIDTH = 480;

/**
 * "الخطوة 1 من 6": the right-hand bar is the first step (RTL); the left-hand bar fills from the
 * right as the remaining steps are reached. With two steps this is one bar per step.
 */
function StepProgress({ step, total }: { step: number; total: number }) {
  const label = `الخطوة ${step} من ${total}`;
  const rest = total > 1 ? Math.min(1, Math.max(0, (step - 1) / (total - 1))) : 1;
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: total, now: step }}
      className="mt-3 flex-row-reverse items-center gap-3 px-6">
      <View className="h-[5px] flex-1 rounded-full bg-ob-teal" />
      <Text className="font-tajawal-medium text-[13px] text-ob-text">{label}</Text>
      <View
        className="h-[5px] flex-1 flex-row-reverse overflow-hidden rounded-full"
        style={{ backgroundColor: colors.ob.border }}>
        <View className="h-full rounded-full bg-ob-teal" style={{ width: `${rest * 100}%` }} />
      </View>
    </View>
  );
}

/**
 * Shared shell for the onboarding screens (design/look_for_craftman.png): sand background with
 * faint geometric detail, small Craft logo, optional back button and step progress, scrolling
 * content, and a footer pinned above the keyboard and home indicator.
 */
export function OnboardingScreen({
  step,
  totalSteps = 2,
  onBack,
  footer,
  children,
}: {
  /** 1-based step for the progress bar; omit to hide it. */
  step?: number;
  /** Steps in this flow: 2 for clients, 6 for craftsmen. */
  totalSteps?: number;
  onBack?: () => void;
  footer?: ReactNode;
  children: ReactNode;
}) {
  const insets = useSafeAreaInsets();

  return (
    <View className="flex-1 items-center bg-ob-sand">
      <StatusBar style="dark" />
      <GeometricPattern />

      <View className="w-full flex-1" style={{ maxWidth: MAX_CONTENT_WIDTH, paddingTop: insets.top + 6 }}>
        <View className="h-[64px] items-center justify-center">
          <Image
            source={require('@/assets/images/craft-logo.png')}
            accessibilityLabel="Craft — مهاراتك ... في خدمتك"
            contentFit="contain"
            style={{ width: 50, height: 62 }}
          />
          {onBack ? (
            <Pressable
              onPress={onBack}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="رجوع"
              className="absolute right-3 h-[44px] w-[44px] items-center justify-center rounded-full active:bg-ob-tealSoft">
              {/* In RTL the back direction points right. */}
              <Icon ios="chevron.right" material="arrow_forward_ios" size={20} color={colors.ob.text} />
            </Pressable>
          ) : null}
        </View>

        {step ? <StepProgress step={step} total={totalSteps} /> : null}

        <KeyboardAvoidingView
          className="flex-1"
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView
            className="flex-1"
            contentContainerClassName="grow px-5 pb-6 pt-6"
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}>
            {children}
          </ScrollView>
          {footer ? (
            <View className="gap-2 px-5 pt-2" style={{ paddingBottom: Math.max(insets.bottom, 16) + 4 }}>
              {footer}
            </View>
          ) : null}
        </KeyboardAvoidingView>
      </View>
    </View>
  );
}

/** Screen title + subtitle block, right-aligned. */
export function ScreenHeading({ title, subtitle, center = false }: { title: string; subtitle: string; center?: boolean }) {
  const align = center ? 'text-center' : 'text-right';
  return (
    <View className="mb-6 gap-1">
      <Text accessibilityRole="header" className={`font-tajawal-extrabold text-[26px] leading-[38px] text-ob-text ${align}`}>
        {title}
      </Text>
      <Text className={`font-tajawal text-[15px] leading-[24px] text-ob-muted ${align}`}>{subtitle}</Text>
    </View>
  );
}

/** Inline banner for save / network errors. */
export function ErrorBanner({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <View
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      className="mb-2 flex-row-reverse items-center gap-2 rounded-[12px] bg-ob-dangerSoft px-3 py-2.5">
      <Icon ios="exclamationmark.triangle" material="warning" size={18} color={colors.ob.danger} />
      <Text className="flex-1 text-right font-tajawal-medium text-[13.5px] leading-[20px] text-ob-danger">
        {message}
      </Text>
    </View>
  );
}
