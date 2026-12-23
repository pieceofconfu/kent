import React from 'react';
import { Bot, Eye, WifiOff } from 'lucide-react';
import { CardBack } from './PlayingCard.jsx';

export function PlayerSeat({
  player,
  isCurrentTurn,
  isChallenged,
  isSelf = false,
  position = 'top',
}) {
  if (!player) return null;

  const isEliminated = player.eliminated || player.cardCount === 0;
  const compact = position === 'left' || position === 'right';

  return (
    <div
      className={`relative flex items-center gap-2.5 rounded-2xl px-3 py-2 transition-all duration-200 backdrop-blur-sm ${
        isCurrentTurn
          ? 'bg-emerald-950/90 border-2 border-brass shadow-[0_0_24px_rgba(232,184,75,0.28)]'
          : isChallenged
            ? 'bg-crimson-dark/60 border border-crimson-bright/80'
            : isEliminated
              ? 'bg-black/35 border border-white/10 opacity-75'
              : 'bg-black/40 border border-white/10'
      } ${compact ? 'flex-col sm:flex-row text-center sm:text-left min-w-[92px] sm:min-w-[148px]' : 'min-w-[152px]'}`}
    >
      {/* Active turn pulse dot */}
      {isCurrentTurn && (
        <span className="absolute -top-1.5 -right-1.5 flex h-3.5 w-3.5">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-brass opacity-75" />
          <span className="relative inline-flex rounded-full h-3.5 w-3.5 bg-brass" />
        </span>
      )}

      {/* Mini face-down deck visual */}
      <div className="relative shrink-0">
        {isEliminated ? (
          <div className="flex h-10 w-8 items-center justify-center rounded-md border border-dashed border-white/25 bg-black/30 text-ivory/45">
            <Eye className="h-4 w-4" />
          </div>
        ) : (
          <div className="relative">
            {player.cardCount > 4 && (
              <div className="absolute -top-0.5 -left-0.5 opacity-60">
                <CardBack className="w-7 sm:w-8" />
              </div>
            )}
            <CardBack className="relative w-7 sm:w-8" />
          </div>
        )}
      </div>

      {/* Name & Card count */}
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-center sm:justify-start gap-1">
          <span className="truncate font-display text-xs sm:text-sm font-bold text-ivory max-w-[90px] sm:max-w-[115px]">
            {player.name}
          </span>
          {player.isBot && (
            <Bot className="h-3.5 w-3.5 shrink-0 text-emerald-300/80" title="Bot" />
          )}
          {!player.connected && !player.isBot && (
            <WifiOff className="h-3.5 w-3.5 shrink-0 text-amber-400" title="Bağlantı koptu" />
          )}
        </div>

        {isEliminated ? (
          <div className="mt-0.5 text-[11px] font-medium text-amber-300/90 leading-tight">
            {isSelf ? 'İzleyici · Tokatla dön!' : 'Oyundan Çıktı'}
          </div>
        ) : (
          <div className="mt-0.5 flex items-center justify-center sm:justify-start gap-1.5 text-xs text-ivory/75">
            <span className="font-display font-bold text-brass text-sm">
              {player.cardCount}
            </span>
            <span className="text-[11px] text-ivory/60">kart</span>
            {isCurrentTurn && (
              <span className="hidden sm:inline-block rounded bg-brass/20 px-1.5 py-0.5 text-[10px] font-semibold text-brass-soft">
                Sıra
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
