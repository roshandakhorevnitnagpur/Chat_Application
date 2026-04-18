import { useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function OAuthCallback() {
  const [params] = useSearchParams();
  const { acceptToken } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    const token = params.get('token');
    if (!token) {
      navigate('/login?error=oauth', { replace: true });
      return;
    }
    acceptToken(token)
      .then(() => navigate('/', { replace: true }))
      .catch(() => navigate('/login?error=oauth', { replace: true }));
  }, [params, acceptToken, navigate]);

  return <div className="container">Signing you in…</div>;
}
