import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '../lib/supabase';
import type { RealtimeChannel } from '@supabase/supabase-js';

export interface Message {
  id: string;
  text: string;
  fromMe: boolean;
  ts: number;
}

export function useTextChat(sessionId: string | null, userId: string | null, onPartnerLeft?: () => void) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [isTyping, setIsTyping] = useState(false);
  const channelRef = useRef<RealtimeChannel | null>(null);
  const typingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!sessionId) {
      setMessages([]);
      return;
    }

    const channel = supabase.channel(`chat:${sessionId}`, {
      config: { broadcast: { self: false } },
    });
    channelRef.current = channel;

    channel.on('broadcast', { event: 'message' }, ({ payload }) => {
      setMessages(prev => [...prev, {
        id: payload.id,
        text: payload.text,
        fromMe: false,
        ts: payload.ts,
      }]);
    });

    channel.on('broadcast', { event: 'typing' }, () => {
      setIsTyping(true);
      if (typingTimer.current) clearTimeout(typingTimer.current);
      typingTimer.current = setTimeout(() => setIsTyping(false), 2000);
    });

    channel.on('broadcast', { event: 'leave' }, () => {
      onPartnerLeft?.();
    });

    channel.subscribe();

    return () => {
      supabase.removeChannel(channel);
      channelRef.current = null;
      setMessages([]);
      setIsTyping(false);
    };
  }, [sessionId, onPartnerLeft]);

  const sendMessage = useCallback((text: string) => {
    if (!channelRef.current || !text.trim()) return;
    const msg: Message = {
      id: crypto.randomUUID(),
      text: text.trim(),
      fromMe: true,
      ts: Date.now(),
    };
    setMessages(prev => [...prev, msg]);
    channelRef.current.send({
      type: 'broadcast',
      event: 'message',
      payload: { id: msg.id, text: msg.text, ts: msg.ts, senderId: userId },
    });
  }, [userId]);

  const sendTyping = useCallback(() => {
    channelRef.current?.send({ type: 'broadcast', event: 'typing', payload: {} });
  }, []);

  const sendLeave = useCallback(() => {
    channelRef.current?.send({ type: 'broadcast', event: 'leave', payload: {} });
  }, []);

  return { messages, isTyping, sendMessage, sendTyping, sendLeave };
}
