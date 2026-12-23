import {
  createInitialGameState,
  flipCard,
  attemptSlap,
  resolveChallengeWin,
  isMatchingPair,
  sanitizeStateForClient,
} from './gameEngine.js';

const TABLE_IDLE_TTL_MS = 30 * 60 * 1000;
const CHALLENGE_RESOLVE_DELAY_MS = 1050;
const MIN_TABLE_NUMBER = 1;
const MAX_TABLE_NUMBER = 999;
const BOT_NAMES = ['Bot Zeynep', 'Bot Kerem', 'Bot Defne', 'Bot Emre', 'Bot Arda', 'Bot Elif'];

export const SLAP_COMP_WINDOW_MS = 65;
export const MAX_LAG_COMP_MS = 60;

function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function cleanName(raw) {
  const trimmed = String(raw ?? '').trim().slice(0, 16);
  return trimmed || 'Oyuncu';
}

function generateId(prefix = 'p') {
  const rand = Math.random().toString(36).slice(2, 10);
  const ts = Date.now().toString(36).slice(-4);
  return `${prefix}_${ts}${rand}`;
}

export function normalizeTableNumber(raw) {
  const num = Number.parseInt(String(raw ?? '').trim(), 10);
  if (!Number.isInteger(num) || num < MIN_TABLE_NUMBER || num > MAX_TABLE_NUMBER) {
    return null;
  }
  return num;
}

/**
 * Runtime-agnostic table manager (runs identically on Node.js `ws` AND Cloudflare Durable Objects).
 * Includes server-measured Fair Slap Lag Compensation (capped at 60 ms) for cross-network fairness.
 */
export class TableManager {
  constructor({
    emitToClient = () => {},
    enableInterval = true,
    slapCompWindowMs = SLAP_COMP_WINDOW_MS,
  } = {}) {
    this.emitToClient = emitToClient;
    this.slapCompWindowMs = slapCompWindowMs;
    this.clients = new Set();
    this.clientRttHistory = new Map(); // clientId -> number[] (last 3 server-measured RTTs)
    this.tables = new Map(); // tableNumber -> table object
    this.clientIndex = new Map(); // clientId -> { tableNumber, playerId }

    if (enableInterval) {
      this.cleanupInterval = setInterval(() => this.cleanupInactiveTables(), 60_000);
      this.cleanupInterval.unref?.();
    } else {
      this.cleanupInterval = null;
    }
  }

  destroy() {
    if (this.cleanupInterval) clearInterval(this.cleanupInterval);
    for (const table of this.tables.values()) {
      this.clearTableTimers(table);
    }
    this.tables.clear();
    this.clientIndex.clear();
    this.clientRttHistory.clear();
    this.clients.clear();
  }

  registerClient(clientId) {
    this.clients.add(clientId);
    this.emitToClient(clientId, {
      type: 'tables_list',
      tables: this.getLobbyTablesSummary(),
    });
  }

  unregisterClient(clientId) {
    this.clients.delete(clientId);
    this.clientRttHistory.delete(clientId);
    this.handleDisconnect(clientId);
  }

  /**
   * Records a server-verified RTT measurement (ms) for a connected client.
   */
  recordClientRtt(clientId, rttMs) {
    if (!Number.isFinite(rttMs) || rttMs < 0) return;
    const clamped = Math.min(Math.round(rttMs), 1000);
    const history = this.clientRttHistory.get(clientId) ?? [];
    history.push(clamped);
    if (history.length > 3) history.shift();
    this.clientRttHistory.set(clientId, history);
  }

  getClientRttMs(clientId) {
    const history = this.clientRttHistory.get(clientId);
    if (!history || history.length === 0) return 0;
    const sorted = history.slice().sort((a, b) => a - b);
    return sorted[Math.floor(sorted.length / 2)];
  }

  getPlayerLagCompMs(table, playerId) {
    const seat = table.players.find((p) => p.id === playerId);
    if (!seat || seat.isBot || !seat.clientId) return 0;
    const rtt = this.getClientRttMs(seat.clientId);
    return Math.min(Math.round(rtt / 2), MAX_LAG_COMP_MS);
  }

