import { NativeTabs } from 'expo-router/native-tabs';

import type { AppTab } from '@/components/client-tabs';
import { colors } from '@/constants/colors';

/** Bottom tabs (client or craftsman): native tab bar (UITabBar / Material bottom navigation). */
export default function AppTabs({ tabs }: { tabs: readonly AppTab[] }) {
  return (
    <NativeTabs
      backgroundColor={colors.ob.card}
      indicatorColor={colors.ob.tealSoft}
      iconColor={{ default: colors.ob.muted, selected: colors.ob.teal }}
      labelStyle={{
        default: { color: colors.ob.muted, fontFamily: 'Tajawal_500Medium' },
        selected: { color: colors.ob.teal, fontFamily: 'Tajawal_700Bold' },
      }}>
      {tabs.map((tab) => (
        <NativeTabs.Trigger key={tab.name} name={tab.name}>
          <NativeTabs.Trigger.Label>{tab.label}</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon sf={tab.sf} md={tab.md} />
        </NativeTabs.Trigger>
      ))}
    </NativeTabs>
  );
}
