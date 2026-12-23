import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';

export function ToastFeed({ event }) {
  if (!event?.message) {
    return <div className="h-8" />;
  }

  const tone =
    event.type === 'slap_won' || event.type === 'game_won'
      ? 'bg-emerald-950/85 border-brass/50 text-ivory'
      : event.type === 'false_slap' || event.type === 'false_slap_challenge_lost'
        ? 'bg-crimson-dark/80 border-crimson-bright/60 text-ivory'
        : event.type === 'challenge_started' || event.type === 'challenge_overridden'
          ? 'bg-amber-950/80 border-amber-400/50 text-amber-100'
          : 'bg-black/45 border-white/10 text-ivory/85';

  return (
    <div className="h-8 flex items-center justify-center px-3">
      <AnimatePresence mode="wait">
        <motion.div
          key={`${event.at}-${event.type}`}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.16 }}
          className={`flex items-center gap-2 rounded-full border px-3.5 py-1 text-xs sm:text-sm font-medium backdrop-blur-sm max-w-full truncate ${tone}`}
        >
          <span className="truncate">{event.message}</span>
          {typeof event.reactionMs === 'number' && event.reactionMs > 0 && (
            <span className="shrink-0 rounded bg-white/15 px-1.5 py-0.5 font-display text-[11px] font-bold text-brass">
              {event.reactionMs} ms
            </span>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
