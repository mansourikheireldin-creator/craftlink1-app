import * as Sentry from '@sentry/react-native';
import { Image } from 'expo-image';
import { router, type Href } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { Pressable, ScrollView, useWindowDimensions } from 'react-native';

import { bannerTarget, type Banner } from '@/lib/banners';
import { imageUrl } from '@/lib/image-url';

const SIDE_PADDING = 20; // matches the home screen's px-5
const GAP = 12;
/** When there are several banners the next one peeks in, so it's clear the strip scrolls. */
const PEEK = 28;

function open(banner: Banner) {
  const target = bannerTarget(banner.linkUrl);
  if (!target) return;
  if (target.kind === 'app') router.push(target.path as Href);
  else {
    WebBrowser.openBrowserAsync(target.url).catch((err: unknown) =>
      Sentry.captureException(err, { tags: { area: 'banners', action: 'open_link' } }),
    );
  }
}

/** Home-screen banners (2:1 images). Renders nothing when there are none. */
export function BannerStrip({ banners }: { banners: Banner[] }) {
  const { width } = useWindowDimensions();
  if (banners.length === 0) return null;

  const full = width - SIDE_PADDING * 2;
  const cardWidth = banners.length > 1 ? full - PEEK : full;
  const cardHeight = Math.round(cardWidth / 2);

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      snapToInterval={cardWidth + GAP}
      decelerationRate="fast"
      // Bleed to the screen edges so the peeking banner isn't clipped by the page padding.
      style={{ marginHorizontal: -SIDE_PADDING, direction: 'rtl' }}
      contentContainerStyle={{ paddingHorizontal: SIDE_PADDING, gap: GAP }}>
      {banners.map((b) => {
        const link = bannerTarget(b.linkUrl);
        return (
          <Pressable
            key={b.id}
            onPress={() => open(b)}
            disabled={!link}
            accessibilityRole={link ? 'link' : 'image'}
            accessibilityLabel="إعلان"
            className="active:opacity-90">
            <Image
              source={{ uri: imageUrl(b.imagePath, cardWidth, cardHeight) ?? '' }}
              style={{ width: cardWidth, height: cardHeight, borderRadius: 16 }}
              contentFit="cover"
              transition={150}
            />
          </Pressable>
        );
      })}
    </ScrollView>
  );
}
