import { describe, it, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { TableManager } from '../../shared/tableManager.js';

describe('KENT Table-Number Lobby (Masa kaçta oturmak istersin?)', () => {
  let manager;

  afterEach(() => {
    manager?.destroy();
  });

  it('seats first player on empty Table #3 as host, and joins second player who picks Table #3', () => {
    const delivered = [];
    manager = new TableManager({
      enableInterval: false,
      emitToClient: (clientId, msg) => delivered.push({ clientId, msg }),
    });

    manager.registerClient('c1');
    manager.registerClient('c2');

    // First player picks Table #3 -> creates Table #3 and sits in seat 1
    const first = manager.sitAtTable({ tableNumber: 3, clientId: 'c1', name: 'Ahmet' });
    assert.equal(first.ok, true);
    assert.equal(first.created, true);
    assert.equal(first.tableNumber, 3);
    assert.equal(first.snapshot.lobbyPlayers.length, 1);
    assert.equal(first.snapshot.hostId, first.playerId);

    // Second player also picks Table #3 -> joins the exact same Table #3
    const second = manager.sitAtTable({ tableNumber: 3, clientId: 'c2', name: 'Zeynep' });
    assert.equal(second.ok, true);
    assert.equal(second.created, false);
    assert.equal(second.tableNumber, 3);
    assert.equal(second.snapshot.lobbyPlayers.length, 2);
    assert.equal(second.snapshot.hostId, first.playerId);

    // Lobby summary accurately reflects Table #3 with 2/4 players
    const summary = manager.getLobbyTablesSummary();
    assert.equal(summary.length, 1);
    assert.equal(summary[0].tableNumber, 3);
    assert.equal(summary[0].playerCount, 2);

    // Invalid table numbers rejected cleanly
    assert.equal(manager.sitAtTable({ tableNumber: 0, clientId: 'c3', name: 'X' }).ok, false);
    assert.equal(manager.sitAtTable({ tableNumber: 1000, clientId: 'c3', name: 'X' }).ok, false);
    assert.ok(delivered.length > 0);
  });

  it('supports adding bots, starting 4-player game, rejecting late joiners, and rematch', () => {
    manager = new TableManager({ enableInterval: false });
    manager.registerClient('c1');

    const host = manager.sitAtTable({ tableNumber: 7, clientId: 'c1', name: 'Erim' });
    assert.equal(manager.startGame(7, host.playerId).ok, false);

    assert.equal(manager.addBot(7, host.playerId).ok, true);
    assert.equal(manager.addBot(7, host.playerId).ok, true);
    assert.equal(manager.addBot(7, host.playerId).ok, true);
    assert.equal(manager.addBot(7, host.playerId).ok, false); // 4/4 full

    // 5th human rejected because Table #7 is full
    const fifth = manager.sitAtTable({ tableNumber: 7, clientId: 'c5', name: 'Kerem' });
    assert.equal(fifth.ok, false);

    // Start game
    assert.equal(manager.startGame(7, host.playerId).ok, true);
    const table = manager.tables.get(7);
    assert.equal(table.status, 'playing');

    // Host flips first card
    const flipped = manager.handleFlip(7, host.playerId);
    assert.equal(flipped.ok, true);
    assert.equal(table.game.centerPile.length, 1);

    manager.clearTableTimers(table);

    // Rematch resets cleanly to 13 cards each
    table.status = 'finished';
    table.game.status = 'finished';
    assert.equal(manager.rematch(7, host.playerId).ok, true);
    assert.equal(table.status, 'playing');
    assert.equal(table.game.centerPile.length, 0);
    for (const p of table.game.players) {
      assert.equal(p.deck.length, 13);
    }
    manager.clearTableTimers(table);
  });

  it('transfers host on leave and deletes empty lobby table immediately', () => {
    manager = new TableManager({ enableInterval: false });
    const p1 = manager.sitAtTable({ tableNumber: 5, clientId: 'c1', name: 'Ali' });
    const p2 = manager.sitAtTable({ tableNumber: 5, clientId: 'c2', name: 'Veli' });

    manager.leaveTable('c1');
    assert.equal(manager.getTableCount(), 1);
    assert.equal(manager.tables.get(5).hostId, p2.playerId);

    manager.leaveTable('c2');
    assert.equal(manager.getTableCount(), 0);
    assert.notEqual(p1.playerId, p2.playerId);
  });
});

describe('Fair Slap Lag Compensation & Anti-Cheat Cap', () => {
  let manager;

  afterEach(() => {
    manager?.destroy();
  });

  function setupMatchingPairTable(slapCompWindowMs = 65) {
    manager = new TableManager({ enableInterval: false, slapCompWindowMs });
    manager.registerClient('c1');
    manager.registerClient('c2');

    const p1 = manager.sitAtTable({ tableNumber: 12, clientId: 'c1', name: 'FiberAhmet' });
    const p2 = manager.sitAtTable({ tableNumber: 12, clientId: 'c2', name: 'MobilZeynep' });
    manager.addBot(12, p1.playerId);
    manager.addBot(12, p1.playerId);
    manager.startGame(12, p1.playerId);

    const table = manager.tables.get(12);
    manager.clearTableTimers(table);
    table.game.centerPile = [
      { id: 'hearts-7', suit: 'hearts', rank: '7' },
      { id: 'spades-7', suit: 'spades', rank: '7' },
    ];
    table.game.lastCardAt = 900;
    return { table, p1, p2 };
  }

  it('awards slap to higher-ping player whose true compensated reaction time was faster', () => {
    const { table, p1, p2 } = setupMatchingPairTable(65);

    // Fiber player: 40 ms RTT -> 20 ms one-way compensation
    manager.recordClientRtt('c1', 40);
    // Mobile player: 120 ms RTT -> 60 ms one-way compensation
    manager.recordClientRtt('c2', 120);

    // Fiber arrives at t=1000 -> effective = 980
    const q1 = manager.handleSlap(12, p1.playerId, 1000);
    assert.equal(q1.outcome, 'slap_queued');
    // Mobile arrives 25 ms later at t=1025 -> effective = 965 (15 ms faster true reaction!)
    const q2 = manager.handleSlap(12, p2.playerId, 1025);
    assert.equal(q2.outcome, 'slap_queued');

    const resolved = manager.resolvePendingSlap(table);
    assert.equal(resolved.ok, true);
    assert.equal(resolved.outcome, 'slap_won');
    assert.equal(resolved.winnerId, p2.playerId);
    manager.clearTableTimers(table);
  });

  it('caps compensation at 60 ms so artificially lagging clients cannot cheat', () => {
    const { table, p1, p2 } = setupMatchingPairTable(65);

    manager.recordClientRtt('c1', 40); // comp = 20 ms
    manager.recordClientRtt('c2', 500); // capped at 60 ms (NOT 250 ms!)

    // p1 arrives at t=1000 -> effective = 980
    manager.handleSlap(12, p1.playerId, 1000);
    // p2 arrives 55 ms later at t=1055 -> effective = 1055 - 60 = 995 (loses to 980!)
    manager.handleSlap(12, p2.playerId, 1055);

    const resolved = manager.resolvePendingSlap(table);
    assert.equal(resolved.ok, true);
    assert.equal(resolved.winnerId, p1.playerId);
    manager.clearTableTimers(table);
  });

  it('resolves immediately with zero window delay when only 1 human is playing vs bots', () => {
    manager = new TableManager({ enableInterval: false, slapCompWindowMs: 65 });
    manager.registerClient('c1');
    const host = manager.sitAtTable({ tableNumber: 15, clientId: 'c1', name: 'Solo' });
    manager.addBot(15, host.playerId);
    manager.addBot(15, host.playerId);
    manager.addBot(15, host.playerId);
    manager.startGame(15, host.playerId);

    const table = manager.tables.get(15);
    manager.clearTableTimers(table);
    table.game.centerPile = [
      { id: 'hearts-9', suit: 'hearts', rank: '9' },
      { id: 'clubs-9', suit: 'clubs', rank: '9' },
    ];

    const res = manager.handleSlap(15, host.playerId, 2000);
    assert.equal(res.ok, true);
    assert.equal(res.outcome, 'slap_won'); // Instant, not queued!
    manager.clearTableTimers(table);
  });
});
