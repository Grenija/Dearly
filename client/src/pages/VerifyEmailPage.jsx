import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { DearlyLogo, LoadingState } from '../components/UI';

export default function VerifyEmailPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { verifyEmail } = useAuth();
  const { showToast } = useToast();

  const token = params.get('token');
  const emailParam = params.get('email') || '';

  const [status, setStatus] = useState(token ? 'loading' : 'form');
  const [message, setMessage] = useState('');
  const [email, setEmail] = useState(emailParam);
  const [code, setCode] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!token) return;
    setStatus('loading');
    verifyEmail({ token })
      .then((data) => {
        setStatus('done');
        setMessage(data.message || 'Your email has been verified successfully.');
      })
      .catch((err) => {
        setStatus('error');
        setMessage(err.response?.data?.message || 'This email address could not be verified.');
      });
  }, [token, verifyEmail]);

  const handleCodeVerify = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const data = await verifyEmail({ email, code });
      setStatus('done');
      setMessage(data.message || 'Your email has been verified successfully.');
      showToast('Your email has been verified successfully. ♡');
      setTimeout(() => navigate('/app', { replace: true }), 900);
    } catch (err) {
      setMessage(err.response?.data?.message || 'This email address could not be verified.');
      showToast(err.response?.data?.message || 'This email address could not be verified.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResend = async () => {
    if (!email) {
      showToast('Enter your email address first.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      const { data } = await api.post('/auth/resend-verification', { email });
      showToast(data.message || 'Verification email sent. Please check your inbox or spam folder.');
    } catch (err) {
      showToast(err.response?.data?.message || 'Unable to resend verification email.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen dearly-backdrop flex items-center justify-center p-5">
      <div className="w-full max-w-md dearly-card p-8 text-center space-y-4">
        <DearlyLogo />
        {status === 'loading' ? (
          <LoadingState label="Verifying your email..." />
        ) : status === 'done' ? (
          <>
            <h1 className="font-serif text-2xl text-cocoa">Your email has been verified ♡</h1>
            <p className="text-sm text-muted">{message}</p>
            <Link to="/app" className="dearly-btn-primary inline-flex justify-center">
              Enter Your Sanctuary
            </Link>
          </>
        ) : (
          <div className="space-y-4 text-left">
            <h1 className="font-serif text-2xl text-cocoa text-center">
              {status === 'error' ? 'Verification Issue' : 'Verify Your Email'}
            </h1>
            {message && (
              <p className="text-xs text-center text-rose-600 bg-blush/35 rounded-2xl p-3">{message}</p>
            )}
            <form onSubmit={handleCodeVerify} className="space-y-3">
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Your email address"
                className="dearly-input"
              />
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                required
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="6-digit verification code"
                className="dearly-input text-center tracking-[0.3em]"
              />
              <button type="submit" disabled={submitting} className="dearly-btn-primary w-full">
                Verify Email Code
              </button>
            </form>
            <button
              type="button"
              disabled={submitting}
              onClick={handleResend}
              className="dearly-btn-soft w-full text-xs"
            >
              Resend Verification Email
            </button>
            <p className="text-center text-xs text-muted">
              <Link to="/login" className="text-dusty hover:underline">
                Back to Sign In
              </Link>
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
