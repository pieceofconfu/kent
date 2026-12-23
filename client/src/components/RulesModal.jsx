import React from 'react';
import { X } from 'lucide-react';

export function RulesModal({ open, onClose }) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-3xl bg-felt-mid border border-brass/30 p-5 sm:p-6 text-ivory shadow-2xl max-h-[88dvh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <h2 className="font-display text-lg font-bold text-brass">KENT Kuralları</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Kapat"
            className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/10 hover:bg-white/20"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-3.5 text-sm leading-relaxed text-ivory/85">
          <div>
            <h3 className="font-display font-semibold text-ivory">1. Masa Seçimi ve Dağıtım (52 Kart · 4 Oyuncu)</h3>
            <p className="mt-0.5 text-ivory/75">
              İstediğin masa numarasını seç (örn. Masa 3). Masa boşsa ilk sen oturursun; aynı numarayı seçen diğer oyuncular senin masana katılır. 52 kart 4 oyuncuya 13'er kapalı dağıtılır, kimse kendi kartını göremez.
            </p>
          </div>

          <div>
            <h3 className="font-display font-semibold text-ivory">2. Çift Kart — Tokat / El Koy</h3>
            <p className="mt-0.5 text-ivory/75">
              Ortadaki en üst iki kartın değeri aynıysa (ör. Kupa 7 + Maça 7), elenenler dahil <strong>herkes</strong> tokat atabilir. Sunucuya ilk ulaşan tüm ortayı alır ve kartları destesinin altına ekler.
            </p>
            <p className="mt-1 text-amber-200/90 text-xs">
              Hatalı tokat cezası: Üstteki iki kart eşleşmiyorsa destenin en üstündeki 1 kart ortanın en altına gider.
            </p>
          </div>

          <div>
            <h3 className="font-display font-semibold text-ivory">3. Özel Kart Cezaları</h3>
            <div className="mt-1.5 grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-xl bg-black/30 border border-white/10 px-3 py-2">
                <span className="font-display font-bold text-brass">Kral (K)</span> — 1 hak
              </div>
              <div className="rounded-xl bg-black/30 border border-white/10 px-3 py-2">
                <span className="font-display font-bold text-brass">Kız (Q)</span> — 2 hak
              </div>
              <div className="rounded-xl bg-black/30 border border-white/10 px-3 py-2">
                <span className="font-display font-bold text-brass">Vale / Joker (J)</span> — 3 hak
              </div>
              <div className="rounded-xl bg-black/30 border border-white/10 px-3 py-2">
                <span className="font-display font-bold text-brass">As (A)</span> — 4 hak
              </div>
            </div>
            <p className="mt-1.5 text-ivory/75">
              Sıradaki oyuncu hakları bitmeden başka bir özel kart açarsa ceza iptal olur ve yeni ceza sonraki oyuncuya geçer. Açamazsa özel kartı atan tüm ortayı alır. Ceza sırasında çift düşerse yine tokatla çalınabilir.
            </p>
          </div>

          <div>
            <h3 className="font-display font-semibold text-ivory">4. Geri Dönüş ve Kazanma</h3>
            <p className="mt-0.5 text-ivory/75">
              Kartı biten oyuncu <strong>İzleyici</strong> olur ama çift yakalayıp tokat atarak oyuna geri dönebilir. 3 oyuncu 0 kartta kalıp 1 oyuncu 52 kartı topladığında oyun biter.
            </p>
          </div>

          <div className="rounded-xl bg-black/30 border border-white/10 px-3.5 py-2.5 text-xs text-ivory/80">
            <span className="font-display font-semibold text-ivory">PC Kısayolları: </span>
            <span className="keycap mx-1">Space</span> veya <span className="keycap mx-1">Enter</span> Kart Aç ·
            <span className="keycap mx-1">F</span> veya ortaya tıkla: Tokat / El Koy
          </div>
        </div>
      </div>
    </div>
  );
}
