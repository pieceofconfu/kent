import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createDeck, shuffleDeck, dealDeck } from '../../shared/deck.js';
import {
  createInitialGameState,
  flipCard,
  attemptSlap,
  resolveChallengeWin,
  sanitizeStateForClient,
  isMatchingPair,
} from '../../shared/gameEngine.js';

const FOUR_PLAYERS = [
  { id: 'p1', name: 'Ahmet', isBot: false },
  { id: 'p2', name: 'Zeynep', isBot: false },
  { id: 'p3', name: 'Kerem', isBot: false },
  { id: 'p4', name: 'Defne', isBot: false },
];

function card(suit, rank) {
  return { id: `${suit}-${rank}`, suit, rank };
}

function makeControlledState(decksByIndex, centerPile = [], overrides = {}) {
  const players = FOUR_PLAYERS.map((p, idx) => ({
    ...p,
    seatIndex: idx,
    connected: true,
    deck: (decksByIndex[idx] ?? []).slice(),
    eliminated: (decksByIndex[idx] ?? []).length === 0,
  }));

  return {
    status: 'playing',
    players,
    centerPile: centerPile.slice(),
    currentTurnPlayerId: players[0].id,
    challenge: null,
    winnerId: null,
    pileGeneration: 0,
    lastFlippedBy: null,
    lastCardAt: 1000,
    lastSlapWinAt: 0,
    lastEvent: null,
    ...overrides,
  };
}

function assertDeckConservation(state) {
  const seen = new Set();
  for (const c of state.centerPile) {
    assert.ok(!seen.has(c.id), `Duplicate card in centerPile: ${c.id}`);
    seen.add(c.id);
  }
  for (const p of state.players) {
    for (const c of p.deck) {
      assert.ok(!seen.has(c.id), `Duplicate card in ${p.id} deck: ${c.id}`);
      seen.add(c.id);
    }
  }
  assert.equal(seen.size, 52, 'Total unique cards across game must equal 52');
}

describe('KENT Deck & 52-card dealing', () => {
  it('deals 52 unique cards evenly (13 each) to 4 players', () => {
    const state = createInitialGameState(FOUR_PLAYERS);

    assert.equal(state.players.length, 4);
    assert.equal(state.centerPile.length, 0);
    assert.equal(state.currentTurnPlayerId, 'p1');

    for (const player of state.players) {
      assert.equal(player.deck.length, 13);
      assert.equal(player.eliminated, false);
    }

    assertDeckConservation(state);
  });

  it('rejects invalid player counts when dealing', () => {
    const deck = createDeck();
    assert.throws(() => dealDeck(deck, 3));
    assert.throws(() => createInitialGameState(FOUR_PLAYERS.slice(0, 3)));
  });

  it('shuffleDeck does not mutate the original ordered deck', () => {
    const ordered = createDeck();
    const snapshot = ordered.map((c) => c.id);
    const shuffled = shuffleDeck(ordered, () => 0.42);

    assert.deepEqual(ordered.map((c) => c.id), snapshot);
    assert.equal(shuffled.length, 52);
    assert.equal(new Set(shuffled.map((c) => c.id)).size, 52);
  });
});

describe('General Slap Rule & False Slap Penalty', () => {
  it('awards entire center pile to bottom of first slapper deck on matching rank pair', () => {
    const p3BottomCard = card('clubs', '9');
    const pile = [card('diamonds', '3'), card('hearts', '7'), card('spades', '7')];
    const state = makeControlledState(
      [[card('clubs', '2')], [card('clubs', '4')], [p3BottomCard], [card('clubs', '5')]],
      pile,
      { lastCardAt: 2000 },
    );

    const winRes = attemptSlap(state, 'p3', { now: 2240 });
    assert.equal(winRes.ok, true);
    assert.equal(winRes.outcome, 'slap_won');
    assert.equal(winRes.winnerId, 'p3');
    assert.equal(winRes.takenCount, 3);
    assert.equal(winRes.reactionMs, 240);
    assert.equal(state.centerPile.length, 0);
    assert.equal(state.currentTurnPlayerId, 'p3');
    assert.deepEqual(
      state.players[2].deck.map((c) => c.id),
      ['clubs-9', 'diamonds-3', 'hearts-7', 'spades-7'],
    );

    const lateRes = attemptSlap(state, 'p2', { now: 2290 });
    assert.equal(lateRes.ok, false);
    assert.equal(lateRes.outcome, 'ignored');
    assert.equal(state.players[1].deck.length, 1);
  });

  it('applies false-slap penalty: moves 1 card from top of slapper deck to bottom of center pile', () => {
    const penaltyCard = card('clubs', '8');
    const keepCard = card('clubs', '9');
    const state = makeControlledState(
      [[card('spades', '2')], [penaltyCard, keepCard], [card('diamonds', '4')], [card('hearts', '5')]],
      [card('hearts', '6'), card('spades', '10')],
    );

    const res = attemptSlap(state, 'p2', { now: 5000 });
    assert.equal(res.ok, true);
    assert.equal(res.outcome, 'false_slap');
    assert.equal(res.penaltyApplied, true);
    assert.equal(state.players[1].deck.length, 1);
    assert.equal(state.players[1].deck[0].id, 'clubs-9');
    assert.equal(state.centerPile.length, 3);
    assert.equal(state.centerPile[0].id, 'clubs-8');
    assert.equal(state.centerPile[2].id, 'spades-10');
  });

  it('handles false slap gracefully when eliminated player has 0 cards', () => {
    const state = makeControlledState(
      [[card('spades', '2')], [], [card('diamonds', '4')], [card('hearts', '5')]],
      [card('hearts', '6'), card('spades', '10')],
    );

    const res = attemptSlap(state, 'p2', { now: 5000 });
    assert.equal(res.ok, true);
    assert.equal(res.outcome, 'false_slap');
    assert.equal(res.penaltyApplied, false);
    assert.equal(state.centerPile.length, 2);
  });
});

