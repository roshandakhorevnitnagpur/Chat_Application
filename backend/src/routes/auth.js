import { Router } from 'express';
import { nanoid } from 'nanoid';
import passport from 'passport';
import { Strategy as GoogleStrategy } from 'passport-google-oauth20';
import { Strategy as GitHubStrategy } from 'passport-github2';
import {
  findOrCreateOAuthUser,
  hashPassword,
  publicUser,
  requireAuth,
  signToken,
  verifyPassword,
} from '../auth.js';
import { config, providersEnabled } from '../config.js';
import { db } from '../db.js';

const router = Router();

router.get('/providers', (_req, res) => {
  res.json(providersEnabled);
});

router.post('/signup', (req, res) => {
  const { email, password, name } = req.body || {};
  if (!email || !password || !name) {
    return res.status(400).json({ error: 'email, password and name are required' });
  }
  if (password.length < 6) {
    return res.status(400).json({ error: 'password must be at least 6 characters' });
  }
  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (existing) return res.status(409).json({ error: 'email already registered' });

  const id = nanoid(16);
  db.prepare(
    `INSERT INTO users (id, email, name, password_hash, provider, provider_id, created_at)
     VALUES (?, ?, ?, ?, 'local', NULL, ?)`
  ).run(id, email, name, hashPassword(password), Date.now());
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
  res.json({ token: signToken(user), user: publicUser(user) });
});

router.post('/login', (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) return res.status(400).json({ error: 'email and password are required' });
  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
  if (!user || !verifyPassword(password, user.password_hash)) {
    return res.status(401).json({ error: 'invalid credentials' });
  }
  res.json({ token: signToken(user), user: publicUser(user) });
});

router.get('/me', requireAuth, (req, res) => {
  res.json({ user: publicUser(req.user) });
});

if (providersEnabled.google) {
  passport.use(
    new GoogleStrategy(
      {
        clientID: config.google.clientId,
        clientSecret: config.google.clientSecret,
        callbackURL: `${config.oauthCallbackBase}/api/auth/google/callback`,
      },
      (_accessToken, _refreshToken, profile, done) => {
        const user = findOrCreateOAuthUser({
          provider: 'google',
          providerId: profile.id,
          email: profile.emails?.[0]?.value,
          name: profile.displayName || 'Google user',
          avatarUrl: profile.photos?.[0]?.value,
        });
        done(null, user);
      }
    )
  );

  router.get('/google', passport.authenticate('google', { scope: ['profile', 'email'], session: false }));
  router.get(
    '/google/callback',
    passport.authenticate('google', { session: false, failureRedirect: `${config.clientOrigin}/login?error=google` }),
    (req, res) => {
      const token = signToken(req.user);
      res.redirect(`${config.clientOrigin}/oauth?token=${encodeURIComponent(token)}`);
    }
  );
} else {
  router.get('/google', (_req, res) => res.status(503).json({ error: 'Google OAuth not configured' }));
}

if (providersEnabled.github) {
  passport.use(
    new GitHubStrategy(
      {
        clientID: config.github.clientId,
        clientSecret: config.github.clientSecret,
        callbackURL: `${config.oauthCallbackBase}/api/auth/github/callback`,
        scope: ['user:email'],
      },
      (_accessToken, _refreshToken, profile, done) => {
        const user = findOrCreateOAuthUser({
          provider: 'github',
          providerId: profile.id,
          email: profile.emails?.[0]?.value,
          name: profile.displayName || profile.username || 'GitHub user',
          avatarUrl: profile.photos?.[0]?.value,
        });
        done(null, user);
      }
    )
  );

  router.get('/github', passport.authenticate('github', { scope: ['user:email'], session: false }));
  router.get(
    '/github/callback',
    passport.authenticate('github', { session: false, failureRedirect: `${config.clientOrigin}/login?error=github` }),
    (req, res) => {
      const token = signToken(req.user);
      res.redirect(`${config.clientOrigin}/oauth?token=${encodeURIComponent(token)}`);
    }
  );
} else {
  router.get('/github', (_req, res) => res.status(503).json({ error: 'GitHub OAuth not configured' }));
}

export default router;
