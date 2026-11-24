import { useState, type ReactNode } from 'react';
import { Platform, Pressable, Text, TextInput, View, type TextInputProps } from 'react-native';

import { Icon } from '@/components/onboarding/icon';
import { colors } from '@/constants/colors';

type IconProps = Parameters<typeof Icon>[0];

/**
 * White field card from the onboarding design: icon on the right, small label above the value,
 * red border, tint and warning icon in the error state, and the message underneath.
 */
export function FieldCard({
  label,
  icon,
  error,
  focused = false,
  onPress,
  accessibilityLabel,
  accessibilityHint,
  children,
}: {
  label: string;
  icon: Pick<IconProps, 'ios' | 'material'>;
  error?: string;
  focused?: boolean;
  /** Makes the whole card a button (e.g. opens the date picker). */
  onPress?: () => void;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  children: ReactNode;
}) {
  const borderColor = error ? colors.ob.danger : focused ? colors.ob.teal : colors.ob.border;
  const body = (
    <View
      className="min-h-[66px] flex-row-reverse items-center gap-3 rounded-[16px] border px-4 py-2.5"
      style={{
        borderColor,
        borderWidth: error || focused ? 1.5 : 1,
        backgroundColor: error ? colors.ob.dangerSoft : colors.ob.card,
        boxShadow: '0px 2px 8px rgba(120, 84, 40, 0.07)',
      }}>
      {error ? (
        <Icon ios="exclamationmark.triangle.fill" material="warning" size={24} color={colors.ob.danger} />
      ) : (
        <Icon {...icon} size={24} />
      )}
      <View className="flex-1 gap-0.5">
        <Text
          className="text-right font-tajawal-medium text-[12.5px]"
          style={{ color: error ? colors.ob.danger : colors.ob.muted }}>
          {label}
        </Text>
        {children}
      </View>
    </View>
  );

  return (
    <View>
      {onPress ? (
        <Pressable
          onPress={onPress}
          accessibilityRole="button"
          accessibilityLabel={accessibilityLabel ?? label}
          accessibilityHint={accessibilityHint}
          className="active:opacity-80">
          {body}
        </Pressable>
      ) : (
        body
      )}
      {error ? (
        <Text
          accessibilityRole="alert"
          accessibilityLiveRegion="polite"
          className="mt-1.5 px-2 text-right font-tajawal-medium text-[13px] leading-[20px] text-ob-danger">
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const inputReset = Platform.select<object>({ web: { outlineStyle: 'none' }, default: {} });

/** Text field inside a FieldCard. */
export function TextFieldCard({
  label,
  icon,
  error,
  ...inputProps
}: Omit<TextInputProps, 'style'> & {
  label: string;
  icon: Pick<IconProps, 'ios' | 'material'>;
  error?: string;
}) {
  const [focused, setFocused] = useState(false);
  return (
    <FieldCard label={label} icon={icon} error={error} focused={focused}>
      <TextInput
        {...inputProps}
        accessibilityLabel={label}
        placeholderTextColor={colors.ob.muted}
        onFocus={(e) => {
          setFocused(true);
          inputProps.onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          inputProps.onBlur?.(e);
        }}
        className="h-[28px] p-0 font-tajawal-bold text-[16px] text-ob-text"
        style={[{ textAlign: 'right', writingDirection: 'rtl' }, inputReset]}
      />
    </FieldCard>
  );
}

/** Phone field: fixed +213 prefix, national digits typed left-to-right. */
export function PhoneFieldCard({
  label,
  value,
  onChangeText,
  onBlur,
  error,
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  onBlur?: () => void;
  error?: string;
}) {
  const [focused, setFocused] = useState(false);
  return (
    <FieldCard label={label} icon={{ ios: 'phone', material: 'call' }} error={error} focused={focused}>
      {/* Numbers read left-to-right even in an RTL layout. */}
      <View className="flex-row items-center self-end" style={{ direction: 'ltr' }}>
        <Text className="font-tajawal-bold text-[16px] text-ob-text">+213</Text>
        <TextInput
          value={value}
          onChangeText={(text) => onChangeText(text.replace(/[^\d\s]/g, ''))}
          onFocus={() => setFocused(true)}
          onBlur={() => {
            setFocused(false);
            onBlur?.();
          }}
          keyboardType="phone-pad"
          textContentType="telephoneNumber"
          autoComplete="tel-national"
          maxLength={14}
          placeholder="555 12 34 56"
          placeholderTextColor={colors.ob.muted}
          accessibilityLabel={`${label}، بعد رمز الدولة +213`}
          className="ml-2 h-[28px] w-[150px] p-0 font-tajawal-bold text-[16px] text-ob-text"
          style={[{ textAlign: 'left', writingDirection: 'ltr' }, inputReset]}
        />
      </View>
    </FieldCard>
  );
}
