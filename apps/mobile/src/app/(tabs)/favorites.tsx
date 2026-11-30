import { ScrollView } from 'react-native';

import { ClientScreen } from '@/components/directory/client-screen';
import { EmptyState } from '@/components/directory/ui';

/** "المفضلة" — saving craftsmen comes in a later phase. */
export default function FavoritesScreen() {
  return (
    <ClientScreen title="المفضلة">
      <ScrollView contentContainerClassName="grow justify-center">
        <EmptyState
          icon={{ ios: 'heart', material: 'favorite' }}
          title="لا توجد مفضلة بعد"
          message="قريباً ستتمكن من حفظ الحرفيين الذين يعجبونك للعودة إليهم بسرعة."
        />
      </ScrollView>
    </ClientScreen>
  );
}
