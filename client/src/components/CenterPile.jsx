import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { PlayingCard } from './PlayingCard.jsx';

function hashRotation(id) {
  let h = 0;
  for (let i = 0; i < id.length; i += 1) {
    h = (h * 31 + id.charCodeAt(i)) | 0;
  }
  return ((Math.abs(h) % 13) - 6) * 1.4; // -8.4deg to +8.4deg
}

export function CenterPile({
  visiblePile = [],
  pileCount = 0,
  onSlap,
  slapPulseKey = 0,
  disabled = false,
}) {
  const totalVisible = visiblePile.length;

  return (
    <div className="relative flex flex-col items-center justify-center">
      {/* Direct tap/click slap target */}
      <button
        type="button"
        disabled={disabled}
        onPointerDown={(e) => {
          if (disabled) return;
          e.preventDefault();
          onSlap();
        }}
        aria-label="Ortadaki kartlara el koy"
        className="group relative flex h-44 w-52 sm:h-56 sm:w-64 items-center justify-center rounded-3xl focus:outline-none focus-visible:ring-2 focus-visible:ring-brass/80 cursor-pointer active:scale-[0.98] transition-transform"
      >
        {/* Subtle felt drop target ring */}
        <div className="pointer-events-none absolute inset-2 rounded-3xl border border-dashed border-brass/20 bg-black/10 group-hover:border-brass/35 transition-colors" />

        {/* Instant local slap shockwave ripple */}
        <AnimatePresence>
          {slapPulseKey > 0 && (
            <motion.div
              key={slapPulseKey}
              initial={{ scale: 0.55, opacity: 0.8 }}
              animate={{ scale: 1.45, opacity: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.34, ease: 'easeOut' }}
              className="pointer-events-none absolute inset-4 rounded-full border-4 border-brass/80 bg-crimson/20"
            />
          )}
        </AnimatePresence>

        {pileCount === 0 ? (
          <div className="pointer-events-none flex flex-col items-center gap-1 text-center text-ivory/45">
            <span className="font-display text-sm font-semibold tracking-wide">
              Masa Boş
            </span>
            <span className="text-xs text-ivory/35">
              Kart açıldığında çifti yakala
            </span>
          </div>
        ) : (
          <div className="pointer-events-none relative flex items-center justify-center w-full h-full">
            <AnimatePresence initial={false}>
              {visiblePile.map((card, index) => {
                const fromTop = totalVisible - 1 - index; // 0 = top, 1 = second from top
                let x = 0;
                let y = 0;
                let rotate = hashRotation(card.id);
                let scale = 0.94;

                if (totalVisible === 1) {
                  x = 0;
                  y = 0;
                  rotate = -2;
                  scale = 1;
                } else if (fromTop === 1) {
                  // Second-to-top card fans left so top 2 ranks are instantly recognizable
                  x = -26;
                  y = -4;
                  rotate = -7;
                  scale = 0.98;
                } else if (fromTop === 0) {
                  // Top card fans right
                  x = 24;
                  y = 5;
                  rotate = 5;
                  scale = 1;
                } else {
                  // Older depth stack cards stay tight behind the fanned pair
                  x = -8 + (index % 3) * 4;
                  y = -8;
                  scale = 0.91;
                }

                return (
                  <motion.div
                    key={card.id}
                    initial={{ opacity: 0, scale: 1.18, y: -32, rotate: rotate - 8 }}
                    animate={{ opacity: 1, scale, x, y, rotate }}
                    exit={{ opacity: 0, scale: 0.72, transition: { duration: 0.16 } }}
                    transition={{ type: 'spring', stiffness: 520, damping: 32, mass: 0.75 }}
                    style={{ zIndex: index + 1 }}
                    className="absolute will-change-transform"
                  >
                    <PlayingCard
                      card={card}
                      className="w-24 sm:w-28 md:w-32"
                    />
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>
        )}
      </button>

      {/* Compact pile count badge */}
      <div className="mt-1 flex items-center gap-2 rounded-full bg-black/35 px-3 py-1 text-xs font-medium text-ivory/80 border border-white/10 backdrop-blur-sm">
        <span>Ortada</span>
        <span className="font-display text-sm font-bold text-brass">{pileCount}</span>
        <span>kart</span>
      </div>
    </div>
  );
}
