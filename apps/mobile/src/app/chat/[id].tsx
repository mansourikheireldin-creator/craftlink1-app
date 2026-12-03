import { useAuth } from '@clerk/expo';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Avatar } from '@/components/directory/avatar';
import { ClientScreen } from '@/components/directory/client-screen';
import { EmptyState, LOAD_ERROR, LoadingRow } from '@/components/directory/ui';
import { Icon } from '@/components/onboarding/icon';
import { HomeVisitNotice } from '@/components/safety/home-visit-notice';
import { colors } from '@/constants/colors';
import {
  CHAT_POLL_MS,
  chatTime,
  fetchConversation,
  MESSAGE_MAX,
  sendMessage,
  type ChatMessage,
  type ConversationSummary,
  type MessageInput,
} from '@/lib/chat';
import { imageUrl } from '@/lib/image-url';
import { describeSaveError } from '@/lib/onboarding/errors';
import { blockUser } from '@/lib/safety';
import { reportUploadFailure, uploadImages, UploadError, withDevCode } from '@/lib/uploads';

const IMAGE = 220;
const UPLOAD_FAILED = 'تعذّر رفع الصورة. تحقّق من اتصالك وحاول مرة أخرى.';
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
  const [attachOpen, setAttachOpen] = useState(false);
  /** The safety reminder shows before a location is shared. */
  const [confirmLocation, setConfirmLocation] = useState(false);
  const [confirmBlock, setConfirmBlock] = useState(false);
  const [blockedNow, setBlockedNow] = useState(false);

  const block = async () => {
    if (!id) return;
    try {
      await blockUser(await getToken(), { conversationId: id });
      setBlockedNow(true);
      setConfirmBlock(false);
    } catch (err) {
      setSendError(describeSaveError(err, 'block'));
    }
  };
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

  /** Builds the message (uploading a photo or reading the location first), sends it and shows it. */
  const deliver = async (build: (token: string | null) => Promise<MessageInput | null>, onSent?: () => void) => {
    if (!id || sending) return;
    setSending(true);
    setSendError(null);
    setAttachOpen(false);
    try {
      const token = await getToken();
      const input = await build(token);
      if (!input) return;
      const message = await sendMessage(token, id, input);
      setMessages((current) => merge(current, [message]));
      if (!last.current || message.createdAt > last.current) last.current = message.createdAt;
      onSent?.();
    } catch (err) {
      if (err instanceof UploadError) setSendError(withDevCode(UPLOAD_FAILED, reportUploadFailure(err, 'chat')));
      else setSendError(describeSaveError(err, 'send_message'));
    } finally {
      setSending(false);
    }
  };

  const send = () => {
    const body = draft.trim();
    if (body) void deliver(async () => ({ kind: 'text', body }), () => setDraft(''));
  };

  const sendPhoto = () =>
    deliver(async (token) => {
      const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });
      if (picked.canceled || !picked.assets[0]) return null;
      const [image] = await uploadImages(token, [picked.assets[0].uri]);
      return { kind: 'image', image };
    });

  const sendLocation = () =>
    deliver(async () => {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (permission.status !== 'granted') {
        setSendError('اسمح للتطبيق بالوصول إلى موقعك لمشاركته.');
        return null;
      }
      const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      return { kind: 'location', latitude: position.coords.latitude, longitude: position.coords.longitude };
    });

  const c = conversation?.counterpart;
  const [first, ...rest] = (c?.name ?? '').split(' ');
  const readUpTo = conversation?.readUpTo ?? null;
  const blocked = blockedNow || conversation?.blocked === true;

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

        <View className="flex-row-reverse items-center justify-end gap-5 px-5 py-2">
          {confirmBlock ? (
            <>
              <Text className="flex-1 text-right font-tajawal-medium text-[13px] text-ob-text">حظر هذا الشخص؟ لن يتمكن أحدكما من مراسلة الآخر.</Text>
              <Pressable onPress={block} accessibilityRole="button" hitSlop={8}>
                <Text className="font-tajawal-bold text-[13.5px] text-ob-danger">حظر</Text>
              </Pressable>
              <Pressable onPress={() => setConfirmBlock(false)} accessibilityRole="button" hitSlop={8}>
                <Text className="font-tajawal-bold text-[13.5px] text-ob-muted">إلغاء</Text>
              </Pressable>
            </>
          ) : (
            <>
              <Pressable
                onPress={() => router.push({ pathname: '/report', params: { type: 'user', id: id! } })}
                accessibilityRole="button"
                hitSlop={8}>
                <Text className="font-tajawal-bold text-[13px] text-ob-muted">إبلاغ</Text>
              </Pressable>
              {!blocked ? (
                <Pressable onPress={() => setConfirmBlock(true)} accessibilityRole="button" hitSlop={8}>
                  <Text className="font-tajawal-bold text-[13px] text-ob-danger">حظر</Text>
                </Pressable>
              ) : null}
            </>
          )}
        </View>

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
        {blocked ? (
          <View
            className="items-center border-t bg-ob-card px-5 pt-3"
            style={{ borderColor: colors.ob.border, paddingBottom: Math.max(insets.bottom, 12) }}>
            <Text className="text-center font-tajawal-medium text-[14px] text-ob-muted">
              لا يمكن المراسلة في هذه المحادثة. يمكنك إلغاء الحظر من «الخصوصية والأمان».
            </Text>
          </View>
        ) : null}
        {!blocked && attachOpen && confirmLocation ? (
          <View className="border-t bg-ob-card px-4 py-3" style={{ borderColor: colors.ob.border }}>
            <HomeVisitNotice
              variant="location"
              confirmLabel="مشاركة موقعي"
              busy={sending}
              onConfirm={() => {
                setConfirmLocation(false);
                void sendLocation();
              }}
              onCancel={() => setConfirmLocation(false)}
            />
          </View>
        ) : null}
        {!blocked && attachOpen && !confirmLocation ? (
          <View className="flex-row-reverse gap-3 border-t bg-ob-card px-4 py-3" style={{ borderColor: colors.ob.border }}>
            <Pressable
              onPress={sendPhoto}
              disabled={sending}
              accessibilityRole="button"
              className="flex-1 flex-row-reverse items-center justify-center gap-2 rounded-[12px] bg-ob-tealSoft py-3 active:opacity-80">
              <Icon ios="photo" material="image" size={20} />
              <Text className="font-tajawal-bold text-[14.5px] text-ob-teal">صورة</Text>
            </Pressable>
            <Pressable
              onPress={() => setConfirmLocation(true)}
              disabled={sending}
              accessibilityRole="button"
              className="flex-1 flex-row-reverse items-center justify-center gap-2 rounded-[12px] bg-ob-tealSoft py-3 active:opacity-80">
              <Icon ios="location.fill" material="my_location" size={20} />
              <Text className="font-tajawal-bold text-[14.5px] text-ob-teal">موقعي</Text>
            </Pressable>
          </View>
        ) : null}
        {blocked ? null : (
        <View
          className="flex-row-reverse items-end gap-2 border-t bg-ob-card px-3 pt-2"
          style={{ borderColor: colors.ob.border, paddingBottom: Math.max(insets.bottom, 10) }}>
          <Pressable
            onPress={() => {
              setAttachOpen((open) => !open);
              setConfirmLocation(false);
            }}
            disabled={sending}
            accessibilityRole="button"
            accessibilityLabel="إرفاق صورة أو موقع"
            accessibilityState={{ expanded: attachOpen }}
            className="h-[44px] w-[44px] items-center justify-center rounded-full active:bg-ob-tealSoft">
            {sending && !draft.trim() ? (
              <ActivityIndicator color={colors.ob.teal} />
            ) : (
              <Icon ios={attachOpen ? 'xmark' : 'plus'} material={attachOpen ? 'close' : 'add'} size={24} />
            )}
          </Pressable>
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
        )}
      </KeyboardAvoidingView>
    </ClientScreen>
  );
}
