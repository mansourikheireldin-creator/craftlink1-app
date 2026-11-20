import { MaterialSymbols_400Regular_Filled } from '@expo-google-fonts/material-symbols/400Regular_Filled';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { useState } from 'react';
import { Platform, Pressable, Text, TextInput, View, type TextInputProps } from 'react-native';

import { colors } from '@/constants/colors';

/** Material Symbols "Filled" face, so Android/web icons are solid like the SF Symbols on iOS. */
const filledWeight = {
  ios: 'medium',
  android: {
    name: 'MaterialSymbols_400Regular_Filled',
    font: MaterialSymbols_400Regular_Filled,
  },
} as const;

type AuthTextFieldProps = Omit<TextInputProps, 'secureTextEntry' | 'style'> & {
  icon: SymbolViewProps['name'];
  /** Renders a show/hide toggle and masks the value by default. */
  secure?: boolean;
  /** Field-level error shown under the input. */
  error?: string;
};

export function AuthTextField({ icon, secure = false, error, ...inputProps }: AuthTextFieldProps) {
  const [hidden, setHidden] = useState(secure);
  const [focused, setFocused] = useState(false);

  return (
    <View>
      <View
        className="h-[49px] flex-row-reverse items-center rounded-[15px] border bg-field pl-[15px] pr-[13px]"
        style={{
          borderColor: error ? colors.danger : focused ? colors.brand.teal : colors.field.border,
          boxShadow: '0px 1.5px 3px rgba(60, 40, 20, 0.08)',
        }}>
        <SymbolView name={icon} weight={filledWeight} size={25} tintColor={colors.brand.teal} />

        <TextInput
          {...inputProps}
          onFocus={(event) => {
            setFocused(true);
            inputProps.onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            inputProps.onBlur?.(event);
          }}
          secureTextEntry={hidden}
          placeholderTextColor={colors.muted}
          className="ml-2 mr-[18px] h-full flex-1 font-tajawal text-[14.5px] text-ink"
          style={[
            { textAlign: 'right', writingDirection: 'rtl' },
            // Drop the browser focus ring on web; the field border shows focus instead.
            Platform.select<object>({ web: { outlineStyle: 'none' }, default: {} }),
          ]}
        />

        {secure ? (
          <Pressable
            onPress={() => setHidden((value) => !value)}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={hidden ? 'إظهار كلمة المرور' : 'إخفاء كلمة المرور'}>
            <SymbolView
              name={
                hidden
                  ? {
                      ios: 'eye.slash',
                      android: 'visibility_off',
                      web: 'visibility_off',
                    }
                  : { ios: 'eye', android: 'visibility', web: 'visibility' }
              }
              size={21}
              tintColor={colors.brand.teal}
            />
          </Pressable>
        ) : null}
      </View>
      {error ? (
        <Text
          accessibilityLiveRegion="polite"
          className="mt-1 pr-2 text-right font-tajawal text-[12.5px] leading-[18px] text-danger">
          {error}
        </Text>
      ) : null}
    </View>
  );
}