describe('Special Face Card Challenges (K=1, Q=2, J=3, A=4) & Override', () => {
  it('enforces exact chance counts for K (1), Q (2), J (3), A (4) and awards pile on failure', () => {
    const cases = [
      { rank: 'K', chances: 1 },
      { rank: 'Q', chances: 2 },
      { rank: 'J', chances: 3 },
      { rank: 'A', chances: 4 },
    ];

    for (const { rank, chances } of cases) {
      const state = makeControlledState(
        [
          [card('spades', rank), card('clubs', '2')],
          [card('hearts', '3'), card('hearts', '4'), card('hearts', '5'), card('hearts', '6'), card('hearts', '7')],
          [card('diamonds', '8')],
          [card('clubs', '9')],
        ],
        [card('diamonds', '10')],
      );

      const startRes = flipCard(state, 'p1');
      assert.equal(startRes.ok, true);
      assert.equal(startRes.outcome, 'challenge_started');
      assert.equal(state.challenge.totalChances, chances);
      assert.equal(state.challenge.remainingChances, chances);
      assert.equal(state.currentTurnPlayerId, 'p2');

      for (let i = 1; i < chances; i += 1) {
        const contRes = flipCard(state, 'p2');
        assert.equal(contRes.ok, true);
        assert.equal(contRes.outcome, 'challenge_continue');
        assert.equal(state.currentTurnPlayerId, 'p2');
        assert.equal(state.challenge.remainingChances, chances - i);
      }

      const failRes = flipCard(state, 'p2');
      assert.equal(failRes.ok, true);
      assert.equal(failRes.outcome, 'challenge_won');
      assert.equal(failRes.winnerId, 'p1');
      assert.equal(failRes.takenCount, 2 + chances);
      assert.equal(state.challenge, null);
      assert.equal(state.centerPile.length, 0);
      assert.equal(state.currentTurnPlayerId, 'p1');
    }
  });

  it('cancels previous challenge and starts a new one on mid-challenge special override', () => {
    const state = makeControlledState([
      [card('spades', 'A'), card('clubs', '2')],
      [card('hearts', '5'), card('diamonds', 'Q'), card('clubs', '4')],
      [card('spades', '6'), card('spades', '7'), card('spades', '8')],
      [card('hearts', '9')],
    ]);

    flipCard(state, 'p1');
    flipCard(state, 'p2');
    const overrideRes = flipCard(state, 'p2');
    assert.equal(overrideRes.ok, true);
    assert.equal(overrideRes.outcome, 'challenge_overridden');
    assert.equal(state.challenge.challengerId, 'p2');
    assert.equal(state.challenge.targetId, 'p3');
    assert.equal(state.challenge.cardRank, 'Q');
    assert.equal(state.challenge.remainingChances, 2);

    flipCard(state, 'p3');
    const endRes = flipCard(state, 'p3');
    assert.equal(endRes.outcome, 'challenge_won');
    assert.equal(endRes.winnerId, 'p2');
    assert.equal(endRes.takenCount, 5);
  });

  it('allows stealing pile via matching pair slap during an active challenge', () => {
    const state = makeControlledState([
      [card('spades', 'A'), card('clubs', '2')],
      [card('hearts', '7'), card('diamonds', '7'), card('clubs', '4')],
      [card('spades', '6')],
      [card('hearts', '9')],
    ]);

    flipCard(state, 'p1');
    flipCard(state, 'p2');
    flipCard(state, 'p2');

    assert.equal(isMatchingPair(state.centerPile), true);
    const slapRes = attemptSlap(state, 'p4', { now: 3500 });
    assert.equal(slapRes.ok, true);
    assert.equal(slapRes.winnerId, 'p4');
    assert.equal(state.challenge, null);
  });

  it('supports deferred challenge resolution so a pair on the final failed card can be slapped', () => {
    const state = makeControlledState([
      [card('spades', 'Q'), card('clubs', '2')],
      [card('hearts', '8'), card('diamonds', '8'), card('clubs', '4')],
      [card('spades', '6')],
      [card('hearts', '9')],
    ]);

    flipCard(state, 'p1', { deferChallengeWin: true });
    flipCard(state, 'p2', { deferChallengeWin: true });
    const lastFail = flipCard(state, 'p2', { deferChallengeWin: true });

    assert.equal(lastFail.outcome, 'challenge_pending_win');
    assert.equal(flipCard(state, 'p2').reason, 'CHALLENGE_RESOLVING');

    const steal = attemptSlap(state, 'p3', { now: 4100 });
    assert.equal(steal.ok, true);
    assert.equal(steal.winnerId, 'p3');
    assert.equal(resolveChallengeWin(state).ok, false);
  });
});

