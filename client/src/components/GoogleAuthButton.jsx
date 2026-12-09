import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export default function GoogleAuthButton({ label = 'Continue with Google', onTwoFactorRequired }) {
  const { googleSignIn } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const btnContainerRef = useRef(null);

  const [clientId, setClientId] = useState(import.meta.env.VITE_GOOGLE_CLIENT_ID || '');
  const [gsiReady, setGsiReady] = useState(false);

  useEffect(() => {
    if (clientId) return;
    api
      .get('/auth/google/config')
      .then((res) => {
        if (res.data?.clientId) setClientId(res.data.clientId);
      })
      .catch(() => null);
  }, [clientId]);

  useEffect(() => {
    if (!clientId) return undefined;

    const initGsi = () => {
      if (!window.google?.accounts?.id || !btnContainerRef.current) return;
      window.google.accounts.id.initialize({
        client_id: clientId,
        callback: async (response) => {
          try {
            const result = await googleSignIn(response.credential);
            if (result.requiresTwoFactor && onTwoFactorRequired) {
              onTwoFactorRequired(result.tempToken);
              return;
            }
            showToast(result.isNewUser ? 'Welcome to Dearly ♡' : 'Signed in with Google ♡');
            navigate('/app', { replace: true });
          } catch (err) {
            showToast(err.response?.data?.message || 'Google authentication failed.', 'error');
          }
        },
      });
      btnContainerRef.current.innerHTML = '';
      window.google.accounts.id.renderButton(btnContainerRef.current, {
        theme: 'outline',
        size: 'large',
        shape: 'pill',
        width: 340,
        text: 'continue_with',
      });
      setGsiReady(true);
    };

    if (window.google?.accounts?.id) {
      initGsi();
      return undefined;
    }

    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = initGsi;
    document.head.appendChild(script);
    return undefined;
  }, [clientId, googleSignIn, navigate, onTwoFactorRequired, showToast]);

  const handleFallbackClick = () => {
    showToast(
      'Google OAuth requires GOOGLE_CLIENT_ID in server/.env (see README). Use Email or Dearly Account meanwhile.',
      'info'
    );
  };

  return (
    <div className="w-full">
      {clientId ? (
        <div className="flex justify-center">
          <div ref={btnContainerRef} className={gsiReady ? '' : 'hidden'} />
          {!gsiReady && (
            <button type="button" onClick={handleFallbackClick} className="dearly-btn-soft w-full py-2.5">
              {label}
            </button>
          )}
        </div>
      ) : (
        <button
          type="button"
          onClick={handleFallbackClick}
          className="w-full flex items-center justify-center gap-3 rounded-full border border-roseSoft/60 bg-white px-5 py-2.5 text-sm font-medium text-cocoa hover:bg-blush/25 transition shadow-sm"
        >
          <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="#EA4335"
              d="M12 10.2v3.9h5.5c-.2 1.3-1.5 3.9-5.5 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.9 1.5l2.7-2.6C16.9 3.3 14.7 2.4 12 2.4 6.7 2.4 2.4 6.7 2.4 12s4.3 9.6 9.6 9.6c5.5 0 9.2-3.9 9.2-9.4 0-.6-.1-1.1-.2-1.6H12z"
            />
          </svg>
          <span>{label}</span>
        </button>
      )}
    </div>
  );
}
