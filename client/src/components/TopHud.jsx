import React, { useState } from 'react';
import { Check, HelpCircle, Link2, LogOut, Volume2, VolumeX, Wifi } from 'lucide-react';

export function TopHud({
  tableNumber,
  pingMs,
  connected,
  muted,
  onToggleMute,
  onOpenRules,
  onLeave,
}) {
  const [copied, setCopied] = useState(false);

  const handleCopyInvite = async () => {
    if (!tableNumber) return;
    const link = `${window.location.origin}${window.location.pathname}?masa=${tableNumber}`;
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // Ignore clipboard restrictions
    }
  };

  const pingColor = !connected
    ? 'text-crimson-bright'
    : pingMs == null
      ? 'text-ivory/50'
      : pingMs < 95
        ? 'text-emerald-400'
        : pingMs < 155
          ? 'text-amber-300'
          : 'text-crimson-bright';

  return (
    <header className="relative z-20 flex items-center justify-between gap-2 px-3 sm:px-5 py-2.5 bg-black/30 border-b border-white/10 backdrop-blur-md">
      <div className="flex items-center gap-2.5">
        <span className="font-display text-lg sm:text-xl font-bold tracking-wider text-ivory">
          <span className="text-brass">K</span>ENT
        </span>

        {tableNumber != null && (
          <button
            type="button"
            onClick={handleCopyInvite}
            title="Masa davet linkini kopyala"
            className="flex items-center gap-1.5 rounded-lg bg-white/10 hover:bg-white/15 active:scale-95 px-2.5 py-1 text-xs font-semibold text-ivory transition"
          >
            <span className="text-ivory/70">Masa</span>
            <span className="font-display text-sm font-bold text-brass">#{tableNumber}</span>
            {copied ? (
              <Check className="h-3.5 w-3.5 text-emerald-400" />
            ) : (
              <Link2 className="h-3.5 w-3.5 text-ivory/60" />
            )}
          </button>
        )}
      </div>

      <div className="flex items-center gap-1.5 sm:gap-2">
        <div
          className="flex items-center gap-1.5 rounded-lg bg-black/40 border border-white/10 px-2.5 py-1 text-xs font-medium"
          title="Canlı sunucu gecikmesi"
        >
          <Wifi className={`h-3.5 w-3.5 ${pingColor}`} />
          <span className={`font-display font-semibold tabular-nums ${pingColor}`}>
            {!connected ? 'Kopuk' : pingMs != null ? `${pingMs} ms` : '...'}
          </span>
        </div>

        <button
          type="button"
          onClick={onToggleMute}
          aria-label={muted ? 'Sesi aç' : 'Sesi kapat'}
          className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/10 hover:bg-white/15 text-ivory/85 transition"
        >
          {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
        </button>

        <button
          type="button"
          onClick={onOpenRules}
          aria-label="Oyun kuralları"
          className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/10 hover:bg-white/15 text-ivory/85 transition"
        >
          <HelpCircle className="h-4 w-4" />
        </button>

        {onLeave && (
          <button
            type="button"
            onClick={onLeave}
            aria-label="Masadan kalk"
            className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/10 hover:bg-crimson/60 text-ivory/85 transition"
          >
            <LogOut className="h-4 w-4" />
          </button>
        )}
      </div>
    </header>
  );
}
