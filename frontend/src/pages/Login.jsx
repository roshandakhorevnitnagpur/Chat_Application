import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { api } from '../lib/api.js';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [providers, setProviders] = useState({ google: false, github: false });

  useEffect(() => {
    api.providers().then(setProviders).catch(() => {});
  }, []);

  async function onSubmit(e) {
    e.preventDefault();
    setErr('');
    setBusy(true);
    try {
      await login(email, password);
      navigate('/');
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="container stack">
      <h1>Sign in</h1>
      <form className="stack" onSubmit={onSubmit}>
        <input type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <input
          type="password"
          placeholder="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
        {err && <div className="error">{err}</div>}
        <button type="submit" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
      </form>

      {(providers.google || providers.github) && (
        <>
          <div className="divider">or continue with</div>
          <div className="stack">
            {providers.google && (
              <a className="oauth-btn" href="/api/auth/google"><button className="oauth-btn" type="button">Continue with Google</button></a>
            )}
            {providers.github && (
              <a className="oauth-btn" href="/api/auth/github"><button className="oauth-btn" type="button">Continue with GitHub</button></a>
            )}
          </div>
        </>
      )}

      <div className="muted">
        No account? <Link to="/signup">Sign up</Link>
      </div>
    </div>
  );
}
