import {
  SPECIAL_CHANCES,
  RANK_LABELS_TR,
  createDeck,
  shuffleDeck,
  dealDeck,
  formatCardTr,
} from './deck.js';

export const TOTAL_CARDS = 52;
export const VISIBLE_PILE_LIMIT = 8;

export function isSpecialCard(card) {
  return Boolean(card && Object.hasOwn(SPECIAL_CHANCES, card.rank));
}

export function getChallengeChances(card) {
  if (!isSpecialCard(card)) return 0;
  return SPECIAL_CHANCES[card.rank];
}

export function isMatchingPair(centerPile) {
  if (!Array.isArray(centerPile) || centerPile.length < 2) return false;
  const top = centerPile[centerPile.length - 1];
  const second = centerPile[centerPile.length - 2];
  return Boolean(top && second && top.rank === second.rank);
}

export function findNextActivePlayerId(players, fromPlayerId) {
  const count = players.length;
  const startIdx = players.findIndex((p) => p.id === fromPlayerId);
  if (startIdx === -1) return null;

  for (let step = 1; step <= count; step += 1) {
    const candidate = players[(startIdx + step) % count];
    if (candidate.deck.length > 0) {
      return candidate.id;
    }
  }
  return null;
}

function getPlayerById(state, playerId) {
  return state.players.find((p) => p.id === playerId) ?? null;
}

function fail(reason, extra = {}) {
  return { ok: false, reason, ...extra };
}

function awardPileToPlayer(state, winner, { now, event }) {
  const takenCount = state.centerPile.length;
  const wasComeback = winner.eliminated;

  winner.deck.push(...state.centerPile);
  state.centerPile = [];
  state.challenge = null;
  state.pileGeneration += 1;
  winner.eliminated = winner.deck.length === 0;
  state.currentTurnPlayerId = winner.id;
  state.lastEvent = { ...event, takenCount, wasComeback, at: now };

  evaluateWinCondition(state, now);
  return { takenCount, wasComeback };
}

export function evaluateWinCondition(state, now = Date.now()) {
  if (state.status === 'finished') return state.winnerId;

  const eliminatedCount = state.players.filter((p) => p.deck.length === 0).length;
  const holder = state.players.find((p) => p.deck.length === TOTAL_CARDS);

  if (eliminatedCount === state.players.length - 1 && holder && state.centerPile.length === 0) {
    state.status = 'finished';
    state.winnerId = holder.id;
    state.currentTurnPlayerId = null;
    state.challenge = null;
    state.lastEvent = {
      type: 'game_won',
      playerId: holder.id,
      playerName: holder.name,
      message: `${holder.name} tüm 52 kartı toplayarak KENT'i kazandı!`,
      at: now,
    };
    return holder.id;
  }

  return null;
}

export function createInitialGameState(
  seatPlayers,
  { rng = Math.random, now = Date.now(), customDeck = null } = {},
) {
  if (!Array.isArray(seatPlayers) || seatPlayers.length !== 4) {
    throw new Error('KENT requires exactly 4 players');
  }

  const deck = customDeck ? customDeck.slice() : shuffleDeck(createDeck(), rng);
  const hands = dealDeck(deck, 4);

  const players = seatPlayers.map((seat, index) => ({
    id: seat.id,
    name: seat.name,
    seatIndex: index,
    isBot: Boolean(seat.isBot),
    connected: seat.connected ?? true,
    deck: hands[index],
    eliminated: false,
  }));

  return {
    status: 'playing',
    players,
    centerPile: [],
    currentTurnPlayerId: players[0].id,
    challenge: null,
    winnerId: null,
    pileGeneration: 0,
    lastFlippedBy: null,
    lastCardAt: now,
    lastSlapWinAt: 0,
    lastEvent: {
      type: 'game_started',
      message: `Oyun başladı! İlk kart sırası ${players[0].name}.`,
      at: now,
    },
  };
}

export function flipCard(state, playerId, { now = Date.now(), deferChallengeWin = false } = {}) {
  if (state.status !== 'playing') return fail('GAME_NOT_ACTIVE');
  if (state.challenge?.pendingWinnerId) return fail('CHALLENGE_RESOLVING');
  if (state.currentTurnPlayerId !== playerId) return fail('NOT_YOUR_TURN');

  const player = getPlayerById(state, playerId);
  if (!player || player.deck.length === 0) return fail('NO_CARDS');

  const card = player.deck.shift();
  state.centerPile.push(card);
  state.lastFlippedBy = playerId;
  state.lastCardAt = now;

  if (player.deck.length === 0) {
    player.eliminated = true;
  }

  const pairFormed = isMatchingPair(state.centerPile);

  if (isSpecialCard(card)) {
    return handleSpecialCardFlip(state, player, card, { now, deferChallengeWin, pairFormed });
  }

  if (state.challenge) {
    return handleNormalCardDuringChallenge(state, player, card, {
      now,
      deferChallengeWin,
      pairFormed,
    });
  }

  return handleNormalCardFlip(state, player, card, { now, pairFormed });
}

