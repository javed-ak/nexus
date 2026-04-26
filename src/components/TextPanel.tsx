import { useEffect, useRef, useState } from 'react';
import { Send } from 'lucide-react';
import type { Message } from '../hooks/useTextChat';

interface Props {
  messages: Message[];
  isTyping: boolean;
  onSend: (text: string) => void;
  onTyping: () => void;
  disabled?: boolean;
  compact?: boolean;
}

export function TextPanel({ messages, isTyping, onSend, onTyping, disabled, compact }: Props) {
  const [input, setInput] = useState('');
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const typingTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isTyping]);

  const handleSend = () => {
    if (!input.trim() || disabled) return;
    onSend(input);
    setInput('');
    inputRef.current?.focus();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setInput(e.target.value);
    if (typingTimeout.current) clearTimeout(typingTimeout.current);
    typingTimeout.current = setTimeout(() => onTyping(), 300);
  };

  return (
    <div className={`flex flex-col bg-[#0f0f0f] ${compact ? 'h-full' : 'flex-1'}`}>
      {/* Messages area */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-2 min-h-0">
        {messages.length === 0 && !disabled && (
          <div className="text-center text-zinc-600 text-sm mt-8">
            Say hello to your stranger!
          </div>
        )}
        {messages.length === 0 && disabled && (
          <div className="text-center text-zinc-600 text-sm mt-8">
            Waiting for a match...
          </div>
        )}

        {messages.map(msg => (
          <div key={msg.id} className={`flex ${msg.fromMe ? 'justify-end' : 'justify-start'}`}>
            <div
              className={`max-w-[80%] px-3.5 py-2 rounded-2xl text-sm leading-relaxed break-words ${
                msg.fromMe
                  ? 'bg-teal-500 text-white rounded-br-sm'
                  : 'bg-zinc-800 text-zinc-100 rounded-bl-sm'
              }`}
            >
              {msg.text}
            </div>
          </div>
        ))}

        {isTyping && (
          <div className="flex justify-start">
            <div className="bg-zinc-800 px-4 py-2.5 rounded-2xl rounded-bl-sm">
              <div className="flex gap-1 items-center h-4">
                <span className="w-1.5 h-1.5 rounded-full bg-zinc-400 animate-bounce [animation-delay:0ms]" />
                <span className="w-1.5 h-1.5 rounded-full bg-zinc-400 animate-bounce [animation-delay:150ms]" />
                <span className="w-1.5 h-1.5 rounded-full bg-zinc-400 animate-bounce [animation-delay:300ms]" />
              </div>
            </div>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* Input area */}
      <div className="border-t border-white/5 p-3 flex gap-2 items-end bg-[#0d0d0d]">
        <textarea
          ref={inputRef}
          value={input}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          disabled={disabled}
          placeholder={disabled ? 'Waiting for match...' : 'Type a message...'}
          rows={1}
          className="flex-1 bg-zinc-800/60 text-zinc-100 placeholder-zinc-600 text-sm px-3.5 py-2.5 rounded-xl resize-none outline-none border border-white/5 focus:border-teal-500/40 transition-colors disabled:opacity-40 max-h-24"
          style={{ scrollbarWidth: 'none' }}
        />
        <button
          onClick={handleSend}
          disabled={disabled || !input.trim()}
          className="w-9 h-9 rounded-xl bg-teal-500 hover:bg-teal-400 flex items-center justify-center flex-shrink-0 transition-all disabled:opacity-30 disabled:cursor-not-allowed active:scale-95"
        >
          <Send size={15} className="text-white" />
        </button>
      </div>
    </div>
  );
}
