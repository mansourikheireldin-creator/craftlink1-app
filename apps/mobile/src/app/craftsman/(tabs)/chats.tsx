import { ConversationList } from '@/components/chat/conversation-list';

/** "المحادثات" — the craftsman's chats with clients (Phase 7). */
export default function CraftsmanChatsScreen() {
  return <ConversationList emptyMessage="عندما يراسلك عميل أو يقبل عرضك، ستظهر المحادثة هنا." />;
}
