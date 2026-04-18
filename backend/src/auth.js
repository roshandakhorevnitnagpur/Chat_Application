import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { nanoid } from 'nanoid';
import { config } from './config.js';
import { db } from './db.js';

export function hashPassword(plain) {
  return bcrypt.hashSync(plain, 10);
}

export function verifyPassword(plain, hash) {
  if (!hash) return false;
  return bcrypt.compareSync(plain, hash);
}

export function signToken(user) {
  return jwt.sign(
    { sub: user.id, email: user.email, name: user.name },
    config.jwtSecret,
    { expiresIn: '7d' }
  );
}

export function verifyToken(token) {
  try {
    return jwt.verify(token, config.jwtSecret);
  } catch {
    return null;
  }
}

export function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  const payload = token ? verifyToken(token) : null;
  if (!payload) return res.status(401).json({ error: 'Unauthorized' });
  const user = db.prepare('SELECT id, email, name, avatar_url FROM users WHERE id = ?').get(payload.sub);
  if (!user) return res.status(401).json({ error: 'Unauthorized' });
  req.user = user;
  next();
}

export function publicUser(u) {
  if (!u) return null;
  return { id: u.id, email: u.email, name: u.name, avatarUrl: u.avatar_url || null };
}

export function findOrCreateOAuthUser({ provider, providerId, email, name, avatarUrl }) {
  const existing = db
    .prepare('SELECT * FROM users WHERE provider = ? AND provider_id = ?')
    .get(provider, providerId);
  if (existing) return existing;

  if (email) {
    const byEmail = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
    if (byEmail) {
      db.prepare(
        'UPDATE users SET provider = ?, provider_id = ?, avatar_url = COALESCE(?, avatar_url) WHERE id = ?'
      ).run(provider, providerId, avatarUrl || null, byEmail.id);
      return db.prepare('SELECT * FROM users WHERE id = ?').get(byEmail.id);
    }
  }

  const id = nanoid(16);
  db.prepare(
    `INSERT INTO users (id, email, name, password_hash, provider, provider_id, avatar_url, created_at)
     VALUES (?, ?, ?, NULL, ?, ?, ?, ?)`
  ).run(id, email || null, name || 'User', provider, providerId, avatarUrl || null, Date.now());
  return db.prepare('SELECT * FROM users WHERE id = ?').get(id);
}
