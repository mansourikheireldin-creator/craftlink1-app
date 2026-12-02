import { useAuth } from '@clerk/expo';
import { router } from 'expo-router';
import { useState } from 'react';

import { ApiRequestError } from '@/lib/api';
import { openConversation } from '@/lib/chat';
import { describeSaveError } from '@/lib/onboarding/errors';

/** Opens (or reopens) the client's chat with a craftsman and navigates to it. */
export function useStartChat() {
  const { getToken } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const start = async (craftsmanId: string, jobId?: string) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const id = await openConversation(await getToken(), craftsmanId, jobId);
      router.push({ pathname: '/chat/[id]', params: { id } });
    } catch (err) {
      setError(
        err instanceof ApiRequestError && err.code === 'client_mode_required'
          ? 'بدّل إلى وضع العميل لمراسلة الحرفيين.'
          : describeSaveError(err, 'start_chat'),
      );
    } finally {
      setBusy(false);
    }
  };

  return { start, busy, error };
}