function handleSpecialCardFlip(state, player, card, { now, deferChallengeWin, pairFormed }) {
  const chances = getChallengeChances(card);
  const nextActiveId = findNextActivePlayerId(state.players, player.id);

  if (!nextActiveId || nextActiveId === player.id) {
    if (deferChallengeWin && pairFormed) {
      state.challenge = {
        challengerId: player.id,
        challengerName: player.name,
        targetId: player.id,
        targetName: player.name,
        cardRank: card.rank,
        totalChances: chances,
        remainingChances: 0,
        pendingWinnerId: player.id,
      };
      state.lastEvent = {
        type: 'challenge_pending_win',
        playerId: player.id,
        playerName: player.name,
        card,
        message: `${player.name} ${formatCardTr(card)} açtı — rakip kalmadı!`,
        at: now,
      };
      return { ok: true, outcome: 'challenge_pending_win', card, pairFormed };
    }

    const { takenCount } = awardPileToPlayer(state, player, {
      now,
      event: {
        type: 'challenge_won',
        playerId: player.id,
        playerName: player.name,
        card,
        message: `${player.name} ${formatCardTr(card)} ile ortadaki ${state.centerPile.length} kartı aldı!`,
      },
    });
    return { ok: true, outcome: 'challenge_won', winnerId: player.id, takenCount, card, pairFormed };
  }

  const target = getPlayerById(state, nextActiveId);
  const overridden = Boolean(state.challenge);

  state.challenge = {
    challengerId: player.id,
    challengerName: player.name,
    targetId: target.id,
    targetName: target.name,
    cardRank: card.rank,
    totalChances: chances,
    remainingChances: chances,
    pendingWinnerId: null,
  };
  state.currentTurnPlayerId = target.id;
  state.lastEvent = {
    type: overridden ? 'challenge_overridden' : 'challenge_started',
    playerId: player.id,
    playerName: player.name,
    targetId: target.id,
    targetName: target.name,
    card,
    message: `${player.name} ${RANK_LABELS_TR[card.rank]} açtı! ${target.name} için ${chances} hak.`,
    at: now,
  };

  return {
    ok: true,
    outcome: overridden ? 'challenge_overridden' : 'challenge_started',
    card,
    pairFormed,
    challenge: { ...state.challenge },
  };
}

function handleNormalCardDuringChallenge(
  state,
  player,
  card,
  { now, deferChallengeWin, pairFormed },
) {
  const challenge = state.challenge;
  challenge.remainingChances = Math.max(0, challenge.remainingChances - 1);

  const failed = challenge.remainingChances === 0 || player.deck.length === 0;
  if (!failed) {
    state.currentTurnPlayerId = player.id;
    state.lastEvent = {
      type: 'card_flipped',
      playerId: player.id,
      playerName: player.name,
      card,
      message: `${player.name} ${formatCardTr(card)} açtı (${challenge.remainingChances} hak kaldı).`,
      at: now,
    };
    return { ok: true, outcome: 'challenge_continue', card, pairFormed };
  }

  if (deferChallengeWin) {
    challenge.remainingChances = 0;
    challenge.pendingWinnerId = challenge.challengerId;
    state.lastEvent = {
      type: 'challenge_pending_win',
      playerId: player.id,
      playerName: player.name,
      challengerId: challenge.challengerId,
      challengerName: challenge.challengerName,
      card,
      message: `${player.name} özel kart açamadı — ${challenge.challengerName} ortayı alıyor!`,
      at: now,
    };
    return { ok: true, outcome: 'challenge_pending_win', card, pairFormed };
  }

  return finalizeChallengeWin(state, { now, card, pairFormed });
}

function handleNormalCardFlip(state, player, card, { now, pairFormed }) {
  const nextActiveId = findNextActivePlayerId(state.players, player.id);

  if (!nextActiveId) {
    const { takenCount } = awardPileToPlayer(state, player, {
      now,
      event: {
        type: 'pile_swept',
        playerId: player.id,
        playerName: player.name,
        card,
        message: `${player.name} son kartı açıp ortadaki ${state.centerPile.length} kartı topladı!`,
      },
    });
    return { ok: true, outcome: 'pile_swept', winnerId: player.id, takenCount, card, pairFormed };
  }

  state.currentTurnPlayerId = nextActiveId;
  const eliminatedNote = player.eliminated ? ' (Oyundan çıktı — İzleyici)' : '';
  state.lastEvent = {
    type: 'card_flipped',
    playerId: player.id,
    playerName: player.name,
    card,
    message: `${player.name} ${formatCardTr(card)} açtı.${eliminatedNote}`,
    at: now,
  };

  return { ok: true, outcome: 'flipped', card, pairFormed };
}

function finalizeChallengeWin(state, { now, card = null, pairFormed = false }) {
  const challenge = state.challenge;
  if (!challenge) return fail('NO_ACTIVE_CHALLENGE');

  const challenger = getPlayerById(state, challenge.challengerId);
  if (!challenger) return fail('CHALLENGER_NOT_FOUND');

  const pileSize = state.centerPile.length;
  const { takenCount, wasComeback } = awardPileToPlayer(state, challenger, {
    now,
    event: {
      type: 'challenge_won',
      playerId: challenger.id,
      playerName: challenger.name,
      card,
      message: `${challenger.name} cezayı kazandı ve ${pileSize} kart aldı!`,
    },
  });

  return {
    ok: true,
    outcome: 'challenge_won',
    winnerId: challenger.id,
    takenCount,
    wasComeback,
    card,
    pairFormed,
  };
}