  getTableCount() {
    return this.tables.size;
  }

  getLobbyTablesSummary() {
    const list = [];
    for (const table of this.tables.values()) {
      list.push({
        tableNumber: table.tableNumber,
        status: table.status,
        playerCount: table.players.length,
        maxPlayers: 4,
        playerNames: table.players.map((p) => p.name),
      });
    }
    return list.sort((a, b) => a.tableNumber - b.tableNumber);
  }

  broadcastLobbyTables() {
    const payload = {
      type: 'tables_list',
      tables: this.getLobbyTablesSummary(),
    };
    for (const clientId of this.clients) {
      if (!this.clientIndex.has(clientId)) {
        this.emitToClient(clientId, payload);
      }
    }
  }

  sitAtTable({ tableNumber: rawNumber, clientId, name, playerId }) {
    const tableNumber = normalizeTableNumber(rawNumber);
    if (tableNumber === null) {
      return {
        ok: false,
        error: `Masa numarası ${MIN_TABLE_NUMBER} ile ${MAX_TABLE_NUMBER} arasında olmalı.`,
      };
    }

    const previous = this.clientIndex.get(clientId);
    if (previous && previous.tableNumber !== tableNumber) {
      this.leaveTable(clientId);
    }

    let table = this.tables.get(tableNumber);

    if (!table) {
      const id = playerId || generateId('p');
      table = {
        tableNumber,
        hostId: id,
        status: 'lobby',
        players: [
          {
            id,
            clientId,
            name: cleanName(name),
            isBot: false,
            connected: true,
          },
        ],
        game: null,
        pendingSlap: null,
        lastActivityAt: Date.now(),
        timers: {
          botTurn: null,
          botSlap: null,
          challengeResolve: null,
          slapWindow: null,
        },
      };
      this.tables.set(tableNumber, table);
      this.clientIndex.set(clientId, { tableNumber, playerId: id });
      this.broadcastTable(table);
      this.broadcastLobbyTables();
      return {
        ok: true,
        tableNumber,
        playerId: id,
        created: true,
        snapshot: this.getTableSnapshot(table),
      };
    }

    table.lastActivityAt = Date.now();

    const existing = playerId ? table.players.find((p) => p.id === playerId && !p.isBot) : null;
    if (existing) {
      existing.clientId = clientId;
      existing.connected = true;
      if (table.game) {
        const gp = table.game.players.find((p) => p.id === existing.id);
        if (gp) gp.connected = true;
      }
      this.clientIndex.set(clientId, { tableNumber, playerId: existing.id });
      this.broadcastTable(table);
      return {
        ok: true,
        tableNumber,
        playerId: existing.id,
        created: false,
        snapshot: this.getTableSnapshot(table),
      };
    }

    if (table.status !== 'lobby') {
      return {
        ok: false,
        error: `Masa ${tableNumber}'te oyun devam ediyor. Başka bir masa numarası seç.`,
      };
    }
    if (table.players.length >= 4) {
      return {
        ok: false,
        error: `Masa ${tableNumber} dolu (4/4). Başka bir masa numarası seç.`,
      };
    }

    const id = playerId || generateId('p');
    table.players.push({
      id,
      clientId,
      name: cleanName(name),
      isBot: false,
      connected: true,
    });
    this.clientIndex.set(clientId, { tableNumber, playerId: id });
    this.broadcastTable(table);
    this.broadcastLobbyTables();
    return {
      ok: true,
      tableNumber,
      playerId: id,
      created: false,
      snapshot: this.getTableSnapshot(table),
    };
  }

