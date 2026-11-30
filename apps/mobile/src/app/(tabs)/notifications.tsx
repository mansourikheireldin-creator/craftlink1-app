import { ScrollView } from 'react-native';

import { ClientScreen } from '@/components/directory/client-screen';
import { EmptyState } from '@/components/directory/ui';

/** "الإشعارات" — push notifications arrive with jobs and chat (Phases 6–7). */
export default function NotificationsScreen() {
  return (
    <ClientScreen title="الإشعارات">
      <ScrollView contentContainerClassName="grow justify-center">
        <EmptyState
          icon={{ ios: 'bell', material: 'notifications' }}
          title="لا توجد إشعارات"
          message="ستصلك هنا العروض الجديدة والرسائل من الحرفيين."
        />
      </ScrollView>
    </ClientScreen>
  );
}
