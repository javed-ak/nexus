import { useCallback, useState } from 'react';
import { SkipForward, PhoneOff, Zap, Users } from 'lucide-react';
import { VideoPanel } from './VideoPanel';
import { TextPanel } from './TextPanel';
import { useWebRTC } from '../hooks/useWebRTC';
import { useTextChat } from '../hooks/useTextChat';
import type { Session } from '../hooks/useMatching';

interface Props {
  session: Session;
  userId: string;
  isSearching: boolean;
  onNext: () => void;
  onStop: () => void;
}

export function ChatRoom({ session, userId, isSearching, onNext, onStop }: Props) {
  const [partnerLeft, setPartnerLeft] = useState(false);

  const handlePartnerLeft = useCallback(() => {
    setPartnerLeft(true);
  }, []);

  const hasVideo = session.chatType === 'video' || session.chatType === 'both';
  const hasText = session.chatType === 'text' || session.chatType === 'both';

  const { localStream, remoteStream, videoState, permissionDenied, sendLeave: sendVideoLeave } = useWebRTC({
    sessionId: isSearching ? null : session.sessionId,
    isInitiator: session.isInitiator,
    enabled: hasVideo && !isSearching,
    onPartnerLeft: handlePartnerLeft,
  });

  const { messages, isTyping, sendMessage, sendTyping, sendLeave: sendTextLeave } = useTextChat(
    isSearching ? null : session.sessionId,
    userId,
    handlePartnerLeft,
  );

  const handleNext = () => {
    sendVideoLeave();
    sendTextLeave();
    setPartnerLeft(false);
    onNext();
  };

  const handleStop = () => {
    sendVideoLeave();
    sendTextLeave();
    onStop();
  };

  return (
    <div className="h-screen bg-[#080808] flex flex-col overflow-hidden">
      {/* Topbar */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-white/5 flex-shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-teal-500 flex items-center justify-center">
            <Zap size={13} className="text-white" fill="white" />
          </div>
          <span className="text-white font-semibold tracking-tight">Nexus</span>
        </div>

        <div className="flex items-center gap-2">
          {isSearching ? (
            <div className="flex items-center gap-1.5 text-xs text-teal-400 bg-teal-500/10 px-3 py-1.5 rounded-full border border-teal-500/20">
              <span className="w-1.5 h-1.5 rounded-full bg-teal-400 animate-pulse" />
              Finding stranger...
            </div>
          ) : partnerLeft ? (
            <div className="flex items-center gap-1.5 text-xs text-amber-400 bg-amber-500/10 px-3 py-1.5 rounded-full border border-amber-500/20">
              <Users size={11} />
              Stranger left
            </div>
          ) : (
            <div className="flex items-center gap-1.5 text-xs text-teal-400 bg-teal-500/10 px-3 py-1.5 rounded-full border border-teal-500/20">
              <span className="w-1.5 h-1.5 rounded-full bg-teal-400" />
              Connected
            </div>
          )}
        </div>

        <div className="flex gap-2">
          <button
            onClick={handleNext}
            className="flex items-center gap-1.5 text-xs font-medium bg-teal-500/15 hover:bg-teal-500/25 text-teal-400 px-3 py-1.5 rounded-lg border border-teal-500/20 transition-all active:scale-95"
          >
            <SkipForward size={13} />
            Next
          </button>
          <button
            onClick={handleStop}
            className="flex items-center gap-1.5 text-xs font-medium bg-red-500/10 hover:bg-red-500/20 text-red-400 px-3 py-1.5 rounded-lg border border-red-500/20 transition-all active:scale-95"
          >
            <PhoneOff size={13} />
            Stop
          </button>
        </div>
      </div>

      {/* Chat area */}
      <div className="flex-1 min-h-0 flex overflow-hidden">
        {/* Text only */}
        {!hasVideo && (
          <TextPanel
            messages={messages}
            isTyping={isTyping}
            onSend={sendMessage}
            onTyping={sendTyping}
            disabled={isSearching || partnerLeft}
          />
        )}

        {/* Video only */}
        {hasVideo && !hasText && (
          <VideoPanel
            localStream={localStream}
            remoteStream={remoteStream}
            videoState={videoState}
            permissionDenied={permissionDenied}
            isSearching={isSearching}
          />
        )}

        {/* Both: video left, text right */}
        {hasVideo && hasText && (
          <>
            <div className="flex-1 min-w-0">
              <VideoPanel
                localStream={localStream}
                remoteStream={remoteStream}
                videoState={videoState}
                permissionDenied={permissionDenied}
                isSearching={isSearching}
              />
            </div>
            <div className="w-80 flex-shrink-0 border-l border-white/5 flex flex-col">
              <TextPanel
                messages={messages}
                isTyping={isTyping}
                onSend={sendMessage}
                onTyping={sendTyping}
                disabled={isSearching || partnerLeft}
                compact
              />
            </div>
          </>
        )}
      </div>

      {/* Partner left overlay - prompt to go next */}
      {partnerLeft && !isSearching && (
        <div className="absolute inset-0 bg-black/50 flex items-center justify-center backdrop-blur-sm z-10" onClick={handleNext}>
          <div className="bg-zinc-900 border border-white/10 rounded-2xl p-8 text-center max-w-sm mx-4 shadow-2xl" onClick={e => e.stopPropagation()}>
            <div className="w-12 h-12 rounded-full bg-amber-500/15 flex items-center justify-center mx-auto mb-4">
              <Users size={22} className="text-amber-400" />
            </div>
            <h3 className="text-white font-semibold text-lg mb-2">Stranger left the chat</h3>
            <p className="text-zinc-400 text-sm mb-6">Click Next to find a new stranger or Stop to exit.</p>
            <div className="flex gap-3">
              <button
                onClick={handleNext}
                className="flex-1 py-2.5 rounded-xl bg-teal-500 hover:bg-teal-400 text-white text-sm font-medium transition-all"
              >
                Next stranger
              </button>
              <button
                onClick={handleStop}
                className="flex-1 py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-sm font-medium transition-all"
              >
                Stop
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
