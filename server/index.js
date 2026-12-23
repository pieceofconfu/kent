import http from 'node:http';
import crypto from 'node:crypto';
import express from 'express';
import cors from 'cors';
import { WebSocket, WebSocketServer } from 'ws';
import { TableManager } from '../shared/tableManager.js';

const PORT = Number(process.env.PORT || 3001);
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || '*';

const app = express();
app.use(cors({ origin: CLIENT_ORIGIN === '*' ? true : CLIENT_ORIGIN.split(',') }));
app.use(express.json());

const httpServer = http.createServer(app);
const wss = new WebSocketServer({
  server: httpServer,
  path: '/ws',
  perMessageDeflate: false,
});

const sockets = new Map();
const pendingServerPings = new Map();
const tables = new TableManager({
  emitToClient(clientId, payload) {
    const ws = sockets.get(clientId);
    if (!ws || ws.readyState !== WebSocket.OPEN) return;
    ws.send(JSON.stringify(payload));
  },
});

function issueServerPing(clientId, ws) {
  if (ws.readyState !== WebSocket.OPEN) return;
  const now = Date.now();
  pendingServerPings.set(clientId, now);
  ws.send(`s:${now}`);
}

app.get('/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'kent-server',
    fairSlapComp: true,
    activeTables: tables.getTableCount(),
    connectedClients: sockets.size,
    uptimeSec: Math.round(process.uptime()),
  });
});

wss.on('connection', (ws) => {
  const clientId = `ws_${crypto.randomBytes(6).toString('hex')}`;
  sockets.set(clientId, ws);
  tables.registerClient(clientId);
  issueServerPing(clientId, ws);

  ws.on('message', (raw) => {
    const text = String(raw);

    if (text.charCodeAt(0) === 112 && text.charCodeAt(1) === 58) {
      ws.send(`q${text.slice(1)}`);
      issueServerPing(clientId, ws);
      return;
    }

    if (text.charCodeAt(0) === 114 && text.charCodeAt(1) === 58) {
      const expected = pendingServerPings.get(clientId);
      const echoed = Number(text.slice(2));
      if (expected && echoed === expected) {
        pendingServerPings.delete(clientId);
        tables.recordClientRtt(clientId, Math.max(1, Date.now() - expected));
      }
      return;
    }

    try {
      const parsed = JSON.parse(text);
      tables.handleMessage(clientId, parsed);
    } catch {
      // Ignore malformed JSON frames
    }
  });

  const cleanup = () => {
    if (!sockets.has(clientId)) return;
    sockets.delete(clientId);
    pendingServerPings.delete(clientId);
    tables.unregisterClient(clientId);
  };

  ws.on('close', cleanup);
  ws.on('error', cleanup);
});

httpServer.listen(PORT, '0.0.0.0', () => {
  console.log(`KENT server listening on http://0.0.0.0:${PORT} (WebSocket: /ws)`);
});
