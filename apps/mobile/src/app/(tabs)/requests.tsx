import { ScrollView } from 'react-native';

import { ClientScreen } from '@/components/directory/client-screen';
import { EmptyState } from '@/components/directory/ui';

/** "طلباتي" — job posts and offers arrive in Phase 6. */
export default function RequestsScreen() {
  return (
    <ClientScreen title="طلباتي">
      <ScrollView contentContainerClassName="grow justify-center">
        <EmptyState
          icon={{ ios: 'doc.text', material: 'assignment' }}
          title="طلباتك ستظهر هنا"
          message="قريباً ستتمكن من نشر طلب خدمة وتلقّي عروض الحرفيين ومتابعتها من هنا."
        />
      </ScrollView>
    </ClientScreen>
  );
}