  addBot(tableNumber, requesterId) {
    const table = this.tables.get(normalizeTableNumber(tableNumber));
    if (!table) return { ok: false, error: 'Masa bulunamadı.' };
    if (table.status !== 'lobby') return { ok: false, error: 'Oyun başladıktan sonra bot eklenemez.' };
    if (table.hostId !== requesterId) return { ok: false, error: 'Sadece masa kurucusu bot ekleyebilir.' };
    if (table.players.length >= 4) return { ok: false, error: 'Masa zaten 4 kişiye ulaştı.' };

    const usedNames = new Set(table.players.map((p) => p.name));
    const botName = BOT_NAMES.find((n) => !usedNames.has(n)) ?? `Bot ${table.players.length + 1}`;

    table.players.push({
      id: generateId('bot'),
      clientId: null,
      name: botName,
      isBot: true,
      connected: true,
    });
    table.lastActivityAt = Date.now();
    this.broadcastTable(table);
    this.broadcastLobbyTables();
    return { ok: true, snapshot: this.getTableSnapshot(table) };
  }

  removeBot(tableNumber, requesterId, botId) {
    const table = this.tables.get(normalizeTableNumber(tableNumber));
    if (!table) return { ok: false, error: 'Masa bulunamadı.' };
    if (table.status !== 'lobby') return { ok: false, error: 'Oyun devam ederken bot çıkarılamaz.' };
    if (table.hostId !== requesterId) return { ok: false, error: 'Sadece masa kurucusu bot çıkarabilir.' };

    const index = table.players.findIndex((p) => p.id === botId && p.isBot);
    if (index === -1) return { ok: false, error: 'Bot bulunamadı.' };

    table.players.splice(index, 1);
    table.lastActivityAt = Date.now();
    this.broadcastTable(table);
    this.broadcastLobbyTables();
    return { ok: true, snapshot: this.getTableSnapshot(table) };
  }

  startGame(tableNumber, requesterId) {
    const table = this.tables.get(normalizeTableNumber(tableNumber));
    if (!table) return { ok: false, error: 'Masa bulunamadı.' };
    if (table.hostId !== requesterId) return { ok: false, error: 'Oyunu sadece masa kurucusu başlatabilir.' };
    if (table.players.length !== 4) {
      return { ok: false, error: 'Oyunu başlatmak için 4 oyuncu gerekli (Bot ekleyebilirsin).' };
    }

    this.clearTableTimers(table);
    table.status = 'playing';
    table.game = createInitialGameState(table.players);
    table.lastActivityAt = Date.now();

    this.broadcastTable(table);
    this.broadcastLobbyTables();
    this.scheduleAutomation(table);
    return { ok: true };
  }

  rematch(tableNumber, requesterId) {
    const table = this.tables.get(normalizeTableNumber(tableNumber));
    if (!table) return { ok: false, error: 'Masa bulunamadı.' };
    if (table.status !== 'finished') return { ok: false, error: 'Oyun henüz bitmedi.' };
    if (!table.players.some((p) => p.id === requesterId)) {
      return { ok: false, error: 'Bu masada oturmuyorsun.' };
    }

    this.clearTableTimers(table);
    table.status = 'playing';
    table.game = createInitialGameState(table.players);
    table.lastActivityAt = Date.now();

    this.broadcastTable(table);
    this.broadcastLobbyTables();
    this.scheduleAutomation(table);
    return { ok: true };
  }

  handleFlip(tableNumber, playerId) {
    const table = this.tables.get(normalizeTableNumber(tableNumber));
    if (!table || !table.game || table.status !== 'playing') {
      return { ok: false, reason: 'GAME_NOT_ACTIVE' };
    }
    if (table.pendingSlap) {
      return { ok: false, reason: 'SLAP_RESOLVING' };
    }

    const result = flipCard(table.game, playerId, {
      now: Date.now(),
      deferChallengeWin: true,
    });
    if (!result.ok) return result;

    table.lastActivityAt = Date.now();
    if (table.game.status === 'finished') {
      table.status = 'finished';
      this.broadcastLobbyTables();
    }

    this.broadcastTable(table, { action: 'flip', actorId: playerId, result });
    this.scheduleAutomation(table);
    return result;
  }

