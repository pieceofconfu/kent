import React from 'react';

const RED_SUITS = new Set(['hearts', 'diamonds']);

const SPECIAL_META = {
  K: { title: 'KRAL', chances: 1 },
  Q: { title: 'KIZ', chances: 2 },
  J: { title: 'VALE (J)', chances: 3 },
  A: { title: 'AS', chances: 4 },
};

const PIP_LAYOUTS = {
  '2': [[50, 26], [50, 74]],
  '3': [[50, 22], [50, 50], [50, 78]],
  '4': [[32, 26], [68, 26], [32, 74], [68, 74]],
  '5': [[32, 26], [68, 26], [50, 50], [32, 74], [68, 74]],
  '6': [[32, 24], [68, 24], [32, 50], [68, 50], [32, 76], [68, 76]],
  '7': [[32, 24], [68, 24], [50, 37], [32, 50], [68, 50], [32, 76], [68, 76]],
  '8': [[32, 22], [68, 22], [50, 36], [32, 50], [68, 50], [50, 64], [32, 78], [68, 78]],
  '9': [[32, 20], [68, 20], [32, 40], [68, 40], [50, 50], [32, 60], [68, 60], [32, 80], [68, 80]],
  '10': [
    [32, 20], [68, 20], [50, 30], [32, 40], [68, 40],
    [32, 60], [68, 60], [50, 70], [32, 80], [68, 80],
  ],
};

function SuitGlyph({ suit, size = 16, color }) {
  const half = size / 2;
  switch (suit) {
    case 'hearts':
      return (
        <path
          d={`M 0 ${half * 0.85} C ${-half * 1.15} ${half * 0.1}, ${-half * 1.15} ${-half * 0.9}, ${-half * 0.48} ${-half * 0.9} C ${-half * 0.14} ${-half * 0.9}, 0 ${-half * 0.56}, 0 ${-half * 0.36} C 0 ${-half * 0.56}, ${half * 0.14} ${-half * 0.9}, ${half * 0.48} ${-half * 0.9} C ${half * 1.15} ${-half * 0.9}, ${half * 1.15} ${half * 0.1}, 0 ${half * 0.85} Z`}
          fill={color}
        />
      );
    case 'diamonds':
      return (
        <path
          d={`M 0 ${-half} L ${half * 0.78} 0 L 0 ${half} L ${-half * 0.78} 0 Z`}
          fill={color}
        />
      );
    case 'spades':
      return (
        <g fill={color}>
          <path
            d={`M 0 ${-half * 0.95} C ${half * 1.05} ${-half * 0.12}, ${half * 1.1} ${half * 0.65}, ${half * 0.44} ${half * 0.65} C ${half * 0.18} ${half * 0.65}, ${half * 0.06} ${half * 0.48}, 0 ${half * 0.32} C ${-half * 0.06} ${half * 0.48}, ${-half * 0.18} ${half * 0.65}, ${-half * 0.44} ${half * 0.65} C ${-half * 1.1} ${half * 0.65}, ${-half * 1.05} ${-half * 0.12}, 0 ${-half * 0.95} Z`}
          />
          <path d={`M 0 ${half * 0.18} L ${half * 0.32} ${half * 0.95} L ${-half * 0.32} ${half * 0.95} Z`} />
        </g>
      );
    case 'clubs':
    default:
      return (
        <g fill={color}>
          <circle cx="0" cy={-half * 0.44} r={half * 0.4} />
          <circle cx={-half * 0.42} cy={half * 0.16} r={half * 0.4} />
          <circle cx={half * 0.42} cy={half * 0.16} r={half * 0.4} />
          <path d={`M 0 ${half * 0.12} L ${half * 0.32} ${half * 0.95} L ${-half * 0.32} ${half * 0.95} Z`} />
        </g>
      );
  }
}

function FaceCardCenter({ rank, suit, color }) {
  const meta = SPECIAL_META[rank];
  const accent = rank === 'A' ? color : '#b4872c';

  return (
    <g>
      <rect
        x="24"
        y="30"
        width="72"
        height="108"
        rx="8"
        fill={rank === 'A' ? 'rgba(232,184,75,0.06)' : 'rgba(17,24,39,0.03)'}
        stroke={accent}
        strokeOpacity="0.38"
        strokeWidth="1.2"
      />

      {rank === 'K' && (
        <g transform="translate(60 66)">
          <path
            d="M -22 10 L -18 -12 L -7 -2 L 0 -18 L 7 -2 L 18 -12 L 22 10 Z"
            fill="#d4a02c"
            stroke="#8a6314"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <rect x="-22" y="10" width="44" height="6" rx="2" fill="#b4872c" />
          <g transform="translate(0 28)">
            <SuitGlyph suit={suit} size={22} color={color} />
          </g>
        </g>
      )}

      {rank === 'Q' && (
        <g transform="translate(60 66)">
          <path
            d="M -20 10 L -16 -9 L -6 1 L 0 -16 L 6 1 L 16 -9 L 20 10 Z"
            fill="none"
            stroke="#c89427"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <circle cx="0" cy="-18" r="3" fill={color} />
          <circle cx="-16" cy="-11" r="2.2" fill="#c89427" />
          <circle cx="16" cy="-11" r="2.2" fill="#c89427" />
          <g transform="translate(0 28)">
            <SuitGlyph suit={suit} size={22} color={color} />
          </g>
        </g>
      )}

      {rank === 'J' && (
        <g transform="translate(60 64)">
          {/* Distinctive Vale / Joker shield + jester crest */}
          <path
            d="M 0 -22 L 18 -11 L 15 11 L 0 22 L -15 11 L -18 -11 Z"
            fill="rgba(232,184,75,0.16)"
            stroke="#b4872c"
            strokeWidth="1.8"
          />
          <g transform="translate(0 -1)">
            <SuitGlyph suit={suit} size={22} color={color} />
          </g>
          <circle cx="-17" cy="-14" r="2.6" fill={color} />
          <circle cx="17" cy="-14" r="2.6" fill={color} />
          <circle cx="0" cy="-24" r="2.6" fill="#d4a02c" />
        </g>
      )}

      {rank === 'A' && (
        <g transform="translate(60 80)">
          <SuitGlyph suit={suit} size={46} color={color} />
        </g>
      )}

      {/* Clear Turkish special rule badge inside the card */}
      <g transform="translate(60 124)">
        <rect
          x="-30"
          y="-9"
          width="60"
          height="16"
          rx="8"
          fill={color}
          fillOpacity="0.11"
        />
        <text
          x="0"
          y="2.5"
          textAnchor="middle"
          fill={color}
          fontFamily="Space Grotesk, sans-serif"
          fontSize="8.5"
          fontWeight="700"
          letterSpacing="0.04em"
        >
          {meta.title} · {meta.chances}
        </text>
      </g>
    </g>
  );
}

