import { WebSocketServer } from 'ws';
import { URL } from 'node:url';
import { verifyToken } from './auth.js';
import { db } from './db.js';
import { formatMessage } from './routes/rooms.js';

// roomId -> Set<{ ws, user }>
const rooms = new Map();

function broadcast(roomId, payload, exceptWs = null) {
  const clients = rooms.get(roomId);
  if (!clients) return;
  const data = JSON.stringify(payload);
  for (const client of clients) {
    if (client.ws !== exceptWs && client.ws.readyState === 1) {
      client.ws.send(data);
    }
  }
}

function presenceList(roomId) {
  const clients = rooms.get(roomId);
  if (!clients) return [];
  const seen = new Map();
  for (const { user } of clients) {
    if (!seen.has(user.id)) seen.set(user.id, { id: user.id, name: user.name, avatarUrl: user.avatar_url || null });
  }
  return Array.from(seen.values());
}

function leave(ws, reason) {
  const info = ws._chatInfo;
  if (!info) return;
  const { roomId, user } = info;
  const set = rooms.get(roomId);
  if (!set) return;
  for (const client of set) {
    if (client.ws === ws) {
      set.delete(client);
      break;
    }
  }
  if (set.size === 0) rooms.delete(roomId);
  ws._chatInfo = null;
  broadcast(roomId, { type: 'presence', users: presenceList(roomId) });
  broadcast(roomId, { type: 'system', text: `${user.name} left${reason ? ` (${reason})` : ''}`, createdAt: Date.now() });
}

export function attachWebsocket(server) {
  const wss = new WebSocketServer({ noServer: true });

  server.on('upgrade', (req, socket, head) => {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname !== '/ws') {
      socket.destroy();
      return;
    }
    const token = url.searchParams.get('token');
    const roomId = url.searchParams.get('roomId');
    const payload = token ? verifyToken(token) : null;
    if (!payload || !roomId) {
      socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
      socket.destroy();
      return;
    }
    const user = db.prepare('SELECT id, name, email, avatar_url FROM users WHERE id = ?').get(payload.sub);
    const room = db.prepare('SELECT id FROM rooms WHERE id = ?').get(roomId);
    if (!user || !room) {
      socket.write('HTTP/1.1 404 Not Found\r\n\r\n');
      socket.destroy();
      return;
    }
    wss.handleUpgrade(req, socket, head, (ws) => {
      ws._chatInfo = { roomId, user };
      onConnection(ws);
    });
  });

  function onConnection(ws) {
    const { roomId, user } = ws._chatInfo;
    if (!rooms.has(roomId)) rooms.set(roomId, new Set());
    rooms.get(roomId).add({ ws, user });

    ws.send(JSON.stringify({ type: 'presence', users: presenceList(roomId) }));
    broadcast(
      roomId,
      { type: 'system', text: `${user.name} joined`, createdAt: Date.now() },
      ws
    );
    broadcast(roomId, { type: 'presence', users: presenceList(roomId) });

    ws.on('message', (raw) => {
      let msg;
      try {
        msg = JSON.parse(raw.toString());
      } catch {
        ws.send(JSON.stringify({ type: 'error', message: 'invalid JSON' }));
        return;
      }
      if (msg.type === 'message') {
        const text = (msg.text || '').toString().trim();
        if (!text) return;
        const now = Date.now();
        const info = db
          .prepare('INSERT INTO messages (room_id, user_id, text, created_at) VALUES (?, ?, ?, ?)')
          .run(roomId, user.id, text.slice(0, 2000), now);
        const row = db
          .prepare(
            `SELECT m.id, m.text, m.created_at, u.id AS user_id, u.name AS user_name, u.avatar_url AS user_avatar
             FROM messages m JOIN users u ON u.id = m.user_id WHERE m.id = ?`
          )
          .get(info.lastInsertRowid);
        broadcast(roomId, { type: 'message', message: formatMessage(row) });
      } else if (msg.type === 'typing') {
        broadcast(
          roomId,
          { type: 'typing', userId: user.id, name: user.name, isTyping: Boolean(msg.isTyping) },
          ws
        );
      } else if (msg.type === 'leave') {
        leave(ws, 'left');
        ws.close(1000, 'left');
      }
    });

    ws.on('close', () => leave(ws));
    ws.on('error', () => leave(ws));
  }
}