  handleSlap(tableNumber, playerId, arrivalTimestamp = Date.now()) {
    const table = this.tables.get(normalizeTableNumber(tableNumber));
    if (!table || !table.game || table.status !== 'playing') {
      return { ok: false, reason: 'GAME_NOT_ACTIVE' };
    }

    const game = table.game;
    const isValidPair = isMatchingPair(game.centerPile);
    const activeHumans = table.players.filter((p) => !p.isBot && p.connected).length;

    // Immediate execution for false slaps, empty piles, or solo-vs-bots tables (0 ms extra delay).
    if (!isValidPair || activeHumans < 2 || this.slapCompWindowMs <= 0) {
      return this.executeSlapNow(table, playerId, arrivalTimestamp);
    }

    // Multi-human fair slap window: compare server-measured lag-compensated reaction times.
    const compMs = this.getPlayerLagCompMs(table, playerId);
    const entry = {
      playerId,
      arrivalTimestamp,
      compMs,
      effectiveTimestamp: arrivalTimestamp - compMs,
    };

    if (!table.pendingSlap || table.pendingSlap.pileGeneration !== game.pileGeneration) {
      if (table.timers.slapWindow) clearTimeout(table.timers.slapWindow);
      if (table.timers.challengeResolve) {
        clearTimeout(table.timers.challengeResolve);
        table.timers.challengeResolve = null;
      }

      table.pendingSlap = {
        pileGeneration: game.pileGeneration,
        entries: [entry],
      };

      const expectedGeneration = game.pileGeneration;
      table.timers.slapWindow = setTimeout(() => {
        if (table.pendingSlap?.pileGeneration !== expectedGeneration) return;
        this.resolvePendingSlap(table);
      }, this.slapCompWindowMs);

      return { ok: true, outcome: 'slap_queued', compMs };
    }

    // Add contending human/bot slapper to the open 65 ms fairness window (ignore duplicate presses).
    const alreadyEntered = table.pendingSlap.entries.some((e) => e.playerId === playerId);
    if (!alreadyEntered) {
      table.pendingSlap.entries.push(entry);
    }
    return { ok: true, outcome: 'slap_queued', compMs };
  }

  resolvePendingSlap(table) {
    const pending = table.pendingSlap;
    table.pendingSlap = null;
    if (table.timers.slapWindow) {
      clearTimeout(table.timers.slapWindow);
      table.timers.slapWindow = null;
    }

    if (!pending || pending.entries.length === 0) return null;
    if (!table.game || table.status !== 'playing') return null;
    if (table.game.pileGeneration !== pending.pileGeneration) return null;

    const sorted = pending.entries.slice().sort((a, b) => {
      if (a.effectiveTimestamp !== b.effectiveTimestamp) {
        return a.effectiveTimestamp - b.effectiveTimestamp;
      }
      return a.arrivalTimestamp - b.arrivalTimestamp;
    });

    const winner = sorted[0];
    return this.executeSlapNow(table, winner.playerId, winner.effectiveTimestamp);
  }

  executeSlapNow(table, playerId, timestamp) {
    const result = attemptSlap(table.game, playerId, { now: timestamp });
    if (!result.ok) return result;

    table.lastActivityAt = Date.now();
    if (table.game.status === 'finished') {
      table.status = 'finished';
      this.broadcastLobbyTables();
    }

    this.broadcastTable(table, { action: 'slap', actorId: playerId, result });
    this.scheduleAutomation(table);
    return result;
  }

