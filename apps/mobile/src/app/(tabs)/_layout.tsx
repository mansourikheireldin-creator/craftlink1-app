import AppTabs from '@/components/app-tabs';
import { CLIENT_TABS } from '@/components/client-tabs';

/** Client tabs (the craftsman app has its own in src/app/craftsman/(tabs)). */
export default function TabsLayout() {
  return <AppTabs tabs={CLIENT_TABS} />;
}
