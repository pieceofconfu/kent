export const SUITS = Object.freeze(['spades', 'hearts', 'diamonds', 'clubs']);

export const RANKS = Object.freeze([
  '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A',
]);

export const SPECIAL_CHANCES = Object.freeze({
  K: 1,
  Q: 2,
  J: 3,
  A: 4,
});

export const SUIT_LABELS_TR = Object.freeze({
  spades: 'Maça',
  hearts: 'Kupa',
  diamonds: 'Karo',
  clubs: 'Sinek',
});

export const RANK_LABELS_TR = Object.freeze({
  K: 'Kral (K)',
  Q: 'Kız (Q)',
  J: 'Vale / Joker (J)',
  A: 'As (A)',
});

export function createDeck() {
  const deck = [];
  for (const suit of SUITS) {
    for (const rank of RANKS) {
      deck.push({ id: `${suit}-${rank}`, suit, rank });
    }
  }
  return deck;
}

export function shuffleDeck(deck, rng = Math.random) {
  const copy = deck.slice();
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function dealDeck(deck, playerCount = 4) {
  if (!Array.isArray(deck) || deck.length === 0) {
    throw new Error('Deck must be a non-empty array');
  }
  if (playerCount < 2 || deck.length % playerCount !== 0) {
    throw new Error(`Deck of ${deck.length} cannot be dealt evenly to ${playerCount} players`);
  }

  const hands = Array.from({ length: playerCount }, () => []);
  for (let i = 0; i < deck.length; i += 1) {
    hands[i % playerCount].push(deck[i]);
  }
  return hands;
}

export function formatCardTr(card) {
  if (!card) return '';
  const suitLabel = SUIT_LABELS_TR[card.suit] ?? card.suit;
  const rankLabel = RANK_LABELS_TR[card.rank] ?? card.rank;
  return `${suitLabel} ${rankLabel}`;
}
