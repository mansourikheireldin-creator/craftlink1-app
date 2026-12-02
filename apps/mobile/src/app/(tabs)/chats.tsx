import { ConversationList } from '@/components/chat/conversation-list';

/** "المحادثات" — the client's chats with craftsmen (Phase 7). */
export default function ClientChatsScreen() {
  return <ConversationList emptyMessage="ابدأ محادثة مع حرفي من ملفه الشخصي أو من عرض قبلته." />;
}
