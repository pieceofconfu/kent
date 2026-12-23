import React from 'react';
import { Hand, Layers } from 'lucide-react';

export function ActionBar({
  selfPlayer,
  canFlip,
  canSlap,
  onFlip,
  onSlap,
}) {
  const isEliminated = selfPlayer?.eliminated || selfPlayer?.cardCount === 0;

  return (
    <div className="relative z-20 w-full max-w-2xl mx-auto px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2">
      <div className="grid grid-cols-2 gap-3">
        {/* KART AÇ Button */}
        <button
          type="button"
          disabled={!canFlip}
          onPointerDown={(e) => {
            if (!canFlip) return;
            e.preventDefault();
            onFlip();
          }}
          className={`relative flex items-center justify-center gap-2.5 h-16 sm:h-[4.25rem] rounded-2xl font-display font-bold text-base sm:text-lg tracking-wide transition-all active:scale-[0.97] ${
            canFlip
              ? 'bg-gradient-to-b from-brass to-amber-500 text-felt-edge shadow-[0_6px_24px_rgba(232,184,75,0.38)] hover:brightness-105 cursor-pointer'
              : 'bg-white/10 text-ivory/40 border border-white/10 cursor-not-allowed'
          }`}
        >
          <Layers className="h-5 w-5 shrink-0" />
          <div className="flex flex-col items-start leading-tight">
            <span>{isEliminated ? 'İZLEYİCİ' : 'KART AÇ'}</span>
            <span className={`text-[11px] font-sans font-medium ${canFlip ? 'text-felt-edge/75' : 'text-ivory/40'}`}>
              {isEliminated
                ? 'Çiftte tokatla dön'
                : canFlip
                  ? `Sıra sende (${selfPlayer?.cardCount ?? 0})`
                  : `${selfPlayer?.cardCount ?? 0} kartın var`}
            </span>
          </div>
          <span className={`hidden sm:inline-flex keycap ml-1 ${canFlip ? '!bg-black/15 !border-black/25 !text-felt-edge' : ''}`}>
            Space
          </span>
        </button>

        {/* TOKAT / EL KOY Button */}
        <button
          type="button"
          disabled={!canSlap}
          onPointerDown={(e) => {
            if (!canSlap) return;
            e.preventDefault();
            onSlap();
          }}
          className={`relative flex items-center justify-center gap-2.5 h-16 sm:h-[4.25rem] rounded-2xl font-display font-bold text-base sm:text-lg tracking-wide transition-all active:scale-[0.95] ${
            canSlap
              ? 'bg-gradient-to-b from-crimson-bright to-crimson-dark text-ivory shadow-[0_6px_24px_rgba(200,30,50,0.45)] border border-red-300/30 hover:brightness-110 cursor-pointer'
              : 'bg-white/10 text-ivory/35 border border-white/10 cursor-not-allowed'
          }`}
        >
          <Hand className="h-5 w-5 shrink-0" />
          <div className="flex flex-col items-start leading-tight">
            <span>TOKAT / EL KOY</span>
            <span className="text-[11px] font-sans font-medium text-ivory/80">
              {isEliminated ? 'Oyuna geri dön!' : 'Çift görünce bas'}
            </span>
          </div>
          <span className="hidden sm:inline-flex keycap ml-1">F</span>
        </button>
      </div>
    </div>
  );
}