describe('Elimination, Comeback & 3-Eliminated Win Condition', () => {
  it('marks 0-card player eliminated, skips them on normal turns, and lets them comeback on valid slap', () => {
    const state = makeControlledState([
      [card('spades', '5'), card('clubs', '9')],
      [card('hearts', '6')],
      [card('diamonds', '6'), card('clubs', '3')],
      [card('hearts', '4'), card('spades', '10')],
    ]);

    flipCard(state, 'p1');
    flipCard(state, 'p2');
    assert.equal(state.players[1].eliminated, true);
    assert.equal(state.currentTurnPlayerId, 'p3');

    flipCard(state, 'p3');
    const comeback = attemptSlap(state, 'p2', { now: 5200 });
    assert.equal(comeback.ok, true);
    assert.equal(comeback.wasComeback, true);
    assert.equal(state.players[1].eliminated, false);
    assert.equal(state.players[1].deck.length, 3);
    assert.equal(state.currentTurnPlayerId, 'p2');
  });

  it('skips eliminated players during clockwise turn rotation', () => {
    const state = makeControlledState([
      [card('spades', '2'), card('spades', '3')],
      [],
      [],
      [card('hearts', '4'), card('hearts', '5')],
    ]);

    flipCard(state, 'p1');
    assert.equal(state.currentTurnPlayerId, 'p4');
    flipCard(state, 'p4');
    assert.equal(state.currentTurnPlayerId, 'p1');
  });

  it('declares winner immediately when 3 players have 0 cards and 1 player holds all 52 cards', () => {
    const fullDeck = createDeck();
    const pairCards = [
      fullDeck.find((c) => c.id === 'hearts-7'),
      fullDeck.find((c) => c.id === 'spades-7'),
    ];
    const remaining50 = fullDeck.filter((c) => c.id !== 'hearts-7' && c.id !== 'spades-7');
    const state = makeControlledState([remaining50, [], [], []], pairCards);

    const winSlap = attemptSlap(state, 'p1', { now: 6000 });
    assert.equal(winSlap.ok, true);
    assert.equal(state.status, 'finished');
    assert.equal(state.winnerId, 'p1');
    assert.equal(state.players[0].deck.length, 52);
    assert.equal(flipCard(state, 'p1').ok, false);
  });

  it('declares winner when final opponent fails a challenge and challenger collects all 52 cards', () => {
    const fullDeck = createDeck();
    const king = fullDeck.find((c) => c.id === 'spades-K');
    const lowCard = fullDeck.find((c) => c.id === 'clubs-2');
    const rest50 = fullDeck.filter((c) => c.id !== 'spades-K' && c.id !== 'clubs-2');
    const state = makeControlledState([[king, ...rest50], [lowCard], [], []]);

    flipCard(state, 'p1');
    const end = flipCard(state, 'p2');
    assert.equal(end.ok, true);
    assert.equal(state.status, 'finished');
    assert.equal(state.winnerId, 'p1');
  });
});

describe('Invariant & Client State Sanitization', () => {
  it('never leaks hidden player deck cards in sanitized client snapshot', () => {
    const state = createInitialGameState(FOUR_PLAYERS);
    const sanitized = sanitizeStateForClient(state);

    for (const p of sanitized.players) {
      assert.equal(p.cardCount, 13);
      assert.equal('deck' in p, false);
    }
  });

  it('preserves exact 52-card conservation across a long simulated sequence', () => {
    const state = createInitialGameState(FOUR_PLAYERS, { rng: () => 0.37 });
    let now = 10_000;

    for (let step = 0; step < 120 && state.status === 'playing'; step += 1) {
      now += 300;
      if (isMatchingPair(state.centerPile)) {
        attemptSlap(state, state.players[step % 4].id, { now });
      } else {
        flipCard(state, state.currentTurnPlayerId, { now });
      }
      assertDeckConservation(state);
    }
  });
});
