const TOKEN_KEY = 'chat_token';

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}
export function setToken(token) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

async function request(path, { method = 'GET', body, auth = true } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (auth) {
    const token = getToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  }
  const res = await fetch(path, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}

export const api = {
  signup: (email, password, name) =>
    request('/api/auth/signup', { method: 'POST', body: { email, password, name }, auth: false }),
  login: (email, password) =>
    request('/api/auth/login', { method: 'POST', body: { email, password }, auth: false }),
  me: () => request('/api/auth/me'),
  providers: () => request('/api/auth/providers', { auth: false }),
  createRoom: (name) => request('/api/rooms', { method: 'POST', body: { name } }),
  getRoom: (id) => request(`/api/rooms/${encodeURIComponent(id)}`),
  getMessages: (id) => request(`/api/rooms/${encodeURIComponent(id)}/messages`),
};
