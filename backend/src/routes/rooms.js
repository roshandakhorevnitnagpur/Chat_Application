import { Router } from 'express';
import { customAlphabet } from 'nanoid';
import { requireAuth } from '../auth.js';
import { db } from '../db.js';

const router = Router();

const roomIdGen = customAlphabet('ABCDEFGHJKMNPQRSTUVWXYZ23456789', 8);

router.post('/', requireAuth, (req, res) => {
  const name = (req.body?.name || 'Untitled room').toString().slice(0, 80);
  const id = roomIdGen();
  db.prepare(
    'INSERT INTO rooms (id, name, owner_id, created_at) VALUES (?, ?, ?, ?)'
  ).run(id, name, req.user.id, Date.now());
  res.json(db.prepare('SELECT * FROM rooms WHERE id = ?').get(id));
});

router.get('/:id', requireAuth, (req, res) => {
  const room = db.prepare('SELECT * FROM rooms WHERE id = ?').get(req.params.id);
  if (!room) return res.status(404).json({ error: 'room not found' });
  res.json(room);
});

router.get('/:id/messages', requireAuth, (req, res) => {
  const room = db.prepare('SELECT id FROM rooms WHERE id = ?').get(req.params.id);
  if (!room) return res.status(404).json({ error: 'room not found' });
  const limit = Math.min(Number(req.query.limit) || 100, 500);
  const rows = db
    .prepare(
      `SELECT m.id, m.text, m.created_at, u.id AS user_id, u.name AS user_name, u.avatar_url AS user_avatar
       FROM messages m
       JOIN users u ON u.id = m.user_id
       WHERE m.room_id = ?
       ORDER BY m.created_at ASC
       LIMIT ?`
    )
    .all(req.params.id, limit);
  res.json(rows.map(formatMessage));
});

export function formatMessage(row) {
  return {
    id: row.id,
    text: row.text,
    createdAt: row.created_at,
    user: { id: row.user_id, name: row.user_name, avatarUrl: row.user_avatar || null },
  };
}

export default router;
