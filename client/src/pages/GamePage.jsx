import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CenterPile } from '../components/CenterPile.jsx';
import { PlayerSeat } from '../components/PlayerSeat.jsx';
import { ChallengeBanner } from '../components/ChallengeBanner.jsx';
import { ActionBar } from '../components/ActionBar.jsx';
import { ToastFeed } from '../components/ToastFeed.jsx';
import { WinnerModal } from '../components/WinnerModal.jsx';
import { sound, triggerHaptic } from '../utils/sound.js';

export function GamePage({
  table,
  playerId,
  onFlip,
  onSlap,
  onRematch,
  onLeave,
}) {
  const game = table?.game;
  const [slapPulseKey, setSlapPulseKey] = useState(0);
  const [shakeActive, setShakeActive] = useState(false);
  const lastEventAtRef = useRef(0);

  // Rotate seats clockwise relative to local player: bottom (0) -> left (1) -> top (2) -> right (3)
  const arrangedSeats = useMemo(() => {
    if (!game?.players?.length) return { self: null, left: null, top: null, right: null };
    const idx = game.players.findIndex((p) => p.id === playerId);
    const base = idx === -1 ? 0 : idx;
    const at = (offset) => game.players[(base + offset) % 4];
    return {
      self: at(0),
      left: at(1),
      top: at(2),
      right: at(3),
    };
  }, [game?.players, playerId]);

  const isPlaying = game?.status === 'playing';
  const canFlip = Boolean(
    isPlaying &&
      game.currentTurnPlayerId === playerId &&
      !game.challenge?.pendingWinnerId &&
      (arrangedSeats.self?.cardCount ?? 0) > 0,
  );
  const canSlap = Boolean(isPlaying && game.pileCount > 0);

  const handleInstantFlip = useCallback(() => {
    if (!canFlip) return;
    sound.playCardFlip();
    triggerHaptic(10);
    onFlip();
  }, [canFlip, onFlip]);

  const handleInstantSlap = useCallback(() => {
    if (!canSlap) return;
    setSlapPulseKey((k) => k + 1);
    setShakeActive(true);
    sound.playSlapHit();
    triggerHaptic([20, 25, 15]);
    onSlap();
    setTimeout(() => setShakeActive(false), 240);
  }, [canSlap, onSlap]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.repeat) return;
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      if (e.code === 'Space' || e.code === 'Enter') {
        if (canFlip) {
          e.preventDefault();
          handleInstantFlip();
        }
      } else if (e.code === 'KeyF') {
        if (canSlap) {
          e.preventDefault();
          handleInstantSlap();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [canFlip, canSlap, handleInstantFlip, handleInstantSlap]);

  useEffect(() => {
    const ev = game?.lastEvent;
    if (!ev?.at || ev.at === lastEventAtRef.current) return;
    lastEventAtRef.current = ev.at;

    switch (ev.type) {
      case 'card_flipped':
        if (ev.playerId !== playerId) sound.playCardFlip();
        break;
      case 'challenge_started':
      case 'challenge_overridden':
        sound.playSpecialCard();
        break;
      case 'slap_won':
      case 'challenge_won':
        sound.playSlapWin();
        break;
      case 'false_slap':
      case 'false_slap_challenge_lost':
        sound.playErrorThud();
        break;
      case 'game_won':
        sound.playVictoryFanfare();
        break;
      default:
        break;
    }
  }, [game?.lastEvent, playerId]);

  if (!game) return null;

  const winner = game.winnerId
    ? game.players.find((p) => p.id === game.winnerId)
    : null;

  return (
    <main
      className={`relative z-10 flex flex-1 flex-col justify-between overflow-hidden ${
        shakeActive ? 'animate-slap-shake' : ''
      }`}
    >
      <div className="relative flex flex-1 flex-col items-center justify-between px-2.5 sm:px-6 py-2 sm:py-3 max-w-5xl w-full mx-auto">
        <div className="pointer-events-none absolute inset-x-4 sm:inset-x-10 inset-y-3 rounded-[48px] sm:rounded-[96px] table-rail" />

        <div className="relative z-10 flex flex-col items-center gap-1.5 pt-1">
          <PlayerSeat
            player={arrangedSeats.top}
            position="top"
            isCurrentTurn={game.currentTurnPlayerId === arrangedSeats.top?.id}
            isChallenged={game.challenge?.targetId === arrangedSeats.top?.id}
          />
          <ChallengeBanner challenge={game.challenge} />
        </div>

        <div className="relative z-10 flex w-full items-center justify-between gap-1 sm:gap-4 my-auto">
          <PlayerSeat
            player={arrangedSeats.left}
            position="left"
            isCurrentTurn={game.currentTurnPlayerId === arrangedSeats.left?.id}
            isChallenged={game.challenge?.targetId === arrangedSeats.left?.id}
          />

          <CenterPile
            visiblePile={game.visiblePile}
            pileCount={game.pileCount}
            onSlap={handleInstantSlap}
            slapPulseKey={slapPulseKey}
            disabled={!canSlap}
          />

          <PlayerSeat
            player={arrangedSeats.right}
            position="right"
            isCurrentTurn={game.currentTurnPlayerId === arrangedSeats.right?.id}
            isChallenged={game.challenge?.targetId === arrangedSeats.right?.id}
          />
        </div>

        <div className="relative z-10 flex flex-col items-center gap-1.5 pb-1 w-full">
          <ToastFeed event={game.lastEvent} />
          <PlayerSeat
            player={arrangedSeats.self}
            position="bottom"
            isSelf
            isCurrentTurn={game.currentTurnPlayerId === arrangedSeats.self?.id}
            isChallenged={game.challenge?.targetId === arrangedSeats.self?.id}
          />
        </div>
      </div>

      <ActionBar
        selfPlayer={arrangedSeats.self}
        canFlip={canFlip}
        canSlap={canSlap}
        onFlip={handleInstantFlip}
        onSlap={handleInstantSlap}
      />

      <WinnerModal
        winner={winner}
        isSelfWinner={winner?.id === playerId}
        onRematch={onRematch}
        onLeave={onLeave}
      />
    </main>
  );
}
