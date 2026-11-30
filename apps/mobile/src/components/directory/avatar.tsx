import { Image } from 'expo-image';
import { Text, View } from 'react-native';

import { imageUrl } from '@/lib/image-url';

/** Round profile photo from ImageKit, or the person's initials when there's no photo. */
export function Avatar({
  path,
  firstName,
  lastName,
  size,
  radius = size / 2,
}: {
  path: string | null;
  firstName: string;
  lastName: string;
  size: number;
  radius?: number;
}) {
  const uri = imageUrl(path, size, size);
  if (uri) {
    return (
      <Image
        source={{ uri }}
        style={{ width: size, height: size, borderRadius: radius }}
        contentFit="cover"
        transition={150}
        recyclingKey={path ?? undefined}
        accessibilityIgnoresInvertColors
      />
    );
  }
  const initials = `${[...firstName][0] ?? ''}${[...lastName][0] ?? ''}`;
  return (
    <View
      className="items-center justify-center bg-ob-tealSoft"
      style={{ width: size, height: size, borderRadius: radius }}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants">
      <Text className="font-tajawal-bold text-ob-teal" style={{ fontSize: Math.round(size * 0.34) }}>
        {initials}
      </Text>
    </View>
  );
}
