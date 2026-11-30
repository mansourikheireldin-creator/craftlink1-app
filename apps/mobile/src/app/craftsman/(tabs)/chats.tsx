import { ScrollView } from 'react-native';

import { ClientScreen } from '@/components/directory/client-screen';
import { EmptyState } from '@/components/directory/ui';

/** "المحادثات" — chat arrives in Phase 7. */
export default function CraftsmanChatsScreen() {
  return (
    <ClientScreen title="المحادثات">
      <ScrollView contentContainerClassName="grow justify-center">
        <EmptyState
          icon={{ ios: 'bubble.left.and.bubble.right', material: 'chat' }}
          title="لا توجد محادثات بعد"
          message="عندما يتواصل معك العملاء ستظهر محادثاتك هنا."
        />
      </ScrollView>
    </ClientScreen>
  );
}
