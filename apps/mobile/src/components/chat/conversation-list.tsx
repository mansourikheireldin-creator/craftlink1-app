import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { Avatar } from '@/components/directory/avatar';
import { ClientScreen } from '@/components/directory/client-screen';
import { EmptyState, LOAD_ERROR, LoadingRow } from '@/components/directory/ui';
import { colors } from '@/constants/colors';
import { chatTime, fetchConversations, LIST_POLL_MS, previewOf, type ConversationSummary } from '@/lib/chat';
import { useLoad } from '@/lib/directory';

function Row({ c }: { c: ConversationSummary }) {
  const [first, ...rest] = c.counterpart.name.split(' ');
  const unread = c.unreadCount > 0;
  return (
    <Pressable
      onPress={() => router.push({ pathname: '/chat/[id]', params: { id: c.id } })}
      accessibilityRole="button"
      accessibilityLabel={`${c.counterpart.name}${unread ? `، ${c.unreadCount} رسائل جديدة` : ''}`}
      className="flex-row-reverse items-center gap-3 px-5 py-3 active:bg-ob-tealSoft">
      <Avatar path={c.counterpart.photoPath} firstName={first ?? '؟'} lastName={rest.join(' ')} size={52} />
      <View className="flex-1 gap-0.5">
        <View className="flex-row-reverse items-center justify-between gap-2">
          <Text className="flex-1 text-right font-tajawal-bold text-[15.5px] text-ob-text" numberOfLines={1}>
            {c.counterpart.name}
          </Text>
          <Text className={`font-tajawal text-[12px] ${unread ? 'text-ob-teal' : 'text-ob-muted'}`}>{chatTime(c.updatedAt)}</Text>
        </View>
        <View className="flex-row-reverse items-center justify-between gap-2">
          <Text
            className={`flex-1 text-right text-[13.5px] ${unread ? 'font-tajawal-bold text-ob-text' : 'font-tajawal text-ob-muted'}`}
            numberOfLines={1}>
            {previewOf(c.lastMessage)}
          </Text>
          {unread ? (
            <View className="min-w-[22px] items-center rounded-full bg-ob-teal px-1.5 py-0.5">
              <Text className="font-tajawal-bold text-[11.5px] text-white">{c.unreadCount > 99 ? '99+' : c.unreadCount}</Text>
            </View>
          ) : null}
        </View>
      </View>
    </Pressable>
  );
}

/** "المحادثات" for both sides; refreshes when shown and every 30 seconds while visible. */
export function ConversationList({ emptyMessage }: { emptyMessage: string }) {
  const [tick, setTick] = useState(0);
  useFocusEffect(
    useCallback(() => {
      setTick((n) => n + 1);
      const timer = setInterval(() => setTick((n) => n + 1), LIST_POLL_MS);
      return () => clearInterval(timer);
    }, []),
  );
  const list = useLoad(`conversations-${tick}`, fetchConversations);

  return (
    <ClientScreen title="المحادثات">
      <ScrollView contentContainerClassName="grow pb-8">
        {list.data && list.data.length > 0 ? (
          list.data.map((c, i) => (
            <View key={c.id}>
              {i ? <View className="mx-5 h-px" style={{ backgroundColor: colors.ob.border }} /> : null}
              <Row c={c} />
            </View>
          ))
        ) : list.loading && !list.data ? (
          <LoadingRow />
        ) : list.error && !list.data ? (
          <EmptyState {...LOAD_ERROR} action={{ label: 'إعادة المحاولة', onPress: list.reload }} />
        ) : (
          <View className="grow justify-center">
            <EmptyState icon={{ ios: 'bubble.left.and.bubble.right', material: 'chat' }} title="لا توجد محادثات بعد" message={emptyMessage} />
          </View>
        )}
      </ScrollView>
    </ClientScreen>
  );
}
