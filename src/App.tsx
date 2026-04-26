import { useCallback } from 'react';
import { LandingPage } from './components/LandingPage';
import { ChatRoom } from './components/ChatRoom';
import { useMatching } from './hooks/useMatching';
import type { ChatType } from './hooks/useMatching';

function App() {
  const { appState, session, userId, startSearch, stopSearch, endSession, nextStranger, reset } = useMatching();

  const handleStart = useCallback((chatType: ChatType) => {
    startSearch(chatType);
  }, [startSearch]);

  const handleNext = useCallback(() => {
    if (!session) return;
    nextStranger(session.chatType);
  }, [session, nextStranger]);

  const handleStop = useCallback(() => {
    endSession().then(() => reset());
  }, [endSession, reset]);

  if (appState === 'idle' || appState === 'ended') {
    return <LandingPage onStart={handleStart} />;
  }

  if ((appState === 'searching' || appState === 'chatting') && session) {
    return (
      <ChatRoom
        session={session}
        userId={userId ?? ''}
        isSearching={appState === 'searching'}
        onNext={handleNext}
        onStop={handleStop}
      />
    );
  }

  // Searching with no session stub yet
  return (
    <div className="h-screen bg-[#080808] flex flex-col items-center justify-center gap-4">
      <div className="w-10 h-10 rounded-xl bg-teal-500 flex items-center justify-center animate-pulse">
        <span className="text-white font-bold text-lg">N</span>
      </div>
      <div className="text-white text-lg font-medium">Finding a stranger...</div>
      <div className="text-zinc-500 text-sm">This usually takes just a second</div>
      <button
        onClick={() => stopSearch()}
        className="mt-4 px-5 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-sm transition-all"
      >
        Cancel
      </button>
    </div>
  );
}

export default App;
