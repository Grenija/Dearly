import { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { ArrowRight, Eye, EyeOff, Loader2, Lock, Mail, ShieldCheck, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import api from '../services/api';
import { DearlyLogo } from '../components/UI';
import { RibbonBow } from '../components/Decorations';
import GoogleAuthButton from '../components/GoogleAuthButton';

export default function LoginPage() {
  const { login, verifyTwoFactorLogin, verifyEmail } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [authMethod, setAuthMethod] = useState('dearly'); // 'email' | 'dearly'
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [temp2FAToken, setTemp2FAToken] = useState('');
  const [totpCode, setTotpCode] = useState('');
  const [unverifiedEmail, setUnverifiedEmail] = useState('');
  const [verifyCode, setVerifyCode] = useState('');

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm({
    defaultValues: { rememberMe: true },
  });

  const onSubmit = async (values) => {
    setSubmitting(true);
    try {
      const payload =
        authMethod === 'email'
          ? { email: values.identifier, password: values.password, rememberMe: values.rememberMe }
          : { identifier: values.identifier, password: values.password, rememberMe: values.rememberMe };

      const result = await login(payload);
      if (result.requiresTwoFactor) {
        setTemp2FAToken(result.tempToken);
        showToast('Please enter your 6-digit 2FA code.', 'info');
        return;
      }

      showToast('Welcome back to your sanctuary ♡');
      const from = location.state?.from?.pathname || '/app';
      navigate(from, { replace: true });
    } catch (err) {
      if (err.response?.data?.requiresVerification && err.response?.data?.email) {
        setUnverifiedEmail(err.response.data.email);
      }
      showToast(err.response?.data?.message || 'Unable to sign in. Please check your credentials.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyInline = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await verifyEmail({ email: unverifiedEmail, code: verifyCode });
      showToast('Your email has been verified successfully. ♡');
      const from = location.state?.from?.pathname || '/app';
      navigate(from, { replace: true });
    } catch (err) {
      showToast(err.response?.data?.message || 'This email address could not be verified.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendVerification = async () => {
    setSubmitting(true);
    try {
      const { data } = await api.post('/auth/resend-verification', { email: unverifiedEmail });
      showToast(data.message || 'Verification email sent. Please check your inbox or spam folder.');
    } catch (err) {
      showToast(err.response?.data?.message || 'Unable to resend verification email.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handle2FASubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await verifyTwoFactorLogin({ tempToken: temp2FAToken, code: totpCode });
      showToast('Verified! Welcome back to Dearly ♡');
      const from = location.state?.from?.pathname || '/app';
      navigate(from, { replace: true });
    } catch (err) {
      showToast(err.response?.data?.message || 'Invalid 2FA code.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen dearly-backdrop flex items-center justify-center p-5">
      <div className="w-full max-w-md dearly-card p-8 relative">
        <RibbonBow className="w-10 h-10 text-dusty absolute -top-5 left-1/2 -translate-x-1/2" />
        <div className="text-center mb-6">
          <Link to="/" className="inline-block">
            <DearlyLogo />
          </Link>
          <h1 className="font-serif text-2xl text-cocoa mt-3">Welcome back, lovely</h1>
          <p className="text-sm text-muted mt-1">Your life, beautifully remembered.</p>
        </div>

        {temp2FAToken ? (
          <form onSubmit={handle2FASubmit} className="space-y-4">
            <div className="rounded-2xl bg-blush/35 p-4 text-center space-y-1">
              <ShieldCheck className="w-7 h-7 text-dusty mx-auto" />
              <p className="text-sm font-medium text-cocoa">Two-Factor Authentication</p>
              <p className="text-xs text-muted">Enter the 6-digit code from your authenticator app.</p>
            </div>
            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              required
              value={totpCode}
              onChange={(e) => setTotpCode(e.target.value)}
              placeholder="000000"
              className="dearly-input text-center tracking-[0.4em] text-lg font-medium"
            />
            <button type="submit" disabled={submitting} className="dearly-btn-primary w-full py-3">
              {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Verify & Enter Sanctuary'}
            </button>
            <button
              type="button"
              onClick={() => setTemp2FAToken('')}
              className="w-full text-xs text-muted hover:text-cocoa"
            >
              Use another sign-in method
            </button>
          </form>
        ) : unverifiedEmail ? (
          <form onSubmit={handleVerifyInline} className="space-y-4">
            <div className="rounded-2xl bg-blush/35 p-4 text-center space-y-1">
              <Mail className="w-6 h-6 text-dusty mx-auto" />
              <p className="text-sm font-medium text-cocoa">Email Verification Required</p>
              <p className="text-xs text-muted">
                Enter the 6-digit code sent to <strong>{unverifiedEmail}</strong>. Please check your inbox or spam
                folder.
              </p>
            </div>
            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              required
              value={verifyCode}
              onChange={(e) => setVerifyCode(e.target.value)}
              placeholder="6-digit code"
              className="dearly-input text-center tracking-[0.35em]"
            />
            <button type="submit" disabled={submitting} className="dearly-btn-primary w-full py-3">
              Verify & Sign In
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={handleResendVerification}
              className="dearly-btn-soft w-full text-xs"
            >
              Resend Verification Email
            </button>
            <button
              type="button"
              onClick={() => setUnverifiedEmail('')}
              className="w-full text-xs text-muted hover:text-cocoa"
            >
              Back to Sign In
            </button>
          </form>
        ) : (
          <>
            {/* Option 1: Continue with Google */}
            <GoogleAuthButton
              label="Continue with Google"
              onTwoFactorRequired={(t) => setTemp2FAToken(t)}
            />

            <div className="relative my-5 flex items-center">
              <div className="flex-grow border-t border-roseSoft/45" />
              <span className="px-3 text-xs uppercase tracking-widest text-muted">or</span>
              <div className="flex-grow border-t border-roseSoft/45" />
            </div>

            {/* Method Toggle: Option 2 (Email) vs Option 3 (Dearly Account) */}
            <div className="grid grid-cols-2 gap-2 p-1 rounded-full bg-cream border border-roseSoft/45 mb-5">
              <button
                type="button"
                onClick={() => setAuthMethod('email')}
                className={`py-2 rounded-full text-xs font-medium transition ${
                  authMethod === 'email' ? 'bg-blush text-cocoa shadow-sm' : 'text-muted hover:text-cocoa'
                }`}
              >
                Continue with Email
              </button>
              <button
                type="button"
                onClick={() => setAuthMethod('dearly')}
                className={`py-2 rounded-full text-xs font-medium transition ${
                  authMethod === 'dearly' ? 'bg-blush text-cocoa shadow-sm' : 'text-muted hover:text-cocoa'
                }`}
              >
                Dearly Account
              </button>
            </div>

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-cocoa mb-1.5">
                  {authMethod === 'email' ? 'Email Address' : 'Username or Email'}
                </label>
                <div className="relative">
                  {authMethod === 'email' ? (
                    <Mail className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  ) : (
                    <User className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  )}
                  <input
                    type={authMethod === 'email' ? 'email' : 'text'}
                    {...register('identifier', {
                      required: authMethod === 'email' ? 'Email is required' : 'Username or email is required',
                    })}
                    placeholder={authMethod === 'email' ? 'you@example.com' : 'your_username or you@example.com'}
                    className="dearly-input pl-10"
                  />
                </div>
                {errors.identifier && <p className="text-xs text-rose-500 mt-1">{errors.identifier.message}</p>}
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-medium text-cocoa">Password</label>
                  <Link to="/forgot-password" className="text-xs text-dusty hover:underline">
                    Forgot password?
                  </Link>
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    {...register('password', { required: 'Password is required' })}
                    placeholder="••••••••"
                    className="dearly-input pl-10 pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-muted hover:text-cocoa"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {errors.password && <p className="text-xs text-rose-500 mt-1">{errors.password.message}</p>}
              </div>

              <label className="inline-flex items-center gap-2 text-xs text-cocoa cursor-pointer">
                <input type="checkbox" {...register('rememberMe')} className="rounded text-dusty" />
                Remember me on this device
              </label>

              <button type="submit" disabled={submitting} className="dearly-btn-primary w-full py-3">
                {submitting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <>
                    {authMethod === 'email' ? 'Sign In with Email' : 'Sign In with Dearly Account'}{' '}
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>

            <div className="mt-5 pt-5 border-t border-roseSoft/30 text-center space-y-3">
              <p className="text-sm text-muted">
                New to Dearly?{' '}
                <Link to="/register" className="text-dusty font-medium hover:underline">
                  Create your sanctuary
                </Link>
              </p>
              <p className="text-[11px] text-muted">
                <Link to="/terms" className="hover:underline">
                  Terms
                </Link>{' '}
                ·{' '}
                <Link to="/privacy" className="hover:underline">
                  Privacy Policy
                </Link>
              </p>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
