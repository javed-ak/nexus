import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '../lib/supabase';
import type { RealtimeChannel } from '@supabase/supabase-js';

const ICE_SERVERS = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
];

export type VideoState = 'idle' | 'connecting' | 'connected' | 'failed';

interface UseWebRTCOptions {
  sessionId: string | null;
  isInitiator: boolean;
  enabled: boolean;
  onPartnerLeft?: () => void;
}

export function useWebRTC({ sessionId, isInitiator, enabled, onPartnerLeft }: UseWebRTCOptions) {
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const [videoState, setVideoState] = useState<VideoState>('idle');
  const [permissionDenied, setPermissionDenied] = useState(false);

  const pcRef = useRef<RTCPeerConnection | null>(null);
  const channelRef = useRef<RealtimeChannel | null>(null);
  const pendingCandidates = useRef<RTCIceCandidateInit[]>([]);
  const hasRemoteDesc = useRef(false);

  const destroyPeer = useCallback(() => {
    if (pcRef.current) {
      pcRef.current.close();
      pcRef.current = null;
    }
    pendingCandidates.current = [];
    hasRemoteDesc.current = false;
  }, []);

  const addPendingCandidates = useCallback(async () => {
    if (!pcRef.current) return;
    for (const c of pendingCandidates.current) {
      try { await pcRef.current.addIceCandidate(new RTCIceCandidate(c)); } catch { /* ignore */ }
    }
    pendingCandidates.current = [];
  }, []);

  useEffect(() => {
    if (!enabled || !sessionId) return;

    let cancelled = false;

    async function init() {
      setVideoState('connecting');
      setPermissionDenied(false);

      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      } catch {
        if (!cancelled) setPermissionDenied(true);
        return;
      }

      if (cancelled) { stream.getTracks().forEach(t => t.stop()); return; }
      setLocalStream(stream);

      const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
      pcRef.current = pc;

      stream.getTracks().forEach(t => pc.addTrack(t, stream));

      const remoteMs = new MediaStream();
      setRemoteStream(remoteMs);

      pc.ontrack = (e) => {
        e.streams[0].getTracks().forEach(t => remoteMs.addTrack(t));
        setRemoteStream(new MediaStream(remoteMs.getTracks()));
      };

      pc.oniceconnectionstatechange = () => {
        if (pc.iceConnectionState === 'connected' || pc.iceConnectionState === 'completed') {
          setVideoState('connected');
        } else if (pc.iceConnectionState === 'failed' || pc.iceConnectionState === 'disconnected') {
          setVideoState('failed');
        }
      };

      const channel = supabase.channel(`rtc:${sessionId}`, {
        config: { broadcast: { self: false } },
      });
      channelRef.current = channel;

      channel.on('broadcast', { event: 'offer' }, async ({ payload }) => {
        if (!pcRef.current) return;
        await pcRef.current.setRemoteDescription(new RTCSessionDescription(payload.sdp));
        hasRemoteDesc.current = true;
        await addPendingCandidates();
        const answer = await pcRef.current.createAnswer();
        await pcRef.current.setLocalDescription(answer);
        channel.send({ type: 'broadcast', event: 'answer', payload: { sdp: answer } });
      });

      channel.on('broadcast', { event: 'answer' }, async ({ payload }) => {
        if (!pcRef.current) return;
        await pcRef.current.setRemoteDescription(new RTCSessionDescription(payload.sdp));
        hasRemoteDesc.current = true;
        await addPendingCandidates();
      });

      channel.on('broadcast', { event: 'ice' }, async ({ payload }) => {
        if (!pcRef.current) return;
        if (hasRemoteDesc.current) {
          try { await pcRef.current.addIceCandidate(new RTCIceCandidate(payload.candidate)); } catch { /* ignore */ }
        } else {
          pendingCandidates.current.push(payload.candidate);
        }
      });

      channel.on('broadcast', { event: 'leave' }, () => {
        onPartnerLeft?.();
      });

      pc.onicecandidate = (e) => {
        if (e.candidate) {
          channel.send({ type: 'broadcast', event: 'ice', payload: { candidate: e.candidate } });
        }
      };

      await channel.subscribe(async (status) => {
        if (status === 'SUBSCRIBED' && isInitiator && pcRef.current) {
          const offer = await pcRef.current.createOffer();
          await pcRef.current.setLocalDescription(offer);
          channel.send({ type: 'broadcast', event: 'offer', payload: { sdp: offer } });
        }
      });
    }

    init();

    return () => {
      cancelled = true;
      destroyPeer();
      if (channelRef.current) {
        supabase.removeChannel(channelRef.current);
        channelRef.current = null;
      }
      setLocalStream(prev => { prev?.getTracks().forEach(t => t.stop()); return null; });
      setRemoteStream(null);
      setVideoState('idle');
    };
  }, [enabled, sessionId, isInitiator, addPendingCandidates, destroyPeer, onPartnerLeft]);

  const sendLeave = useCallback(() => {
    channelRef.current?.send({ type: 'broadcast', event: 'leave', payload: {} });
  }, []);

  return { localStream, remoteStream, videoState, permissionDenied, sendLeave };
}
