import { useEffect, useState } from "react";
import "./App.css";
import { bootstrapSession } from "./lib/session.js";
import { useBlockClaimGame } from "./hooks/useBlockClaimGame.js";
import { Header } from "./components/Header.jsx";
import { Board } from "./components/Board.jsx";
import { Leaderboard } from "./components/Leaderboard.jsx";
import { HowItWorks } from "./components/HowItWorks.jsx";
import { ToastStack } from "./components/ToastStack.jsx";
import { TOTAL_BLOCKS } from "./lib/config.js";

function App() {
  const [session, setSession] = useState(null);
  const [sessionError, setSessionError] = useState(null);

  useEffect(() => {
    bootstrapSession().then(setSession).catch((err) => setSessionError(err.message));
  }, []);

  const game = useBlockClaimGame(session);

  if (sessionError) {
    return <div className="bc-loading-screen">Couldn't connect to BlockClaim: {sessionError}</div>;
  }

  if (!session) {
    return <div className="bc-loading-screen">Loading BlockClaim…</div>;
  }

  return (
    <div className="bc-app">
      <Header
        online={game.online}
        claimedCount={game.claimedCount}
        totalBlocks={TOTAL_BLOCKS}
        myName={game.myName}
        myColor={session.color}
        connectionStatus={game.connectionStatus}
        onRename={game.renameSelf}
      />

      <div className="bc-main">
        <Board
          board={game.board}
          owners={game.owners}
          pendingIds={game.pendingIds}
          poppingIds={game.poppingIds}
          shakingIds={game.shakingIds}
          myColor={session.color}
          onClaim={game.claimBlock}
        />

        <div className="bc-sidebar">
          <Leaderboard entries={game.leaderboard} myId={session.id} />
          <HowItWorks />
        </div>
      </div>

      <ToastStack toasts={game.toasts} />
    </div>
  );
}

export default App;
