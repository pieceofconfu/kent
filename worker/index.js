import { TableManager } from '../shared/tableManager.js';

const HUB_NAME = 'kent-hub-weur-v4';
const HUB_LOCATION_HINT = 'weur'; // Western Europe — co-located directly with FRA edge POP

/**
 * Cloudflare Durable Object: 7/24 global KENT game hub (Free Plan compatible).
 * Supports server-verified RTT probes ("s:<ts>" / "r:<ts>") for tamper-proof Fair Slap Lag Compensation.
 */
export class KentHub {
  constructor(state) {
    this.state = state;
    this.sockets = new Map();
    this.pendingServerPings = new Map(); // clientId -> last issued server ping timestamp
    this.nextClientSeq = 1;
    this.manager = new TableManager({
      enableInterval: false,
      emitToClient: (clientId, payload) => {
        const ws = this.sockets.get(clientId);
        if (!ws || ws.readyState !== WebSocket.OPEN) return;
        try {
          ws.send(JSON.stringify(payload));
        } catch {
          // Ignore broken pipe; close event will clean up
        }
      },
    });
  }

  issueServerPing(clientId, ws) {
    const now = Date.now();
    this.pendingServerPings.set(clientId, now);
    try {
      ws.send(`s:${now}`);
    } catch {
      // Ignore closed socket
    }
  }

  async fetch(request) {
    const url = new URL(request.url);

    if (url.pathname === '/health') {
      return Response.json({
        ok: true,
        service: 'kent-cloudflare-hub',
        regionHint: HUB_LOCATION_HINT,
        edgeColo: request.cf?.colo ?? 'unknown',
        fairSlapComp: true,
        activeTables: this.manager.getTableCount(),
        connectedClients: this.sockets.size,
      });
    }

    if (request.headers.get('Upgrade') !== 'websocket') {
      return new Response('WebSocket upgrade required', { status: 426 });
    }

    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    server.accept();

    const clientId = `cf_${Date.now().toString(36)}_${this.nextClientSeq++}`;
    this.sockets.set(clientId, server);
    this.manager.registerClient(clientId);
    this.manager.cleanupInactiveTables();
    this.issueServerPing(clientId, server);

    server.addEventListener('message', (event) => {
      const raw = String(event.data);

      // Client ping -> echo back immediately & trigger a fresh server-verified RTT probe
      if (raw.charCodeAt(0) === 112 && raw.charCodeAt(1) === 58) {
        server.send(`q${raw.slice(1)}`);
        this.issueServerPing(clientId, server);
        return;
      }

      // Server-verified RTT reply: "r:<issuedTs>"
      if (raw.charCodeAt(0) === 114 && raw.charCodeAt(1) === 58) {
        const expected = this.pendingServerPings.get(clientId);
        const echoed = Number(raw.slice(2));
        if (expected && echoed === expected) {
          this.pendingServerPings.delete(clientId);
          this.manager.recordClientRtt(clientId, Math.max(1, Date.now() - expected));
        }
        return;
      }

      try {
        const parsed = JSON.parse(raw);
        this.manager.handleMessage(clientId, parsed);
      } catch {
        // Ignore malformed JSON frames
      }
    });

    const cleanup = () => {
      if (!this.sockets.has(clientId)) return;
      this.sockets.delete(clientId);
      this.pendingServerPings.delete(clientId);
      this.manager.unregisterClient(clientId);
    };

    server.addEventListener('close', cleanup);
    server.addEventListener('error', cleanup);

    return new Response(null, { status: 101, webSocket: client });
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === '/ws' || url.pathname === '/health') {
      const hubId = env.KENT_HUB.idFromName(HUB_NAME);
      const stub = env.KENT_HUB.get(hubId, { locationHint: HUB_LOCATION_HINT });
      return stub.fetch(request);
    }

    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }

    return new Response('KENT Cloudflare Worker aktif.', { status: 200 });
  },
};
