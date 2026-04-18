import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { api } from '../lib/api.js';

export default function Dashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [roomName, setRoomName] = useState('');
  const [joinId, setJoinId] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  async function onCreate(e) {
    e.preventDefault();
    setErr('');
    setBusy(true);
    try {
      const room = await api.createRoom(roomName || 'My room');
      navigate(`/rooms/${room.id}`);
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function onJoin(e) {
    e.preventDefault();
    setErr('');
    const id = joinId.trim().toUpperCase();
    if (!id) return;
    setBusy(true);
    try {
      await api.getRoom(id);
      navigate(`/rooms/${id}`);
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="app-shell">
      <div className="topbar">
        <div className="title">Chat</div>
        <div className="user">
          <span>{user.name}</span>
          <button className="secondary" onClick={logout}>Log out</button>
        </div>
      </div>
      <div className="dashboard">
        <div className="card">
          <h2>Create a room</h2>
          <form className="stack" onSubmit={onCreate}>
            <input
              placeholder="Room name (optional)"
              value={roomName}
              onChange={(e) => setRoomName(e.target.value)}
            />
            <button type="submit" disabled={busy}>Create room</button>
          </form>
        </div>

        <div className="card">
          <h2>Join a room</h2>
          <form className="row" onSubmit={onJoin}>
            <input
              placeholder="Room ID (e.g. ABCD2345)"
              value={joinId}
              onChange={(e) => setJoinId(e.target.value)}
              style={{ fontFamily: 'ui-monospace, Menlo, monospace', letterSpacing: '0.08em' }}
            />
            <button type="submit" disabled={busy}>Join</button>
          </form>
        </div>

        {err && <div className="error">{err}</div>}
      </div>
    </div>
  );
}
