import { useAuth } from '@clerk/expo';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Linking, Platform, Pressable, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Avatar } from '@/components/directory/avatar';
import { ClientScreen } from '@/components/directory/client-screen';
import { EmptyState, LOAD_ERROR, LoadingRow } from '@/components/directory/ui';
import { Icon } from '@/components/onboarding/icon';
import { colors } from '@/constants/colors';
import {
  CHAT_POLL_MS,
  chatTime,
  fetchConversation,
  MESSAGE_MAX,
  sendMessage,
  type ChatMessage,
  type ConversationSummary,
} from '@/lib/chat';
import { imageUrl } from '@/lib/image-url';
import { describeSaveError } from '@/lib/onboarding/errors';

const IMAGE = 220;
const inputReset = Platform.select<object>({ web: { outlineStyle: 'none' }, default: {} });
const back = () => (router.canGoBack() ? router.back() : router.replace('/'));

/** Adds new messages, keeping order and skipping ones already shown. */
function merge(current: ChatMessage[], incoming: ChatMessage[]): ChatMessage[] {
  const seen = new Set(current.map((m) => m.id));
  const added = incoming.filter((m) => !seen.has(m.id));
  return added.length ? [...current, ...added].sort((a, b) => a.createdAt.localeCompare(b.createdAt)) : current;
}

