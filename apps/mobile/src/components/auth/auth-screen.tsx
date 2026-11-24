import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import type { ReactNode } from 'react';
import { ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors } from '@/constants/colors';

const BACKGROUND = require('@/assets/images/auth-bg.jpg');
const BACKGROUND_ASPECT = 1866 / 841; // height / width of auth-bg.jpg
const MAX_CONTENT_WIDTH = 480;
const CARD_INSET = 18;
/** Bottom band of the card where the skyline + wave artwork shows through. */
const ARTWORK_BAND = 150;
const ARTWORK_FADE = 110;
/** Lifts the photo so the craftsman and coastline sit where the reference places them. */
const BACKGROUND_SHIFT = 25;
/** Space under the last line of the card that holds the skyline (matches the reference at 0 inset). */
const CARD_BOTTOM_SPACE = 85;
/** Warm grey that mutes the sky toward the reference's hazy, desaturated look. */
const HAZE = '#D9D0C5';

/**
 * Shared shell for the auth screens (design/auth-ui-design.png): photo background, Craft logo,
 * and the cream card that carries a title, subtitle and the screen's form.
 */
export function AuthScreen({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const contentWidth = Math.min(width, MAX_CONTENT_WIDTH);
  const cardWidth = contentWidth - CARD_INSET * 2;

  return (
    <View className="flex-1 bg-brand-cream">
      <StatusBar style="light" />
      <Image
        source={BACKGROUND}
        contentFit="cover"
        contentPosition="top"
        style={{
          position: 'absolute',
          top: -BACKGROUND_SHIFT,
          left: 0,
          right: 0,
          bottom: 0,
        }}
      />
      {/* Misty cream wash: soft over the photo, solid behind the card's sides. */}
      <LinearGradient
        colors={[
          `${HAZE}66`,
          `${HAZE}52`,
          `${colors.brand.cream}70`,
          `${colors.brand.cream}E0`,
          colors.brand.cream,
        ]}
        locations={[0, 0.3, 0.42, 0.52, 0.62]}
        style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}
      />

      <ScrollView
        bounces={false}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        showsVerticalScrollIndicator={false}
        contentContainerClassName="grow items-center">
        <View
          className="flex-1 justify-end"
          style={{ width: contentWidth, paddingTop: insets.top + 16 }}>
          {/* Logo sits right of center, between the craftsman and the coastline, on a soft mist. */}
          <View style={{ alignSelf: 'center', left: '9.5%', marginBottom: 19 }}>
            <Image
              source={require('@/assets/images/auth-logo-halo.png')}
              style={{
                position: 'absolute',
                top: -60,
                left: -75,
                width: 263,
                height: 260,
              }}
            />
            <Image
              source={require('@/assets/images/craft-logo.png')}
              accessibilityLabel="Craft — مهاراتك ... في خدمتك"
              contentFit="contain"
              style={{ width: 113, height: 141 }}
            />
          </View>
        </View>

        <View
          className="rounded-t-[22px]"
          style={{
            width: cardWidth,
            boxShadow: '0px -2px 14px rgba(90, 60, 30, 0.10)',
          }}>
          <View className="overflow-hidden rounded-t-[22px]">
            {/* Card surface: the bottom of the same artwork, cream-washed except the skyline band. */}
            <Image
              source={BACKGROUND}
              contentFit="cover"
              style={{
                position: 'absolute',
                left: 0,
                bottom: 0,
                width: cardWidth,
                height: cardWidth * BACKGROUND_ASPECT,
              }}
            />
            <View className="absolute inset-x-0 top-0" style={{ bottom: ARTWORK_BAND }}>
              <View className="flex-1 bg-brand-cream" />
              <LinearGradient
                colors={[colors.brand.cream, `${colors.brand.cream}00`]}
                style={{
                  position: 'absolute',
                  left: 0,
                  right: 0,
                  bottom: -ARTWORK_FADE,
                  height: ARTWORK_FADE,
                }}
              />
            </View>

            <View
              className="px-[15px] pt-[14px]"
              style={{
                paddingBottom: Math.max(CARD_BOTTOM_SPACE, insets.bottom + 56),
              }}>
              <Text
                accessibilityRole="header"
                className="pr-1 text-right font-tajawal-extrabold text-[21px] leading-[32px] text-ink">
                {title}
              </Text>
              <Text className="pr-1 text-right font-tajawal text-[15px] leading-[24px] text-ink">
                {subtitle}
              </Text>
              {children}
            </View>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}
