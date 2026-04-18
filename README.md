# Chat_Application

A WebSocket-based chat application with authentication. Users can sign up or log in (email/password or OAuth via Google/GitHub), create chat rooms, and share the generated **Room ID** for others to join.

## Stack

- **Backend:** Node.js, Express, `ws` (WebSocket), SQLite (better-sqlite3), JWT, Passport (Google + GitHub OAuth)
- **Frontend:** React + Vite

## Features

- Email/password signup & login (JWT)
- OAuth login via Google and GitHub
- Create a room (random 8-char Room ID)
- Join a room by Room ID
- Leave a room
- Live chat via WebSockets
- Typing indicators
- Persisted message history (shown when a user joins a room)

## Monorepo layout

```
backend/   Express + ws server
frontend/  React + Vite client
```

## Quick start (local)

### 1. Backend

```bash
cd backend
cp .env.example .env     # fill in secrets (see below)
npm install
npm run dev              # starts on http://localhost:4000
```

### 2. Frontend

```bash
cd frontend
npm install
npm run dev              # starts on http://localhost:5173
```

Open http://localhost:5173.

## Environment variables (backend/.env)

| Name | Required | Description |
|------|----------|-------------|
| `PORT` | no (default `4000`) | HTTP + WS port |
| `JWT_SECRET` | **yes** | Secret for signing JWTs |
| `CLIENT_ORIGIN` | no (default `http://localhost:5173`) | Allowed CORS origin |
| `GOOGLE_CLIENT_ID` | only for Google OAuth | From Google Cloud Console |
| `GOOGLE_CLIENT_SECRET` | only for Google OAuth | From Google Cloud Console |
| `GITHUB_CLIENT_ID` | only for GitHub OAuth | From GitHub OAuth app |
| `GITHUB_CLIENT_SECRET` | only for GitHub OAuth | From GitHub OAuth app |
| `OAUTH_CALLBACK_BASE` | only for OAuth | Public base URL the OAuth provider will redirect to (default `http://localhost:4000`) |

OAuth is **optional** — if the client IDs are not set, the Google/GitHub buttons are hidden on the frontend and the callback routes return 503. Email/password auth works without any OAuth config.

### OAuth callback URLs

- Google: `http://localhost:4000/api/auth/google/callback`
- GitHub: `http://localhost:4000/api/auth/github/callback`

## API

### REST

| Method | Path | Auth | Body / Notes |
|--------|------|------|--------------|
| `POST` | `/api/auth/signup` | no | `{ email, password, name }` |
| `POST` | `/api/auth/login` | no | `{ email, password }` → `{ token, user }` |
| `GET`  | `/api/auth/me` | JWT | Current user |
| `GET`  | `/api/auth/providers` | no | `{ google: bool, github: bool }` |
| `GET`  | `/api/auth/google` | no | Start Google OAuth |
| `GET`  | `/api/auth/github` | no | Start GitHub OAuth |
| `POST` | `/api/rooms` | JWT | `{ name? }` → creates room, returns `{ id, name, ... }` |
| `GET`  | `/api/rooms/:id` | JWT | Room metadata |
| `GET`  | `/api/rooms/:id/messages` | JWT | Message history |

### WebSocket

Connect to `ws://localhost:4000/ws?token=<JWT>&roomId=<ROOM_ID>`.

Messages are JSON:

```jsonc
// client -> server
{ "type": "message", "text": "hello" }
{ "type": "typing",  "isTyping": true }
{ "type": "leave" }

// server -> client
{ "type": "message", "message": { ... } }
{ "type": "typing",  "userId": "...", "name": "...", "isTyping": true }
{ "type": "presence","users": [ ... ] }
{ "type": "system",  "text": "Alice joined" }
{ "type": "error",   "message": "..." }
```

## License

MIT
