import { useCallback, useEffect, useRef, useState } from 'react';

const PLAYER_ID_KEY = 'kent_player_id';
const NICKNAME_KEY = 'kent_nickname';

function getStoredValue(storage, key, fallback = '') {
  try {
    return storage.getItem(key) || fallback;
  } catch {
    return fallback;
  }
}

function setStoredValue(storage, key, value) {
  try {
    if (value) storage.setItem(key, value);
    else storage.removeItem(key);
  } catch {
    // Ignore storage errors
  }
}

function buildWebSocketUrl() {
  const custom = import.meta.env.VITE_WS_URL;
  if (custom) return custom;
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${protocol}//${window.location.host}/ws`;
}

export function useSocket() {
  const wsRef = useRef(null);
  const pendingRef = useRef(new Map());
  const reqSeqRef = useRef(1);
  const reconnectTimerRef = useRef(null);
  const activeTableRef = useRef(null);
  const nicknameRef = useRef('');
  const playerIdRef = useRef('');

  const [connected, setConnected] = useState(false);
  const [pingMs, setPingMs] = useState(null);
  const [tablesList, setTablesList] = useState([]);
  const [table, setTable] = useState(null);
  const [playerId, setPlayerId] = useState(() =>
    getStoredValue(sessionStorage, PLAYER_ID_KEY, ''),
  );
  const [nickname, setNicknameState] = useState(() =>
    getStoredValue(localStorage, NICKNAME_KEY, ''),
  );

  useEffect(() => {
    activeTableRef.current = table?.tableNumber ?? null;
  }, [table?.tableNumber]);

  useEffect(() => {
    nicknameRef.current = nickname;
  }, [nickname]);

  useEffect(() => {
    playerIdRef.current = playerId;
  }, [playerId]);

  const setNickname = useCallback((value) => {
    setNicknameState(value);
    setStoredValue(localStorage, NICKNAME_KEY, value.trim());
  }, []);

  const sendRaw = useCallback((payload) => {
    const ws = wsRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) return false;
    ws.send(JSON.stringify(payload));
    return true;
  }, []);

  const sendWithAck = useCallback((payload) => {
    return new Promise((resolve) => {
      const ws = wsRef.current;
      if (!ws || ws.readyState !== WebSocket.OPEN) {
        resolve({ ok: false, error: 'Sunucuya bağlanılamadı.' });
        return;
      }

      const reqId = `r${reqSeqRef.current++}`;
      const timer = setTimeout(() => {
        pendingRef.current.delete(reqId);
        resolve({ ok: false, error: 'İstek zaman aşımına uğradı.' });
      }, 5000);

      pendingRef.current.set(reqId, (data) => {
        clearTimeout(timer);
        resolve(data ?? { ok: false, error: 'Beklenmeyen yanıt.' });
      });

      ws.send(JSON.stringify({ ...payload, reqId }));
    });
  }, []);

  useEffect(() => {
    let closedByEffect = false;
    let pingTimer = null;

    const connect = () => {
      if (closedByEffect) return;
      const ws = new WebSocket(buildWebSocketUrl());
      wsRef.current = ws;
      const pingWindow = [];

      const sendPing = () => {
        if (ws.readyState !== WebSocket.OPEN) return;
        ws.send(`p:${performance.now()}`);
      };

      const recordPingSample = (rtt) => {
        pingWindow.push(rtt);
        if (pingWindow.length > 3) pingWindow.shift();
        const sorted = pingWindow.slice().sort((a, b) => a - b);
        setPingMs(sorted[Math.floor(sorted.length / 2)]);
      };

      ws.addEventListener('open', () => {
        setConnected(true);
        sendPing();

        // Automatically rejoin active table after transient drop
        if (activeTableRef.current && playerIdRef.current) {
          ws.send(
            JSON.stringify({
              type: 'sit_at_table',
              tableNumber: activeTableRef.current,
              name: nicknameRef.current || 'Oyuncu',
              playerId: playerIdRef.current,
            }),
          );
        }

        pingTimer = setInterval(sendPing, 3500);
      });

      ws.addEventListener('message', (event) => {
        const raw = String(event.data);

        // Echo server-initiated RTT probe immediately ("s:<ts>" -> "r:<ts>") for fair slap compensation
        if (raw.charCodeAt(0) === 115 && raw.charCodeAt(1) === 58) {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(`r${raw.slice(1)}`);
          }
          return;
        }

        if (raw.charCodeAt(0) === 113 && raw.charCodeAt(1) === 58) {
          const sentAt = Number(raw.slice(2));
          if (Number.isFinite(sentAt)) {
            recordPingSample(Math.max(1, Math.round(performance.now() - sentAt)));
          }
          return;
        }

        let msg;
        try {
          msg = JSON.parse(raw);
        } catch {
          return;
        }

        if (msg.type === 'pong_check' && typeof msg.t === 'number') {
          recordPingSample(Math.max(1, Math.round(performance.now() - msg.t)));
          return;
        }

        if (msg.type === 'tables_list' && Array.isArray(msg.tables)) {
          setTablesList(msg.tables);
          return;
        }

        if (msg.type === 'table_state') {
          setTable(msg);
          return;
        }

        if (msg.type === 'ack' && msg.reqId) {
          const cb = pendingRef.current.get(msg.reqId);
          if (cb) {
            pendingRef.current.delete(msg.reqId);
            cb(msg.data);
          }
        }
      });

      ws.addEventListener('close', () => {
        if (pingTimer) clearInterval(pingTimer);
        setConnected(false);
        setPingMs(null);

        for (const cb of pendingRef.current.values()) {
          cb({ ok: false, error: 'Bağlantı kesildi.' });
        }
        pendingRef.current.clear();

        if (!closedByEffect) {
          reconnectTimerRef.current = setTimeout(connect, 900);
        }
      });
    };

    connect();

    return () => {
      closedByEffect = true;
      if (pingTimer) clearInterval(pingTimer);
      if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current);
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, []);

  const sitAtTable = useCallback(
    async (tableNumber, name) => {
      const res = await sendWithAck({
        type: 'sit_at_table',
        tableNumber,
        name,
        playerId: playerId || undefined,
      });
      if (res.ok) {
        setPlayerId(res.playerId);
        setStoredValue(sessionStorage, PLAYER_ID_KEY, res.playerId);
        setTable(res.snapshot);
      }
      return res;
    },
    [sendWithAck, playerId],
  );

  const addBot = useCallback(async () => {
    if (!table) return { ok: false };
    return sendWithAck({ type: 'add_bot', tableNumber: table.tableNumber, playerId });
  }, [sendWithAck, table, playerId]);

  const removeBot = useCallback(
    async (botId) => {
      if (!table) return { ok: false };
      return sendWithAck({ type: 'remove_bot', tableNumber: table.tableNumber, playerId, botId });
    },
    [sendWithAck, table, playerId],
  );

  const startGame = useCallback(async () => {
    if (!table) return { ok: false };
    return sendWithAck({ type: 'start_game', tableNumber: table.tableNumber, playerId });
  }, [sendWithAck, table, playerId]);

  const rematch = useCallback(async () => {
    if (!table) return { ok: false };
    return sendWithAck({ type: 'rematch', tableNumber: table.tableNumber, playerId });
  }, [sendWithAck, table, playerId]);

  const flipCard = useCallback(() => {
    if (!table) return;
    sendRaw({ type: 'flip_card', tableNumber: table.tableNumber, playerId });
  }, [sendRaw, table, playerId]);

  const slap = useCallback(() => {
    if (!table) return;
    sendRaw({ type: 'slap', tableNumber: table.tableNumber, playerId });
  }, [sendRaw, table, playerId]);

  const leaveTable = useCallback(() => {
    sendRaw({ type: 'leave_table' });
    setTable(null);
  }, [sendRaw]);

  return {
    connected,
    pingMs,
    tablesList,
    table,
    playerId,
    nickname,
    setNickname,
    sitAtTable,
    addBot,
    removeBot,
    startGame,
    rematch,
    flipCard,
    slap,
    leaveTable,
  };
}