export const PlayingCard = React.memo(function PlayingCard({
  card,
  className = 'w-28 sm:w-32',
  highlightPair = false,
}) {
  if (!card) return null;

  const isRed = RED_SUITS.has(card.suit);
  const color = isRed ? '#c81e32' : '#111827';
  const isSpecial = Boolean(SPECIAL_META[card.rank]);
  const pips = PIP_LAYOUTS[card.rank];

  return (
    <svg
      viewBox="0 0 120 168"
      className={`select-none rounded-xl drop-shadow-[0_12px_20px_rgba(0,0,0,0.45)] ${className}`}
      role="img"
      aria-label={`${card.suit} ${card.rank}`}
    >
      <rect
        x="1"
        y="1"
        width="118"
        height="166"
        rx="11"
        fill="#fcfbf7"
        stroke={highlightPair ? '#e8b84b' : '#d8d3c8'}
        strokeWidth={highlightPair ? '3' : '1.4'}
      />

      {/* Top-Left Corner Index */}
      <g transform="translate(13 22)">
        <text
          x="0"
          y="0"
          textAnchor="middle"
          fill={color}
          fontFamily="Space Grotesk, sans-serif"
          fontSize={card.rank === '10' ? '16' : '18'}
          fontWeight="700"
          letterSpacing="-0.04em"
        >
          {card.rank}
        </text>
        <g transform="translate(0 13)">
          <SuitGlyph suit={card.suit} size={13} color={color} />
        </g>
      </g>

      {/* Bottom-Right Inverted Corner Index */}
      <g transform="translate(107 146) rotate(180)">
        <text
          x="0"
          y="0"
          textAnchor="middle"
          fill={color}
          fontFamily="Space Grotesk, sans-serif"
          fontSize={card.rank === '10' ? '16' : '18'}
          fontWeight="700"
          letterSpacing="-0.04em"
        >
          {card.rank}
        </text>
        <g transform="translate(0 13)">
          <SuitGlyph suit={card.suit} size={13} color={color} />
        </g>
      </g>

      {/* Center Art */}
      {isSpecial ? (
        <FaceCardCenter rank={card.rank} suit={card.suit} color={color} />
      ) : (
        <g>
          {pips?.map(([px, py], i) => {
            const x = 18 + (px / 100) * 84;
            const y = 22 + (py / 100) * 124;
            const flipped = py > 55;
            return (
              <g
                key={i}
                transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})${flipped ? ' rotate(180)' : ''}`}
              >
                <SuitGlyph suit={card.suit} size={18} color={color} />
              </g>
            );
          })}
        </g>
      )}
    </svg>
  );
});

export const CardBack = React.memo(function CardBack({ className = 'w-12' }) {
  return (
    <svg
      viewBox="0 0 120 168"
      className={`select-none rounded-lg drop-shadow-[0_6px_12px_rgba(0,0,0,0.4)] ${className}`}
      aria-hidden="true"
    >
      <rect x="1" y="1" width="118" height="166" rx="11" fill="#fcfbf7" stroke="#d8d3c8" strokeWidth="1.4" />
      <rect x="8" y="8" width="104" height="152" rx="7" fill="#0d3528" stroke="#e8b84b" strokeWidth="1.5" />
      <rect
        x="14"
        y="14"
        width="92"
        height="140"
        rx="4"
        fill="none"
        stroke="#e8b84b"
        strokeOpacity="0.45"
        strokeWidth="1"
        strokeDasharray="4 3"
      />
      <g transform="translate(60 84)" fill="none" stroke="#e8b84b" strokeWidth="1.5" opacity="0.8">
        <path d="M 0 -28 L 22 0 L 0 28 L -22 0 Z" fill="rgba(232,184,75,0.12)" />
        <path d="M 0 -14 L 11 0 L 0 14 L -11 0 Z" fill="#e8b84b" fillOpacity="0.65" />
      </g>
    </svg>
  );
});
