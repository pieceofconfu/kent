import React, { useEffect, useState } from 'react';
import { ArrowRight, Bot, Check, Link2, Play, Plus, Trash2, Users } from 'lucide-react';
import { PlayingCard } from '../components/PlayingCard.jsx';

const HERO_CARDS = [
  { id: 'hero-1', suit: 'hearts', rank: 'A' },
  { id: 'hero-2', suit: 'spades', rank: 'J' },
  { id: 'hero-3', suit: 'diamonds', rank: '7' },
  { id: 'hero-4', suit: 'clubs', rank: '7' },
];

const QUICK_TABLES = [1, 2, 3, 4, 5, 6];

export function LobbyPage({
  connected,
  tablesList,
  table,
  playerId,
  nickname,
  onNicknameChange,
  onSitAtTable,
  onAddBot,
  onRemoveBot,
  onStartGame,
}) {
  const [tableInput, setTableInput] = useState('1');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  // Auto-fill table number when opened via ?masa=3
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const paramTable = params.get('masa') || params.get('table');
    if (paramTable && /^\d+$/.test(paramTable)) {
      setTableInput(paramTable.slice(0, 3));
    }
  }, []);

  const handleSit = async (rawNumber) => {
    const clean = nickname.trim();
    if (!clean) {
      setError('Masaya oturmadan önce bir takma ad yaz.');
      return;
    }
    const parsed = Number.parseInt(String(rawNumber), 10);
    if (!Number.isInteger(parsed) || parsed < 1 || parsed > 999) {
      setError('Masa numarası 1 ile 999 arasında bir sayı olmalı.');
      return;
    }

    setError('');
    setBusy(true);
    const res = await onSitAtTable(parsed, clean);
    setBusy(false);
    if (!res.ok) setError(res.error || 'Masaya oturulamadı.');
  };

  const handleFormSubmit = (e) => {
    e.preventDefault();
    handleSit(tableInput);
  };

  const copyTableLink = async () => {
    if (!table) return;
    const link = `${window.location.origin}${window.location.pathname}?masa=${table.tableNumber}`;
    try {
      await navigator.clipboard.writeText(link);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  // Waiting Room View (seated at Masa #N)
  if (table && table.status === 'lobby') {
    const isHost = table.hostId === playerId;
    const seats = table.lobbyPlayers ?? [];
    const canStart = isHost && seats.length === 4;
    const canAddBot = isHost && seats.length < 4;

    return (
      <main className="relative z-10 flex flex-1 items-center justify-center p-4 overflow-y-auto">
        <div className="w-full max-w-md rounded-3xl bg-black/45 border border-brass/25 p-5 sm:p-6 shadow-2xl backdrop-blur-md">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-xs font-medium text-ivory/60">Oturduğun Masa</p>
              <div className="mt-0.5 font-display text-3xl font-bold tracking-tight text-brass">
                Masa #{table.tableNumber}
              </div>
              <p className="mt-0.5 text-xs text-ivory/60">
                Arkadaşların da Masa {table.tableNumber} seçerek buraya oturabilir.
              </p>
            </div>

            <button
              type="button"
              onClick={copyTableLink}
              className="flex items-center gap-1.5 rounded-xl bg-white/10 hover:bg-white/15 px-3 py-2 text-xs font-semibold text-ivory transition shrink-0"
            >
              {copiedLink ? (
                <Check className="h-3.5 w-3.5 text-emerald-400" />
              ) : (
                <Link2 className="h-3.5 w-3.5" />
              )}
              <span>{copiedLink ? 'Kopyalandı' : 'Davet Linki'}</span>
            </button>
          </div>

          <div className="mt-5">
            <div className="flex items-center justify-between text-xs font-medium text-ivory/70 mb-2.5">
              <span className="flex items-center gap-1.5">
                <Users className="h-3.5 w-3.5 text-brass" />
                Masa Oyuncuları ({seats.length}/4)
              </span>
              <span>Saat yönü sırası</span>
            </div>

            <div className="space-y-2">
              {[0, 1, 2, 3].map((slot) => {
                const seat = seats[slot];
                if (!seat) {
                  return (
                    <div
                      key={slot}
                      className="flex items-center justify-between rounded-xl border border-dashed border-white/15 bg-black/20 px-3.5 py-2.5 text-xs text-ivory/40"
                    >
                      <span>{slot + 1}. Koltuk — Boş</span>
                      {canAddBot && (
                        <button
                          type="button"
                          onClick={onAddBot}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/30 px-2.5 py-1 text-xs font-semibold text-emerald-200 transition"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          Bot Ekle
                        </button>
                      )}
                    </div>
                  );
                }

                return (
                  <div
                    key={seat.id}
                    className="flex items-center justify-between rounded-xl border border-white/10 bg-white/5 px-3.5 py-2.5"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brass/20 font-display text-xs font-bold text-brass">
                        {slot + 1}
                      </span>
                      <span className="truncate font-display text-sm font-semibold text-ivory">
                        {seat.name}
                      </span>
                      {seat.id === table.hostId && (
                        <span className="rounded bg-brass/20 px-1.5 py-0.5 text-[10px] font-semibold text-brass">
                          Kurucu
                        </span>
                      )}
                      {seat.id === playerId && (
                        <span className="rounded bg-white/15 px-1.5 py-0.5 text-[10px] font-medium text-ivory/80">
                          Sen
                        </span>
                      )}
                      {seat.isBot && (
                        <span className="inline-flex items-center gap-1 rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                          <Bot className="h-3 w-3" />
                          Bot
                        </span>
                      )}
                    </div>

                    {isHost && seat.isBot && (
                      <button
                        type="button"
                        onClick={() => onRemoveBot(seat.id)}
                        aria-label="Botu çıkar"
                        className="rounded-lg p-1.5 text-ivory/50 hover:bg-crimson/30 hover:text-ivory transition"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {error && (
            <p className="mt-3 rounded-xl bg-crimson-dark/60 border border-crimson-bright/50 px-3 py-2 text-xs text-ivory">
              {error}
            </p>
          )}

          <div className="mt-5 flex flex-col gap-2.5">
            {canAddBot && (
              <button
                type="button"
                onClick={onAddBot}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 font-display text-sm font-semibold text-ivory transition"
              >
                <Bot className="h-4 w-4 text-emerald-300" />
                <span>Bot Ekle (Tek Başına Hemen Test Et)</span>
              </button>
            )}

            {isHost ? (
              <button
                type="button"
                disabled={!canStart}
                onClick={async () => {
                  const res = await onStartGame();
                  if (!res.ok) setError(res.error || 'Oyun başlatılamadı.');
                }}
                className={`flex h-12 w-full items-center justify-center gap-2 rounded-xl font-display text-base font-bold transition ${
                  canStart
                    ? 'bg-gradient-to-b from-brass to-amber-500 text-felt-edge shadow-lg hover:brightness-105 active:scale-[0.98]'
                    : 'bg-white/10 text-ivory/40 cursor-not-allowed'
                }`}
              >
                <Play className="h-4 w-4 fill-current" />
                <span>{canStart ? 'Oyunu Başlat' : `Başlatmak için ${4 - seats.length} kişi daha`}</span>
              </button>
            ) : (
              <div className="rounded-xl bg-black/30 border border-white/10 py-3 text-center text-xs text-ivory/70">
                Masa kurucusunun oyunu başlatması bekleniyor...
              </div>
            )}
          </div>
        </div>
      </main>
    );
  }

  // Main Lobby: "Masa kaçta oturmak istersin?" + Live Open Tables
  const tableLookup = new Map(tablesList.map((t) => [t.tableNumber, t]));
  const openTables = tablesList.filter((t) => t.status === 'lobby' && t.playerCount < 4);

  return (
    <main className="relative z-10 flex flex-1 flex-col items-center justify-center p-4 overflow-y-auto">
      <div className="mb-3 flex items-center justify-center -space-x-6 sm:-space-x-5">
        {HERO_CARDS.map((c, idx) => (
          <div
            key={c.id}
            style={{
              transform: `rotate(${(idx - 1.5) * 9}deg) translateY(${Math.abs(idx - 1.5) * 4}px)`,
            }}
          >
            <PlayingCard card={c} className="w-14 sm:w-18" />
          </div>
        ))}
      </div>

      <div className="text-center mb-4 max-w-md">
        <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-wider text-ivory">
          <span className="text-brass">K</span>ENT
        </h1>
        <p className="mt-1 text-sm text-ivory/75">
          4 kişilik gerçek zamanlı kart oyunu. Masa numaranı seç, anında oyuna otur.
        </p>
      </div>

      <div className="w-full max-w-md rounded-3xl bg-black/45 border border-brass/25 p-5 sm:p-6 shadow-2xl backdrop-blur-md">
        <label className="block">
          <span className="text-xs font-medium text-ivory/75">Takma Adın</span>
          <input
            type="text"
            maxLength={16}
            value={nickname}
            onChange={(e) => onNicknameChange(e.target.value)}
            placeholder="Örn. Ahmet"
            className="mt-1.5 h-11 w-full rounded-xl bg-black/40 border border-white/15 px-3.5 text-sm font-medium text-ivory placeholder:text-ivory/35 focus:border-brass focus:outline-none"
          />
        </label>

        {/* Core Question: Masa kaçta oturmak istersin? */}
        <form onSubmit={handleFormSubmit} className="mt-4">
          <label className="block text-sm font-display font-semibold text-ivory">
            Masa kaçta oturmak istersin?
          </label>
          <p className="mt-0.5 text-xs text-ivory/60">
            Boşsa ilk sen oturursun; aynı numarayı seçenlerle aynı masada buluşursun.
          </p>

          <div className="mt-2.5 flex gap-2">
            <div className="relative w-28 shrink-0">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-display text-sm font-bold text-brass/70">
                #
              </span>
              <input
                type="number"
                inputMode="numeric"
                min={1}
                max={999}
                value={tableInput}
                onChange={(e) => setTableInput(e.target.value.replace(/\D/g, '').slice(0, 3))}
                placeholder="3"
                className="h-12 w-full rounded-xl bg-black/40 border border-white/15 pl-7 pr-3 font-display text-lg font-bold text-brass focus:border-brass focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={!connected || busy}
              className="flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-brass to-amber-500 font-display text-base font-bold text-felt-edge shadow-lg hover:brightness-105 active:scale-[0.98] disabled:opacity-50 transition"
            >
              <span>Masa {tableInput || '?'}&apos;e Otur</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </form>

        {/* Quick Table Grid (Masa 1 - 6 with live occupancy badges) */}
        <div className="mt-4">
          <div className="flex items-center justify-between text-xs text-ivory/60 mb-2">
            <span>Hızlı Masa Seçimi</span>
            <span>{tablesList.length > 0 ? `${tablesList.length} aktif masa` : 'Tüm masalar boş'}</span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {QUICK_TABLES.map((num) => {
              const info = tableLookup.get(num);
              const isPlaying = info?.status === 'playing';
              const isFull = info && info.playerCount >= 4;
              const disabledSeat = !connected || busy || isPlaying || isFull;

              return (
                <button
                  key={num}
                  type="button"
                  disabled={disabledSeat}
                  onClick={() => {
                    setTableInput(String(num));
                    handleSit(num);
                  }}
                  className={`flex flex-col items-center justify-center rounded-xl border px-2 py-2 text-center transition ${
                    isPlaying
                      ? 'border-white/10 bg-black/25 text-ivory/35 cursor-not-allowed'
                      : info
                        ? 'border-brass/50 bg-brass/12 hover:bg-brass/20 text-ivory active:scale-95'
                        : 'border-white/12 bg-white/5 hover:bg-white/12 text-ivory/85 active:scale-95'
                  }`}
                >
                  <span className="font-display text-sm font-bold">Masa {num}</span>
                  <span className="text-[11px] text-ivory/65">
                    {isPlaying
                      ? 'Oyunda'
                      : info
                        ? `${info.playerCount}/4 bekliyor`
                        : 'Boş'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Live Open Tables outside 1..6 (e.g. Masa 27, Masa 99) */}
        {openTables.some((t) => t.tableNumber > 6) && (
          <div className="mt-4 border-t border-white/10 pt-3">
            <p className="text-xs font-medium text-ivory/65 mb-2">Açık Diğer Masalar</p>
            <div className="space-y-1.5 max-h-28 overflow-y-auto">
              {openTables
                .filter((t) => t.tableNumber > 6)
                .map((t) => (
                  <button
                    key={t.tableNumber}
                    type="button"
                    disabled={!connected || busy}
                    onClick={() => handleSit(t.tableNumber)}
                    className="flex w-full items-center justify-between rounded-xl border border-brass/35 bg-brass/10 hover:bg-brass/20 px-3 py-2 text-xs text-ivory transition"
                  >
                    <span className="font-display font-bold text-brass">
                      Masa #{t.tableNumber}
                    </span>
                    <span className="truncate mx-2 text-ivory/75">
                      {t.playerNames.join(', ')}
                    </span>
                    <span className="shrink-0 font-semibold text-emerald-300">
                      {t.playerCount}/4 Katıl
                    </span>
                  </button>
                ))}
            </div>
          </div>
        )}

        {error && (
          <p className="mt-3 rounded-xl bg-crimson-dark/70 border border-crimson-bright/50 px-3 py-2 text-xs text-ivory">
            {error}
          </p>
        )}

        {!connected && (
          <p className="mt-3 text-center text-xs text-amber-300/90">
            Sunucuya bağlanılıyor...
          </p>
        )}
      </div>
    </main>
  );
}