export function resolveChallengeWin(state, { now = Date.now() } = {}) {
  if (state.status !== 'playing') return fail('GAME_NOT_ACTIVE');
  if (!state.challenge?.pendingWinnerId) return fail('NO_PENDING_CHALLENGE');

  return finalizeChallengeWin(state, { now });
}

export function attemptSlap(
  state,
  playerId,
  { now = Date.now(), postWinGraceMs = 450 } = {},
) {
  if (state.status !== 'playing') return fail('GAME_NOT_ACTIVE');

  const player = getPlayerById(state, playerId);
  if (!player) return fail('PLAYER_NOT_FOUND');

  if (state.centerPile.length === 0) {
    return fail('EMPTY_PILE', { outcome: 'ignored' });
  }

  if (isMatchingPair(state.centerPile)) {
    const pileSize = state.centerPile.length;
    const reactionMs = Math.max(0, now - state.lastCardAt);
    const isComeback = player.eliminated;
    state.lastSlapWinAt = now;

    const { takenCount, wasComeback } = awardPileToPlayer(state, player, {
      now,
      event: {
        type: 'slap_won',
        playerId: player.id,
        playerName: player.name,
        reactionMs,
        message: isComeback
          ? `${player.name} çifti yakalayıp oyuna GERİ DÖNDÜ ve ${pileSize} kart aldı!`
          : `${player.name} çifti yakaladı ve ${pileSize} kart aldı!`,
      },
    });

    return {
      ok: true,
      outcome: 'slap_won',
      winnerId: player.id,
      takenCount,
      wasComeback,
      reactionMs,
    };
  }

  if (
    state.centerPile.length === 1 &&
    state.lastSlapWinAt > 0 &&
    now - state.lastSlapWinAt < postWinGraceMs
  ) {
    return fail('POST_WIN_GRACE', { outcome: 'ignored' });
  }

  return applyFalseSlapPenalty(state, player, now);
}

function applyFalseSlapPenalty(state, player, now) {
  if (player.deck.length === 0) {
    state.lastEvent = {
      type: 'false_slap',
      playerId: player.id,
      playerName: player.name,
      penaltyApplied: false,
      message: `${player.name} boş tokat attı (kartı yok).`,
      at: now,
    };
    return { ok: true, outcome: 'false_slap', penaltyApplied: false };
  }

  const penaltyCard = player.deck.shift();
  state.centerPile.unshift(penaltyCard);

  if (player.deck.length === 0) {
    player.eliminated = true;
  }

  if (player.eliminated && state.challenge?.targetId === player.id) {
    const challenger = getPlayerById(state, state.challenge.challengerId);
    if (challenger) {
      const pileSize = state.centerPile.length;
      awardPileToPlayer(state, challenger, {
        now,
        event: {
          type: 'false_slap_challenge_lost',
          playerId: player.id,
          playerName: player.name,
          winnerId: challenger.id,
          winnerName: challenger.name,
          message: `${player.name} hatalı tokatla son kartını yaktı — ${challenger.name} ${pileSize} kartı aldı!`,
        },
      });
      return { ok: true, outcome: 'false_slap', penaltyApplied: true, penaltyCard };
    }
  }

  if (player.eliminated && state.currentTurnPlayerId === player.id) {
    const nextActiveId = findNextActivePlayerId(state.players, player.id);
    state.currentTurnPlayerId = nextActiveId;
  }

  state.lastEvent = {
    type: 'false_slap',
    playerId: player.id,
    playerName: player.name,
    penaltyApplied: true,
    message: `${player.name} hatalı tokat attı! 1 kart ortanın altına gitti.`,
    at: now,
  };

  return { ok: true, outcome: 'false_slap', penaltyApplied: true, penaltyCard };
}

export function sanitizeStateForClient(state) {
  if (!state) return null;

  const pileCount = state.centerPile.length;
  const visiblePile = state.centerPile.slice(-VISIBLE_PILE_LIMIT);

  return {
    status: state.status,
    pileCount,
    visiblePile,
    hasMatchingPair: isMatchingPair(state.centerPile),
    currentTurnPlayerId: state.currentTurnPlayerId,
    challenge: state.challenge ? { ...state.challenge } : null,
    winnerId: state.winnerId,
    pileGeneration: state.pileGeneration,
    lastFlippedBy: state.lastFlippedBy,
    lastEvent: state.lastEvent ? { ...state.lastEvent } : null,
    players: state.players.map((p) => ({
      id: p.id,
      name: p.name,
      seatIndex: p.seatIndex,
      isBot: p.isBot,
      connected: p.connected,
      cardCount: p.deck.length,
      eliminated: p.eliminated,
    })),
  };
}