  leaveTable(clientId) {
    const entry = this.clientIndex.get(clientId);
    if (!entry) return;
    this.clientIndex.delete(clientId);

    const table = this.tables.get(entry.tableNumber);
    if (!table) return;

    if (table.status === 'lobby') {
      table.players = table.players.filter((p) => p.id !== entry.playerId);
      const nextHuman = table.players.find((p) => !p.isBot);
      if (!nextHuman) {
        this.deleteTable(table.tableNumber);
        this.broadcastLobbyTables();
        return;
      }
      if (table.hostId === entry.playerId) {
        table.hostId = nextHuman.id;
      }
      this.broadcastTable(table);
      this.broadcastLobbyTables();
      return;
    }

    const player = table.players.find((p) => p.id === entry.playerId);
    if (player) {
      player.connected = false;
      player.clientId = null;
      player.isBot = true;
      player.name = `${player.name} (Bot)`;
    }
    if (table.game) {
      const gp = table.game.players.find((p) => p.id === entry.playerId);
      if (gp) {
        gp.connected = false;
        gp.isBot = true;
        gp.name = `${gp.name} (Bot)`;
      }
    }

    const hasConnectedHuman = table.players.some((p) => !p.isBot && p.connected);
    if (!hasConnectedHuman) {
      this.deleteTable(table.tableNumber);
      this.broadcastLobbyTables();
      return;
    }

    if (table.hostId === entry.playerId) {
      const nextHost = table.players.find((p) => !p.isBot && p.connected);
      if (nextHost) table.hostId = nextHost.id;
    }

    this.broadcastTable(table);
    this.broadcastLobbyTables();
    this.scheduleAutomation(table);
  }

  handleDisconnect(clientId) {
    const entry = this.clientIndex.get(clientId);
    if (!entry) return;
    this.clientIndex.delete(clientId);

    const table = this.tables.get(entry.tableNumber);
    if (!table) return;

    if (table.status === 'lobby') {
      table.players = table.players.filter((p) => p.id !== entry.playerId);
      const nextHuman = table.players.find((p) => !p.isBot);
      if (!nextHuman) {
        this.deleteTable(table.tableNumber);
        this.broadcastLobbyTables();
        return;
      }
      if (table.hostId === entry.playerId) {
        table.hostId = nextHuman.id;
      }
      this.broadcastTable(table);
      this.broadcastLobbyTables();
      return;
    }

    const player = table.players.find((p) => p.id === entry.playerId);
    if (player) {
      player.connected = false;
      player.clientId = null;
    }
    if (table.game) {
      const gp = table.game.players.find((p) => p.id === entry.playerId);
      if (gp) gp.connected = false;
    }

    const anyHumanOnline = table.players.some((p) => !p.isBot && p.connected);
    if (!anyHumanOnline) {
      table.lastActivityAt = Date.now() - (TABLE_IDLE_TTL_MS - 60_000);
    }

    this.broadcastTable(table);
  }

  scheduleAutomation(table) {
    this.clearTableTimers(table);
    if (table.status !== 'playing' || !table.game) return;

    const game = table.game;

    if (isMatchingPair(game.centerPile)) {
      const bots = game.players.filter((p) => p.isBot);
      if (bots.length > 0) {
        const chosenBot = bots[randomInt(0, bots.length - 1)];
        const reactionDelay = randomInt(760, 1420);
        const expectedGeneration = game.pileGeneration;

        table.timers.botSlap = setTimeout(() => {
          if (table.status !== 'playing' || !table.game) return;
          if (table.game.pileGeneration !== expectedGeneration) return;
          this.handleSlap(table.tableNumber, chosenBot.id, Date.now());
        }, reactionDelay);
      }
    }

    if (game.challenge?.pendingWinnerId) {
      const expectedGeneration = game.pileGeneration;
      table.timers.challengeResolve = setTimeout(() => {
        if (table.status !== 'playing' || !table.game) return;
        if (table.game.pileGeneration !== expectedGeneration) return;
        if (table.pendingSlap) return;
        if (!table.game.challenge?.pendingWinnerId) return;

        const res = resolveChallengeWin(table.game, { now: Date.now() });
        if (!res.ok) return;
        if (table.game.status === 'finished') {
          table.status = 'finished';
          this.broadcastLobbyTables();
        }
        this.broadcastTable(table, { action: 'challenge_resolved', result: res });
        this.scheduleAutomation(table);
      }, CHALLENGE_RESOLVE_DELAY_MS);
      return;
    }

    const turnPlayer = game.players.find((p) => p.id === game.currentTurnPlayerId);
    if (turnPlayer?.isBot && turnPlayer.deck.length > 0) {
      const flipDelay = randomInt(680, 1080);
      table.timers.botTurn = setTimeout(() => {
        if (table.status !== 'playing' || !table.game) return;
        if (table.game.currentTurnPlayerId !== turnPlayer.id) return;
        this.handleFlip(table.tableNumber, turnPlayer.id);
      }, flipDelay);
    }
  }

