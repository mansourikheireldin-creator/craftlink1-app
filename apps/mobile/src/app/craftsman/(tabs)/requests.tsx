import { ScrollView } from 'react-native';

import { ClientScreen } from '@/components/directory/client-screen';
import { EmptyState } from '@/components/directory/ui';

/** "الطلبات" — client job posts matching the craftsman arrive in Phase 6. */
export default function CraftsmanRequestsScreen() {
  return (
    <ClientScreen title="الطلبات">
      <ScrollView contentContainerClassName="grow justify-center">
        <EmptyState
          icon={{ ios: 'briefcase', material: 'work' }}
          title="طلبات العملاء ستظهر هنا"
          message="قريباً ستصلك طلبات العملاء في حرفتك وفي البلديات التي تخدمها، ويمكنك إرسال عرضك مباشرة."
        />
      </ScrollView>
    </ClientScreen>
  );
}