function Bubble({ m, seen }: { m: ChatMessage; seen: boolean }) {
  const mine = m.mine;
  const openMap = () =>
    Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${m.latitude},${m.longitude}`).catch(() => undefined);
  return (
    // RTL: my messages sit on the right, the other side's on the left.
    <View className={`max-w-[80%] gap-1 ${mine ? 'self-end' : 'self-start'}`}>
      <View
        className={`rounded-[18px] px-3.5 py-2.5 ${mine ? 'rounded-br-[6px] bg-ob-teal' : 'rounded-bl-[6px] border bg-ob-card'}`}
        style={mine ? undefined : { borderColor: colors.ob.border }}>
        {m.kind === 'image' && m.imagePath ? (
          <Image
            source={{ uri: imageUrl(m.imagePath, IMAGE, IMAGE) ?? '' }}
            style={{ width: IMAGE, height: IMAGE, borderRadius: 12 }}
            contentFit="cover"
            accessibilityLabel="صورة"
          />
        ) : m.kind === 'location' ? (
          <Pressable onPress={openMap} accessibilityRole="link" className="flex-row-reverse items-center gap-2">
            <Icon ios="mappin.circle.fill" material="location_on" size={22} color={mine ? '#FFFFFF' : colors.ob.teal} />
            <Text className={`font-tajawal-bold text-[15px] ${mine ? 'text-white' : 'text-ob-teal'}`}>فتح الموقع في الخريطة</Text>
          </Pressable>
        ) : (
          <Text selectable className={`text-right font-tajawal text-[15.5px] leading-[24px] ${mine ? 'text-white' : 'text-ob-text'}`}>
            {m.body}
          </Text>
        )}
      </View>
      <Text className={`px-1 font-tajawal text-[11.5px] text-ob-muted ${mine ? 'text-right' : 'text-left'}`}>
        {chatTime(m.createdAt)}
        {mine ? (seen ? ' · تمت القراءة' : ' · أُرسلت') : ''}
      </Text>
    </View>
  );
}

/** Phase 7: one conversation. Polls every 4 seconds while open; opening it marks messages read. */
export default function ChatScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { getToken } = useAuth();
  const insets = useSafeAreaInsets();
  const [conversation, setConversation] = useState<ConversationSummary | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loadError, setLoadError] = useState<unknown>(null);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  /** Newest message time seen, for `?after=` polling. */
  const last = useRef<string | undefined>(undefined);

  useEffect(() => {
    if (!id) return;
    let alive = true;
    const poll = async () => {
      try {
        const res = await fetchConversation(await getToken(), id, last.current);
        if (!alive) return;
        setConversation(res.conversation);
        setLoadError(null);
        if (res.messages.length) {
          setMessages((current) => merge(current, res.messages));
          last.current = res.messages[res.messages.length - 1].createdAt;
        }
      } catch (err) {
        if (alive) setLoadError(err);
      }
    };
    void poll();
    const timer = setInterval(poll, CHAT_POLL_MS);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [id, getToken]);

  const send = async () => {
    const body = draft.trim();
    if (!id || !body || sending) return;
    setSending(true);
    setSendError(null);
    try {
      const message = await sendMessage(await getToken(), id, { kind: 'text', body });
      setMessages((current) => merge(current, [message]));
      if (!last.current || message.createdAt > last.current) last.current = message.createdAt;
      setDraft('');
    } catch (err) {
      setSendError(describeSaveError(err, 'send_message'));
    } finally {
      setSending(false);
    }
  };

  const c = conversation?.counterpart;
  const [first, ...rest] = (c?.name ?? '').split(' ');
  const readUpTo = conversation?.readUpTo ?? null;

  if (!conversation) {
    return (
      <ClientScreen title="محادثة" onBack={back}>
        {loadError ? <EmptyState {...LOAD_ERROR} action={{ label: 'رجوع', onPress: back }} /> : <LoadingRow />}
      </ClientScreen>
    );
  }

  return (
    <ClientScreen title={c?.name ?? 'محادثة'} onBack={back}>
      <KeyboardAvoidingView className="flex-1" behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {c?.craftsmanId ? (
          <Pressable
            onPress={() => router.push({ pathname: '/craftsmen/[id]', params: { id: c.craftsmanId! } })}
            accessibilityRole="link"
            className="flex-row-reverse items-center gap-3 border-b px-5 py-2.5 active:bg-ob-tealSoft"
            style={{ borderColor: colors.ob.border }}>
            <Avatar path={c.photoPath} firstName={first || '؟'} lastName={rest.join(' ')} size={36} />
            <Text className="flex-1 text-right font-tajawal-medium text-[13.5px] text-ob-teal">
              {c.craftAr ? `${c.craftAr} · ` : ''}عرض الملف
            </Text>
          </Pressable>
        ) : null}

        <FlatList
          data={[...messages].reverse()}
          inverted
          keyExtractor={(m) => m.id}
          contentContainerClassName="gap-2.5 px-4 py-4"
          keyboardShouldPersistTaps="handled"
          renderItem={({ item }) => <Bubble m={item} seen={item.mine && !!readUpTo && item.createdAt <= readUpTo} />}
          ListEmptyComponent={
            <Text className="py-10 text-center font-tajawal text-[14px] text-ob-muted" style={{ transform: [{ scaleY: -1 }] }}>
              اكتب أول رسالة
            </Text>
          }
        />

        {sendError ? <Text className="px-5 pb-1 text-right font-tajawal-medium text-[13px] text-ob-danger">{sendError}</Text> : null}
        <View
          className="flex-row-reverse items-end gap-2 border-t bg-ob-card px-3 pt-2"
          style={{ borderColor: colors.ob.border, paddingBottom: Math.max(insets.bottom, 10) }}>
          <TextInput
            value={draft}
            onChangeText={setDraft}
            multiline
            maxLength={MESSAGE_MAX}
            placeholder="اكتب رسالة…"
            placeholderTextColor={colors.ob.muted}
            accessibilityLabel="الرسالة"
            className="max-h-[120px] min-h-[44px] flex-1 rounded-[22px] bg-ob-sand px-4 py-2.5 text-right font-tajawal text-[15.5px] text-ob-text"
            style={inputReset}
          />
          <Pressable
            onPress={send}
            disabled={!draft.trim() || sending}
            accessibilityRole="button"
            accessibilityLabel="إرسال"
            className={`h-[44px] w-[44px] items-center justify-center rounded-full bg-ob-teal active:opacity-80 ${!draft.trim() || sending ? 'opacity-50' : ''}`}>
            <Icon ios="paperplane.fill" material="send" size={20} color="#FFFFFF" />
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </ClientScreen>
  );
}