  clearTableTimers(table) {
    if (!table?.timers) return;
    if (table.timers.botTurn) clearTimeout(table.timers.botTurn);
    if (table.timers.botSlap) clearTimeout(table.timers.botSlap);
    if (table.timers.challengeResolve) clearTimeout(table.timers.challengeResolve);
    if (table.timers.slapWindow) clearTimeout(table.timers.slapWindow);
    table.timers.botTurn = null;
    table.timers.botSlap = null;
    table.timers.challengeResolve = null;
    table.timers.slapWindow = null;
    table.pendingSlap = null;
  }

  deleteTable(tableNumber) {
    const table = this.tables.get(tableNumber);
    if (!table) return;
    this.clearTableTimers(table);
    this.tables.delete(tableNumber);
  }

  cleanupInactiveTables() {
    const now = Date.now();
    let changed = false;
    for (const [tableNumber, table] of this.tables.entries()) {
      if (now - table.lastActivityAt > TABLE_IDLE_TTL_MS) {
        this.deleteTable(tableNumber);
        changed = true;
      }
    }
    if (changed) this.broadcastLobbyTables();
  }

  getTableSnapshot(table) {
    return {
      tableNumber: table.tableNumber,
      hostId: table.hostId,
      status: table.status,
      lobbyPlayers: table.players.map((p, idx) => ({
        id: p.id,
        name: p.name,
        seatIndex: idx,
        isBot: p.isBot,
        connected: p.connected,
      })),
      game: sanitizeStateForClient(table.game),
    };
  }

  broadcastTable(table, meta = null) {
    const payload = {
      type: 'table_state',
      ...this.getTableSnapshot(table),
      meta,
    };
    for (const player of table.players) {
      if (player.clientId && player.connected) {
        this.emitToClient(player.clientId, payload);
      }
    }
  }

  handleMessage(clientId, msg) {
    if (!msg || typeof msg.type !== 'string') return;
    const reqId = msg.reqId;

    const reply = (data) => {
      if (reqId) {
        this.emitToClient(clientId, { type: 'ack', reqId, data });
      }
    };

    switch (msg.type) {
      case 'ping_check':
        this.emitToClient(clientId, { type: 'pong_check', t: msg.t, serverTs: Date.now() });
        return;

      case 'get_tables':
        this.emitToClient(clientId, {
          type: 'tables_list',
          tables: this.getLobbyTablesSummary(),
        });
        return;

      case 'sit_at_table':
        reply(
          this.sitAtTable({
            tableNumber: msg.tableNumber,
            clientId,
            name: msg.name,
            playerId: msg.playerId,
          }),
        );
        return;

      case 'add_bot':
        reply(this.addBot(msg.tableNumber, msg.playerId));
        return;

      case 'remove_bot':
        reply(this.removeBot(msg.tableNumber, msg.playerId, msg.botId));
        return;

      case 'start_game':
        reply(this.startGame(msg.tableNumber, msg.playerId));
        return;

      case 'rematch':
        reply(this.rematch(msg.tableNumber, msg.playerId));
        return;

      case 'flip_card':
        reply(this.handleFlip(msg.tableNumber, msg.playerId));
        return;

      case 'slap':
        reply(this.handleSlap(msg.tableNumber, msg.playerId, Date.now()));
        return;

      case 'leave_table':
        this.leaveTable(clientId);
        this.emitToClient(clientId, {
          type: 'tables_list',
          tables: this.getLobbyTablesSummary(),
        });
        reply({ ok: true });
        return;

      default:
        return;
    }
  }
}
