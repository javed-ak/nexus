import { useState } from 'react';
import { MessageSquare, Video, Layers, Zap, Globe, Shield } from 'lucide-react';
import type { ChatType } from '../hooks/useMatching';

interface Props {
  onStart: (chatType: ChatType) => void;
}

const MODES: { type: ChatType; icon: React.ReactNode; label: string; desc: string }[] = [
  { type: 'text', icon: <MessageSquare size={22} />, label: 'Text Only', desc: 'Chat by typing' },
  { type: 'video', icon: <Video size={22} />, label: 'Video Only', desc: 'Face-to-face chat' },
  { type: 'both', icon: <Layers size={22} />, label: 'Video & Text', desc: 'Full experience' },
];

export function LandingPage({ onStart }: Props) {
  const [selected, setSelected] = useState<ChatType>('both');

  return (
    <div className="min-h-screen bg-[#080808] flex flex-col">
      {/* Header */}
      <header className="flex items-center justify-between px-8 py-5 border-b border-white/5">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-teal-500 flex items-center justify-center">
            <Zap size={16} className="text-white" fill="white" />
          </div>
          <span className="text-white font-semibold tracking-tight text-lg">Nexus</span>
        </div>
        <div className="flex items-center gap-1.5 text-xs text-zinc-500">
          <span className="w-2 h-2 rounded-full bg-teal-500 animate-pulse inline-block" />
          Encrypted & Anonymous
        </div>
      </header>

      {/* Hero */}
      <main className="flex-1 flex flex-col items-center justify-center px-4 py-16">
        <div className="max-w-xl w-full text-center">
          <div className="inline-flex items-center gap-2 bg-teal-500/10 text-teal-400 text-xs font-medium px-3 py-1.5 rounded-full border border-teal-500/20 mb-8">
            <Globe size={12} />
            Meet someone new, right now
          </div>

          <h1 className="text-5xl sm:text-6xl font-bold text-white tracking-tight mb-4 leading-none">
            Talk to a<br />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-teal-400 to-cyan-300">
              stranger
            </span>
          </h1>
          <p className="text-zinc-400 text-lg mb-12 leading-relaxed">
            Instant, anonymous conversations with people around the world.
            No sign-up, no profiles — just real connection.
          </p>

          {/* Mode selector */}
          <div className="grid grid-cols-3 gap-3 mb-8">
            {MODES.map(m => (
              <button
                key={m.type}
                onClick={() => setSelected(m.type)}
                className={`flex flex-col items-center gap-2 p-4 rounded-xl border transition-all duration-200 ${
                  selected === m.type
                    ? 'border-teal-500 bg-teal-500/10 text-teal-400'
                    : 'border-white/8 bg-white/3 text-zinc-400 hover:border-white/15 hover:text-zinc-200'
                }`}
              >
                {m.icon}
                <div>
                  <div className="text-sm font-medium">{m.label}</div>
                  <div className="text-xs text-zinc-500 mt-0.5">{m.desc}</div>
                </div>
              </button>
            ))}
          </div>

          <button
            onClick={() => onStart(selected)}
            className="w-full py-4 rounded-xl bg-teal-500 hover:bg-teal-400 text-white font-semibold text-base transition-all duration-200 hover:shadow-lg hover:shadow-teal-500/25 active:scale-[0.98]"
          >
            Start Chatting
          </button>

          <p className="text-zinc-600 text-xs mt-5">
            By using Nexus you agree to be kind and respectful to strangers.
          </p>
        </div>

        {/* Features row */}
        <div className="flex items-center gap-8 mt-16 text-xs text-zinc-600">
          <div className="flex items-center gap-1.5">
            <Shield size={12} className="text-zinc-500" />
            No data stored
          </div>
          <div className="flex items-center gap-1.5">
            <Zap size={12} className="text-zinc-500" />
            Instant matching
          </div>
          <div className="flex items-center gap-1.5">
            <Globe size={12} className="text-zinc-500" />
            Global users
          </div>
        </div>
      </main>
    </div>
  );
}
