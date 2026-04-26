import { useEffect, useRef } from 'react';
import { VideoOff, Wifi, WifiOff, Loader } from 'lucide-react';
import type { VideoState } from '../hooks/useWebRTC';

interface Props {
  localStream: MediaStream | null;
  remoteStream: MediaStream | null;
  videoState: VideoState;
  permissionDenied: boolean;
  isSearching?: boolean;
}

function VideoEl({ stream, muted, className }: { stream: MediaStream | null; muted?: boolean; className?: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.srcObject = stream;
  }, [stream]);
  return (
    <video
      ref={ref}
      autoPlay
      playsInline
      muted={muted}
      className={className}
    />
  );
}

export function VideoPanel({ localStream, remoteStream, videoState, permissionDenied, isSearching }: Props) {
  return (
    <div className="relative flex-1 bg-zinc-950 overflow-hidden">
      {/* Remote video - fills panel */}
      {remoteStream ? (
        <VideoEl
          stream={remoteStream}
          className="w-full h-full object-cover"
        />
      ) : (
        <div className="w-full h-full flex flex-col items-center justify-center text-zinc-600">
          {permissionDenied ? (
            <>
              <VideoOff size={40} className="mb-3 text-red-500/60" />
              <p className="text-sm text-center px-4">Camera/microphone access denied.<br />Please allow permissions and try again.</p>
            </>
          ) : isSearching ? (
            <>
              <Loader size={36} className="mb-3 text-teal-500 animate-spin" />
              <p className="text-sm">Finding someone to chat with...</p>
            </>
          ) : videoState === 'connecting' ? (
            <>
              <Wifi size={36} className="mb-3 text-teal-500/60 animate-pulse" />
              <p className="text-sm">Connecting...</p>
            </>
          ) : videoState === 'failed' ? (
            <>
              <WifiOff size={36} className="mb-3 text-red-500/60" />
              <p className="text-sm">Connection failed</p>
            </>
          ) : (
            <>
              <VideoOff size={36} className="mb-3" />
              <p className="text-sm">Waiting for stranger's video...</p>
            </>
          )}
        </div>
      )}

      {/* Connection status badge */}
      {videoState === 'connecting' && !isSearching && (
        <div className="absolute top-3 left-3 flex items-center gap-1.5 bg-black/60 text-teal-400 text-xs px-2.5 py-1 rounded-full backdrop-blur-sm">
          <Wifi size={11} className="animate-pulse" />
          Connecting
        </div>
      )}
      {videoState === 'connected' && (
        <div className="absolute top-3 left-3 flex items-center gap-1.5 bg-black/60 text-teal-400 text-xs px-2.5 py-1 rounded-full backdrop-blur-sm">
          <span className="w-1.5 h-1.5 rounded-full bg-teal-400" />
          Live
        </div>
      )}

      {/* Local video - picture-in-picture */}
      {localStream && (
        <div className="absolute bottom-3 right-3 w-28 sm:w-36 aspect-video rounded-xl overflow-hidden border border-white/15 shadow-xl bg-zinc-900">
          <VideoEl stream={localStream} muted className="w-full h-full object-cover scale-x-[-1]" />
        </div>
      )}
    </div>
  );
}
