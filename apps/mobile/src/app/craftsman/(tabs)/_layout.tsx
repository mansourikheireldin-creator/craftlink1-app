import AppTabs from '@/components/app-tabs';
import { CRAFTSMAN_TABS } from '@/components/client-tabs';

/** Craftsman tabs (design: الرئيسية، الطلبات، المحادثات، المزيد). */
export default function CraftsmanTabsLayout() {
  return <AppTabs tabs={CRAFTSMAN_TABS} />;
}
