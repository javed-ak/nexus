import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase, ensureAnonymousUser } from '../lib/supabase';
import type { RealtimeChannel } from '@supabase/supabase-js';

export type ChatType = 'text' | 'video' | 'both';
export type AppState = 'idle' | 'searching' | 'chatting' | 'ended';

export interface Session {
  sessionId: string;
  partnerId: string;
  isInitiator: boolean;
  chatType: ChatType;
}

export function useMatching() {
  const [appState, setAppState] = useState<AppState>('idle');
  const [session, setSession] = useState<Session | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const waitChannelRef = useRef<RealtimeChannel | null>(null);
  const pollTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    ensureAnonymousUser().then(u => setUserId(u.id)).catch(console.error);
    return () => {
      cleanup();
    };
  }, []);

  const cleanup = useCallback(() => {
    if (pollTimerRef.current) clearInterval(pollTimerRef.current);
    if (waitChannelRef.current) {
      supabase.removeChannel(waitChannelRef.current);
      waitChannelRef.current = null;
    }
  }, []);

  const applySession = useCallback((raw: { session_id: string; partner_id: string; is_initiator: boolean }, chatType: ChatType) => {
    cleanup();
    setSession({
      sessionId: raw.session_id,
      partnerId: raw.partner_id,
      isInitiator: raw.is_initiator,
      chatType,
    });
    setAppState('chatting');
  }, [cleanup]);

  const startSearch = useCallback(async (chatType: ChatType) => {
    setAppState('searching');
    setSession(null);

    const user = await ensureAnonymousUser();
    setUserId(user.id);

    // Subscribe to chat_sessions so we get notified when matched as the waiting user
    const ch = supabase
      .channel(`wait:${user.id}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'chat_sessions',
          filter: `user1_id=eq.${user.id}`,
        },
        (payload) => {
          const row = payload.new as { id: string; user2_id: string; chat_type: ChatType };
          applySession(
            { session_id: row.id, partner_id: row.user2_id, is_initiator: false },
            row.chat_type,
          );
        },
      )
      .subscribe();

    waitChannelRef.current = ch;

    // Call the atomic match function
    const { data, error } = await supabase.rpc('find_or_queue', {
      p_user_id: user.id,
      p_chat_type: chatType,
    });

    if (error) {
      console.error('find_or_queue error:', error);
      setAppState('idle');
      cleanup();
      return;
    }

    if (data?.session_id) {
      applySession(data as { session_id: string; partner_id: string; is_initiator: boolean }, chatType);
    }
    // else: waiting, Realtime subscription will fire when matched
  }, [applySession, cleanup]);

  const stopSearch = useCallback(async () => {
    cleanup();
    if (userId) {
      await supabase.from('waiting_queue').delete().eq('user_id', userId);
    }
    setAppState('idle');
    setSession(null);
  }, [cleanup, userId]);

  const endSession = useCallback(async () => {
    cleanup();
    if (session) {
      await supabase
        .from('chat_sessions')
        .update({ ended_at: new Date().toISOString() })
        .eq('id', session.sessionId);
    }
    setAppState('ended');
  }, [cleanup, session]);

  const nextStranger = useCallback(async (chatType: ChatType) => {
    const prev = session;
    cleanup();
    setSession(null);
    if (prev) {
      // mark old session ended in background
      supabase
        .from('chat_sessions')
        .update({ ended_at: new Date().toISOString() })
        .eq('id', prev.sessionId)
        .then(() => {});
    }
    await startSearch(chatType);
  }, [session, cleanup, startSearch]);

  const reset = useCallback(() => {
    setAppState('idle');
    setSession(null);
  }, []);

  return { appState, session, userId, startSearch, stopSearch, endSession, nextStranger, reset };
}
