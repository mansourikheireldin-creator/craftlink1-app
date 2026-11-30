import { Tabs, TabList, TabSlot, TabTrigger, type TabTriggerSlotProps } from 'expo-router/ui';
import { type AndroidSymbol, SymbolView } from 'expo-symbols';
import { Pressable, type PressableProps, Text, View } from 'react-native';
// View is used for the selected-tab pill below.

import { CLIENT_TABS } from '@/components/client-tabs';
import { colors } from '@/constants/colors';

/**
 * Client bottom tabs on web (native tabs don't exist there). Same tabs and order as the native
 * bar, from client-tabs.ts. Laid out right-to-left: Home sits on the right, as in the design.
 */
export default function AppTabs() {
  return (
    <Tabs>
      <TabSlot style={{ flex: 1 }} />
      {/* TabList and TabTrigger apply their own row layout; explicit styles override it. */}
      <TabList
        style={{
          flexDirection: 'row-reverse',
          justifyContent: 'space-around',
          borderTopWidth: 1,
          borderColor: colors.ob.border,
          backgroundColor: colors.ob.card,
          paddingTop: 6,
          paddingBottom: 8,
        }}>
        {CLIENT_TABS.map((tab) => (
          <TabTrigger key={tab.name} name={tab.name} href={tab.href} asChild>
            <TabButton label={tab.label} icon={tab.md} />
          </TabTrigger>
        ))}
      </TabList>
    </Tabs>
  );
}

function TabButton({ label, icon, isFocused, ...props }: TabTriggerSlotProps & { label: string; icon: AndroidSymbol }) {
  const color = isFocused ? colors.ob.teal : colors.ob.muted;
  return (
    // expo-router/ui types the slot `ref` as a component ref, which RN 0.88's Pressable rejects;
    // the props are forwarded unchanged at runtime.
    <Pressable
      {...(props as PressableProps)}
      accessibilityRole="tab"
      accessibilityState={{ selected: !!isFocused }}
      accessibilityLabel={label}
      style={({ pressed }) => ({
        flex: 1,
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 2,
        paddingVertical: 4,
        opacity: pressed ? 0.7 : 1,
      })}>
      <View className={`items-center justify-center rounded-full px-4 py-1 ${isFocused ? 'bg-ob-tealSoft' : ''}`}>
        <SymbolView name={{ web: icon }} size={22} tintColor={color} />
      </View>
      <Text className={`text-[11.5px] ${isFocused ? 'font-tajawal-bold' : 'font-tajawal-medium'}`} style={{ color }}>
        {label}
      </Text>
    </Pressable>
  );
}
