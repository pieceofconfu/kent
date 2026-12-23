import React from 'react';
import { motion } from 'framer-motion';
import { RotateCcw, Trophy, LogOut } from 'lucide-react';

export function WinnerModal({ winner, isSelfWinner, onRematch, onLeave }) {
  if (!winner) return null;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <motion.div
        initial={{ opacity: 0, scale: 0.9, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 420, damping: 28 }}
        className="w-full max-w-sm rounded-3xl bg-felt-mid border-2 border-brass/60 p-6 text-center shadow-[0_20px_60px_rgba(0,0,0,0.65)]"
      >
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-brass/15 border border-brass/40 text-brass">
          <Trophy className="h-9 w-9" />
        </div>

        <h2 className="mt-4 font-display text-2xl font-bold text-ivory">
          {isSelfWinner ? 'Tebrikler, KENT Senin!' : `${winner.name} Kazandı!`}
        </h2>
        <p className="mt-1.5 text-sm text-ivory/75">
          Tüm 52 kart toplandı. Aynı masada hemen yeni el başlatabilirsin.
        </p>

        <div className="mt-6 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onRematch}
            className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-brass to-amber-500 font-display font-bold text-felt-edge shadow-lg hover:brightness-105 active:scale-[0.98] transition"
          >
            <RotateCcw className="h-4 w-4" />
            <span>Tekrar Oyna</span>
          </button>

          <button
            type="button"
            onClick={onLeave}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-white/10 hover:bg-white/15 font-medium text-sm text-ivory/85 transition"
          >
            <LogOut className="h-4 w-4" />
            <span>Masalara Dön</span>
          </button>
        </div>
      </motion.div>
    </div>
  );
}
