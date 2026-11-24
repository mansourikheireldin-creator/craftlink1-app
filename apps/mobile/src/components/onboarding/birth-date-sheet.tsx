import type { ReactNode } from 'react';
import { Modal, Pressable, Text, View } from 'react-native';
import Animated, { SlideInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PICKER_CONFIRM, PICKER_TITLE } from './birth-date-picker.types';

/**
 * Bottom sheet that hosts the date control on iOS and web (screen 3 of the design): title on
 * the right, teal "تم" on the left. Tapping the dimmed backdrop cancels.
 */
export function BirthDateSheet({
  visible,
  title = PICKER_TITLE,
  onConfirm,
  onCancel,
  children,
}: {
  visible: boolean;
  /** Sheet heading; defaults to "تاريخ الميلاد". Also used by the time and commune pickers. */
  title?: string;
  onConfirm: () => void;
  onCancel: () => void;
  children: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel} statusBarTranslucent>
      <View className="flex-1 justify-end">
        <Pressable
          className="absolute inset-0 bg-black/35"
          onPress={onCancel}
          accessibilityRole="button"
          accessibilityLabel="إغلاق"
        />
        <Animated.View
          entering={SlideInDown.duration(260)}
          accessibilityViewIsModal
          className="w-full self-center rounded-t-[24px] bg-white px-5 pt-4"
          style={{ maxWidth: 480, paddingBottom: Math.max(insets.bottom, 16) }}>
          <View className="mb-2 flex-row-reverse items-center justify-between">
            <Text accessibilityRole="header" className="font-tajawal-extrabold text-[18px] text-ob-text">
              {title}
            </Text>
            <Pressable
              onPress={onConfirm}
              accessibilityRole="button"
              accessibilityLabel={PICKER_CONFIRM}
              className="h-[40px] min-w-[64px] items-center justify-center rounded-[12px] bg-ob-teal px-4 active:opacity-85">
              <Text className="font-tajawal-bold text-[16px] text-white">{PICKER_CONFIRM}</Text>
            </Pressable>
          </View>
          {children}
        </Animated.View>
      </View>
    </Modal>
  );
}
