import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { api, getToken } from '../lib/api.js';

export default function Room() {
  const { roomId } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [room, setRoom] = useState(null);
  const [messages, setMessages] = useState([]);
  const [users, setUsers] = useState([]);
  const [typingUsers, setTypingUsers] = useState({}); // userId -> name
  const [text, setText] = useState('');
  const [err, setErr] = useState('');

  const wsRef = useRef(null);
  const messagesRef = useRef(null);
  const typingTimerRef = useRef(null);
  const isTypingRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const r = await api.getRoom(roomId);
        if (cancelled) return;
        setRoom(r);
        const history = await api.getMessages(roomId);
        if (cancelled) return;
        setMessages(history.map((m) => ({ kind: 'message', ...m })));
      } catch (e) {
        setErr(e.message);
      }
    }
    load();
    return () => { cancelled = true; };
  }, [roomId]);

  useEffect(() => {
    const token = getToken();
    if (!token) return;
    const proto = window.location.protocol === 'https:' ? 'wss' : 'ws';
    const ws = new WebSocket(`${proto}://${window.location.host}/ws?token=${encodeURIComponent(token)}&roomId=${encodeURIComponent(roomId)}`);
    wsRef.current = ws;

    ws.onmessage = (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.type === 'message') {
        setMessages((prev) => [...prev, { kind: 'message', ...msg.message }]);
      } else if (msg.type === 'system') {
        setMessages((prev) => [...prev, { kind: 'system', text: msg.text, createdAt: msg.createdAt }]);
      } else if (msg.type === 'presence') {
        setUsers(msg.users);
      } else if (msg.type === 'typing') {
        setTypingUsers((prev) => {
          const next = { ...prev };
          if (msg.isTyping) next[msg.userId] = msg.name;
          else delete next[msg.userId];
          return next;
        });
      } else if (msg.type === 'error') {
        setErr(msg.message);
      }
    };

    ws.onclose = () => {
      wsRef.current = null;
    };
    ws.onerror = () => setErr('WebSocket error');

    return () => {
      try { ws.close(); } catch { /* ignore */ }
    };
  }, [roomId]);

  useEffect(() => {
    const el = messagesRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages]);

  function sendTyping(isTyping) {
    const ws = wsRef.current;
    if (!ws || ws.readyState !== 1) return;
    if (isTypingRef.current === isTyping) return;
    isTypingRef.current = isTyping;
    ws.send(JSON.stringify({ type: 'typing', isTyping }));
  }

  function onChange(e) {
    setText(e.target.value);
    sendTyping(true);
    if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
    typingTimerRef.current = setTimeout(() => sendTyping(false), 1500);
  }

  function onSend(e) {
    e.preventDefault();
    const ws = wsRef.current;
    const value = text.trim();
    if (!value || !ws || ws.readyState !== 1) return;
    ws.send(JSON.stringify({ type: 'message', text: value }));
    setText('');
    sendTyping(false);
  }

  function onLeave() {
    const ws = wsRef.current;
    if (ws && ws.readyState === 1) ws.send(JSON.stringify({ type: 'leave' }));
    navigate('/');
  }

  const typingLabel = useMemo(() => {
    const names = Object.entries(typingUsers)
      .filter(([id]) => id !== user.id)
      .map(([, name]) => name);
    if (names.length === 0) return '';
    if (names.length === 1) return `${names[0]} is typing…`;
    if (names.length === 2) return `${names[0]} and ${names[1]} are typing…`;
    return 'Several people are typing…';
  }, [typingUsers, user.id]);

  return (
    <div className="app-shell">
      <div className="topbar">
        <div>
          <div className="title">{room?.name || 'Room'}</div>
          <div className="muted">
            Room ID: <span className="roomid-pill">{roomId}</span>
          </div>
        </div>
        <div className="user">
          <span>{user.name}</span>
          <button className="danger" onClick={onLeave}>Leave</button>
        </div>
      </div>

      <div className="chat">
        <aside className="sidebar">
          <h3>In this room ({users.length})</h3>
          <ul>
            {users.map((u) => (
              <li key={u.id}><span className="dot" />{u.name}{u.id === user.id ? ' (you)' : ''}</li>
            ))}
          </ul>
        </aside>

        <section className="main">
          <div className="messages" ref={messagesRef}>
            {messages.map((m, i) =>
              m.kind === 'system' ? (
                <div key={`s-${i}`} className="msg system">{m.text}</div>
              ) : (
                <div key={m.id || `m-${i}`} className={`msg${m.user.id === user.id ? ' mine' : ''}`}>
                  <div className="meta">
                    {m.user.name} · {new Date(m.createdAt).toLocaleTimeString()}
                  </div>
                  <div>{m.text}</div>
                </div>
              )
            )}
          </div>
          <div className="typing">{typingLabel}</div>
          {err && <div className="error" style={{ padding: '0 16px' }}>{err}</div>}
          <form className="composer" onSubmit={onSend}>
            <input
              placeholder="Write a message…"
              value={text}
              onChange={onChange}
              onBlur={() => sendTyping(false)}
              autoFocus
            />
            <button type="submit" disabled={!text.trim()}>Send</button>
          </form>
        </section>
      </div>
    </div>
  );
}
