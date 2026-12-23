import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';

const CHALLENGE_NAMES = {
  K: 'Kral Cezası',
  Q: 'Kız Cezası',
  J: 'Vale / Joker Cezası',
  A: 'As Cezası',
};

export function ChallengeBanner({ challenge }) {
  return (
    <div className="h-9 flex items-center justify-center">
      <AnimatePresence mode="wait">
        {challenge && (
          <motion.div
            key={`${challenge.cardRank}-${challenge.targetId}-${challenge.remainingChances}`}
            initial={{ opacity: 0, y: -8, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.96 }}
            transition={{ duration: 0.16 }}
            className="flex items-center gap-2.5 rounded-full bg-crimson-dark/90 border border-crimson-bright/70 px-3.5 py-1 shadow-lg backdrop-blur-sm"
          >
            <span className="font-display text-xs sm:text-sm font-bold text-ivory">
              {CHALLENGE_NAMES[challenge.cardRank] ?? 'Özel Kart Cezası'}
            </span>
            <span className="text-ivory/50">·</span>
            <span className="text-xs sm:text-sm font-medium text-ivory/95">
              {challenge.pendingWinnerId
                ? `${challenge.challengerName} kazanıyor...`
                : `${challenge.targetName} (${challenge.remainingChances}/${challenge.totalChances})`}
            </span>

            {/* Visual pips for remaining chances */}
            {!challenge.pendingWinnerId && (
              <div className="hidden sm:flex items-center gap-1 ml-0.5">
                {Array.from({ length: challenge.totalChances }).map((_, idx) => {
                  const active = idx < challenge.remainingChances;
                  return (
                    <span
                      key={idx}
                      className={`h-2 w-2 rounded-full transition-colors ${
                        active ? 'bg-brass' : 'bg-white/25'
                      }`}
                    />
                  );
                })}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
