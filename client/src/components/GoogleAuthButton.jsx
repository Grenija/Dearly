import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export default function GoogleAuthButton({
  label = 'Continue with Google',
  mode = 'auth', // 'auth' | 'link'
  currentPassword = '',
  disabled = false,
  onLinked,
  onTwoFactorRequired,
}) {
  const { googleSignIn, updateUserState } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const btnContainerRef = useRef(null);

  const [clientId, setClientId] = useState((import.meta.env.VITE_GOOGLE_CLIENT_ID || '').trim());
  const [configLoaded, setConfigLoaded] = useState(Boolean((import.meta.env.VITE_GOOGLE_CLIENT_ID || '').trim()));
  const [gsiReady, setGsiReady] = useState(false);
  const [signingIn, setSigningIn] = useState(false);

  useEffect(() => {
    if (clientId) {
      setConfigLoaded(true);
      return undefined;
    }
    let active = true;
    api
      .get('/auth/google/config')
      .then((res) => {
        if (active && res.data?.clientId) {
          setClientId(String(res.data.clientId).trim());
        }
      })
      .catch(() => null)
      .finally(() => {
        if (active) setConfigLoaded(true);
      });
    return () => {
      active = false;
    };
  }, [clientId]);

  useEffect(() => {
    if (!clientId || disabled) return undefined;

    const initGsi = () => {
      if (!window.google?.accounts?.id || !btnContainerRef.current) return;
      window.google.accounts.id.initialize({
        client_id: clientId,
        callback: async (response) => {
          if (!response?.credential) {
            showToast('Unable to verify your Google account.', 'error');
            return;
          }
          setSigningIn(true);
          try {
            if (mode === 'link') {
              const { data } = await api.post('/auth/link-google', {
                credential: response.credential,
                currentPassword,
              });
              if (data.user) updateUserState(data.user);
              showToast(data.message || 'Google Account connected safely ♡');
              if (onLinked) onLinked(data.user);
              return;
            }

            const result = await googleSignIn(response.credential);
            if (result.requiresTwoFactor && onTwoFactorRequired) {
              onTwoFactorRequired(result.tempToken);
              return;
            }
            showToast(result.isNewUser ? 'Welcome to Dearly ♡' : 'Signed in with Google ♡');
            navigate('/app', { replace: true });
          } catch (err) {
            showToast(err.response?.data?.message || 'Unable to verify your Google account.', 'error');
          } finally {
            setSigningIn(false);
          }
        },
      });
      btnContainerRef.current.innerHTML = '';
      window.google.accounts.id.renderButton(btnContainerRef.current, {
        theme: 'outline',
        size: 'large',
        shape: 'pill',
        width: 320,
        text: mode === 'link' ? 'continue_with' : 'continue_with',
      });
      setGsiReady(true);
    };

    if (window.google?.accounts?.id) {
      initGsi();
      return undefined;
    }

    const existingScript = document.querySelector('script[src="https://accounts.google.com/gsi/client"]');
    if (existingScript) {
      existingScript.addEventListener('load', initGsi);
      return () => existingScript.removeEventListener('load', initGsi);
    }

    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = initGsi;
    document.head.appendChild(script);
    return undefined;
  }, [clientId, currentPassword, disabled, googleSignIn, mode, navigate, onLinked, onTwoFactorRequired, showToast, updateUserState]);

  const handleFallbackClick = () => {
    if (!configLoaded || disabled) return;
    showToast(
      clientId
        ? 'Google sign-in is temporarily unavailable. Please try again in a moment.'
        : 'Google sign-in is temporarily unavailable.',
      'info'
    );
  };

  return (
    <div className="w-full">
      {signingIn && (
        <div className="flex items-center justify-center gap-2 py-2.5 text-xs text-cocoa">
          <Loader2 className="w-4 h-4 animate-spin text-dusty" />{' '}
          {mode === 'link' ? 'Linking Google Account...' : 'Signing in with Google...'}
        </div>
      )}

      {!signingIn && !disabled && clientId ? (
        <div className="flex justify-center">
          <div ref={btnContainerRef} className={gsiReady ? '' : 'hidden'} />
          {!gsiReady && (
            <button
              type="button"
              disabled={!configLoaded}
              onClick={handleFallbackClick}
              className="w-full flex items-center justify-center gap-2 rounded-full border border-roseSoft/60 bg-white px-5 py-2.5 text-sm font-medium text-cocoa hover:bg-blush/25 transition shadow-sm disabled:opacity-60"
            >
              <Loader2 className="w-4 h-4 animate-spin text-dusty" />
              <span>{label}</span>
            </button>
          )}
        </div>
      ) : !signingIn ? (
        <button
          type="button"
          disabled={!configLoaded || disabled}
          onClick={handleFallbackClick}
          className="w-full flex items-center justify-center gap-3 rounded-full border border-roseSoft/60 bg-white px-5 py-2.5 text-sm font-medium text-cocoa hover:bg-blush/25 transition shadow-sm disabled:opacity-60"
        >
          {!configLoaded ? (
            <Loader2 className="w-4 h-4 animate-spin text-dusty" />
          ) : (
            <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#EA4335"
                d="M12 10.2v3.9h5.5c-.2 1.3-1.5 3.9-5.5 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.9 1.5l2.7-2.6C16.9 3.3 14.7 2.4 12 2.4 6.7 2.4 2.4 6.7 2.4 12s4.3 9.6 9.6 9.6c5.5 0 9.2-3.9 9.2-9.4 0-.6-.1-1.1-.2-1.6H12z"
              />
            </svg>
          )}
          <span>{label}</span>
        </button>
      ) : null}
    </div>
  );
}
