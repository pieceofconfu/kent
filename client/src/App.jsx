import React, { useState } from 'react';
import { useSocket } from './hooks/useSocket.js';
import { sound } from './utils/sound.js';
import { TopHud } from './components/TopHud.jsx';
import { RulesModal } from './components/RulesModal.jsx';
import { LobbyPage } from './pages/LobbyPage.jsx';
import { GamePage } from './pages/GamePage.jsx';

export default function App() {
  const {
    connected,
    pingMs,
    tablesList,
    table,
    playerId,
    nickname,
    setNickname,
    sitAtTable,
    addBot,
    removeBot,
    startGame,
    rematch,
    flipCard,
    slap,
    leaveTable,
  } = useSocket();

  const [muted, setMuted] = useState(() => sound.isMuted());
  const [rulesOpen, setRulesOpen] = useState(false);

  const handleToggleMute = () => {
    setMuted(sound.toggleMute());
  };

  const inGame = table && (table.status === 'playing' || table.status === 'finished');

  return (
    <div className="felt-surface flex h-[100dvh] w-full flex-col overflow-hidden">
      <TopHud
        tableNumber={table?.tableNumber ?? null}
        pingMs={pingMs}
        connected={connected}
        muted={muted}
        onToggleMute={handleToggleMute}
        onOpenRules={() => setRulesOpen(true)}
        onLeave={table ? leaveTable : null}
      />

      {inGame ? (
        <GamePage
          table={table}
          playerId={playerId}
          onFlip={flipCard}
          onSlap={slap}
          onRematch={rematch}
          onLeave={leaveTable}
        />
      ) : (
        <LobbyPage
          connected={connected}
          tablesList={tablesList}
          table={table}
          playerId={playerId}
          nickname={nickname}
          onNicknameChange={setNickname}
          onSitAtTable={sitAtTable}
          onAddBot={addBot}
          onRemoveBot={removeBot}
          onStartGame={startGame}
        />
      )}

      <RulesModal open={rulesOpen} onClose={() => setRulesOpen(false)} />
    </div>
  );
}
