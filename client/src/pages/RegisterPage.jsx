import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { ArrowRight, Camera, Eye, EyeOff, Loader2, Mail } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { DearlyLogo } from '../components/UI';
import { RibbonBow } from '../components/Decorations';
import GoogleAuthButton from '../components/GoogleAuthButton';

function getPasswordStrength(pw = '') {
  if (!pw) return { label: '', score: 0, color: 'bg-blush/40' };
  let score = 0;
  if (pw.length >= 8) score += 1;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score += 1;
  if (/[0-9]/.test(pw)) score += 1;
  if (/[^A-Za-z0-9]/.test(pw)) score += 1;

  if (score <= 1) return { label: 'Gentle — add numbers or uppercase', score: 1, color: 'bg-rose-400' };
  if (score === 2) return { label: 'Good', score: 2, color: 'bg-amber-400' };
  if (score === 3) return { label: 'Strong', score: 3, color: 'bg-dusty' };
  return { label: 'Very Strong ♡', score: 4, color: 'bg-emerald-500' };
}

export default function RegisterPage() {
  const { register: registerDearly, verifyEmail, completeEmailSignup } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [mode, setMode] = useState('dearly'); // 'email' | 'dearly'
  const [emailStep, setEmailStep] = useState(1); // 1 = send code, 2 = verify + set password
  const [dearlyVerifyEmail, setDearlyVerifyEmail] = useState('');
  const [verifyCodeInput, setVerifyCodeInput] = useState('');
  const [pendingEmail, setPendingEmail] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [avatarFile, setAvatarFile] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [deliveryMessage, setDeliveryMessage] = useState({ type: '', text: '' });
  const [resendCooldown, setResendCooldown] = useState(0);

  useEffect(() => {
    if (resendCooldown <= 0) return undefined;
    const t = setTimeout(() => setResendCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearTimeout(t);
  }, [resendCooldown]);

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm({
    shouldUnregister: true,
    defaultValues: { termsAccepted: true },
  });

  const passwordVal = watch('password', '');
  const strength = getPasswordStrength(passwordVal);

  const extractApiError = (err, fallback) => {
    if (!err?.response) {
      return 'Unable to connect to the server right now. Please try again in a moment.';
    }
    return err.response?.data?.message || fallback;
  };

  const handleDearlyRegister = async (values) => {
    if (submitting) return;
    if (values.password !== values.confirmPassword) {
      setDeliveryMessage({ type: 'error', text: 'Passwords do not match.' });
      showToast('Passwords do not match.', 'error');
      return;
    }
    setSubmitting(true);
    setDeliveryMessage({ type: '', text: '' });
    try {
      const fd = new FormData();
      fd.append('name', values.name);
      fd.append('username', values.username);
      fd.append('email', values.email);
      fd.append('password', values.password);
      fd.append('confirmPassword', values.confirmPassword);
      if (values.birthday) fd.append('birthday', values.birthday);
      fd.append('termsAccepted', String(Boolean(values.termsAccepted)));
      if (avatarFile) fd.append('avatar', avatarFile);

      const res = await registerDearly(fd);
      if (res.requiresVerification) {
        setDearlyVerifyEmail(res.email || values.email);
        setResendCooldown(60);
        const okMsg = res.message || 'Verification email sent! Please check your inbox.';
        setDeliveryMessage({ type: 'success', text: okMsg });
        showToast(okMsg);
        return;
      }
      showToast('Your Dearly sanctuary has been created ♡');
      navigate('/app', { replace: true });
    } catch (err) {
      const msg = extractApiError(err, 'Unable to create your account right now. Please try again.');
      setDeliveryMessage({ type: 'error', text: msg });
      showToast(msg, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyDearlyCode = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    try {
      await verifyEmail({ email: dearlyVerifyEmail, code: verifyCodeInput });
      showToast('Your email has been verified successfully. ♡');
      navigate('/app', { replace: true });
    } catch (err) {
      const msg = extractApiError(err, 'Incorrect verification code. Please try again.');
      setDeliveryMessage({ type: 'error', text: msg });
      showToast(msg, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendVerification = async (targetEmail) => {
    if (submitting || resendCooldown > 0) return;
    setSubmitting(true);
    try {
      const { data } = await api.post('/auth/resend-verification', { email: targetEmail });
      setResendCooldown(60);
      const msg = data.message || 'Verification email sent! Please check your inbox.';
      setDeliveryMessage({ type: 'success', text: msg });
      showToast(msg);
    } catch (err) {
      const msg = extractApiError(err, 'Unable to send the verification email right now. Please try again.');
      setDeliveryMessage({ type: 'error', text: msg });
      showToast(msg, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleStartEmail = async (values) => {
    if (submitting) return;
    const cleanEmail = String(values.emailOnly || '').trim();
    if (!/^\S+@\S+\.\S+$/.test(cleanEmail)) {
      setDeliveryMessage({ type: 'error', text: 'Please enter a valid email address.' });
      return;
    }
    setSubmitting(true);
    setDeliveryMessage({ type: '', text: '' });
    try {
      const { data } = await api.post('/auth/email/start', { email: cleanEmail, name: values.emailName });
      setPendingEmail(cleanEmail);
      setEmailStep(2);
      setResendCooldown(60);
      const msg = data.message || 'Verification email sent! Please check your inbox.';
      setDeliveryMessage({ type: 'success', text: msg });
      showToast(msg);
    } catch (err) {
      const msg = extractApiError(err, 'Unable to send the verification email right now. Please try again.');
      setDeliveryMessage({ type: 'error', text: msg });
      showToast(msg, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCompleteEmail = async (values) => {
    if (submitting) return;
    if (values.password !== values.confirmPassword) {
      setDeliveryMessage({ type: 'error', text: 'Passwords do not match.' });
      showToast('Passwords do not match.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      await completeEmailSignup({
        email: pendingEmail,
        code: values.verificationCode,
        password: values.password,
        confirmPassword: values.confirmPassword,
      });
      showToast('Email verified! Welcome to Dearly ♡');
      navigate('/app', { replace: true });
    } catch (err) {
      const msg = extractApiError(err, 'Incorrect verification code. Please try again.');
      setDeliveryMessage({ type: 'error', text: msg });
      showToast(msg, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen dearly-backdrop flex items-center justify-center p-5">
      <div className="w-full max-w-lg dearly-card p-8 relative">
        <RibbonBow className="w-10 h-10 text-dusty absolute -top-5 left-1/2 -translate-x-1/2" />
        <div className="text-center mb-6">
          <Link to="/" className="inline-block">
            <DearlyLogo />
          </Link>
          <h1 className="font-serif text-2xl text-cocoa mt-3">Create your sanctuary</h1>
          <p className="text-sm text-muted mt-1">Every little moment deserves a place to stay.</p>
        </div>

        {/* Option 1: Sign up with Google */}
        <GoogleAuthButton label="Sign up with Google" />

        <div className="relative my-5 flex items-center">
          <div className="flex-grow border-t border-roseSoft/45" />
          <span className="px-3 text-xs uppercase tracking-widest text-muted">or</span>
          <div className="flex-grow border-t border-roseSoft/45" />
        </div>

        {/* Option 2 (Email) vs Option 3 (Dearly Account) */}
        <div className="grid grid-cols-2 gap-2 p-1 rounded-full bg-cream border border-roseSoft/45 mb-5">
          <button
            type="button"
            onClick={() => {
              setMode('email');
              setDeliveryMessage({ type: '', text: '' });
            }}
            className={`py-2 rounded-full text-xs font-medium transition ${
              mode === 'email' ? 'bg-blush text-cocoa shadow-sm' : 'text-muted hover:text-cocoa'
            }`}
          >
            Sign up with Email
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('dearly');
              setDeliveryMessage({ type: '', text: '' });
            }}
            className={`py-2 rounded-full text-xs font-medium transition ${
              mode === 'dearly' ? 'bg-blush text-cocoa shadow-sm' : 'text-muted hover:text-cocoa'
            }`}
          >
            Dearly Account
          </button>
        </div>

        {deliveryMessage.text && (
          <div
            className={`mb-4 rounded-2xl px-4 py-3 text-xs text-center border ${
              deliveryMessage.type === 'error'
                ? 'bg-rose-50 border-rose-200 text-rose-700'
                : 'bg-blush/35 border-roseSoft/50 text-cocoa'
            }`}
          >
            {deliveryMessage.text}
          </div>
        )}

        {dearlyVerifyEmail ? (
          <form onSubmit={handleVerifyDearlyCode} className="space-y-4">
            <div className="rounded-2xl bg-blush/35 p-4 text-center space-y-1">
              <p className="text-sm font-medium text-cocoa">Verification email sent ♡</p>
              <p className="text-xs text-muted">
                Enter the 6-digit code sent to <strong>{dearlyVerifyEmail}</strong>, or open the link in your inbox or
                spam folder.
              </p>
            </div>
            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              required
              value={verifyCodeInput}
              onChange={(e) => setVerifyCodeInput(e.target.value)}
              placeholder="6-digit verification code"
              className="dearly-input text-center tracking-[0.35em]"
            />
            <button type="submit" disabled={submitting} className="dearly-btn-primary w-full py-3">
              {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Verify Email & Enter Dearly'}
            </button>
            <button
              type="button"
              disabled={submitting || resendCooldown > 0}
              onClick={() => handleResendVerification(dearlyVerifyEmail)}
              className="dearly-btn-soft w-full text-xs"
            >
              {resendCooldown > 0 ? `Resend Verification Email (${resendCooldown}s)` : 'Resend Verification Email'}
            </button>
          </form>
        ) : mode === 'email' ? (
          emailStep === 1 ? (
            <form onSubmit={handleSubmit(handleStartEmail)} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-cocoa mb-1">Your Name</label>
                <input
                  type="text"
                  {...register('emailName', { required: 'Name is required' })}
                  placeholder="Your full name"
                  className="dearly-input"
                />
                {errors.emailName && <p className="text-xs text-rose-500 mt-1">{errors.emailName.message}</p>}
              </div>
              <div>
                <label className="block text-xs font-medium text-cocoa mb-1">Email Address</label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="email"
                    {...register('emailOnly', { required: 'Email is required' })}
                    placeholder="you@example.com"
                    className="dearly-input pl-10"
                  />
                </div>
                {errors.emailOnly && <p className="text-xs text-rose-500 mt-1">{errors.emailOnly.message}</p>}
              </div>
              <button type="submit" disabled={submitting} className="dearly-btn-primary w-full py-3">
                {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Send Verification Code'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleSubmit(handleCompleteEmail)} className="space-y-4">
              <p className="text-xs text-cocoa bg-blush/35 rounded-2xl p-3 text-center">
                Enter the 6-digit code sent to <strong>{pendingEmail}</strong> and choose your password.
              </p>
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                {...register('verificationCode', { required: 'Verification code is required' })}
                placeholder="6-digit code"
                className="dearly-input text-center tracking-[0.35em]"
              />
              <div className="relative">
                <input
                  type={showPw ? 'text' : 'password'}
                  {...register('password', { required: 'Password is required', minLength: 8 })}
                  placeholder="Create password (8+ chars, letters & numbers)"
                  className="dearly-input pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPw((s) => !s)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-muted"
                >
                  {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {passwordVal && (
                <div className="space-y-1">
                  <div className="h-1.5 rounded-full bg-blush/40 overflow-hidden">
                    <div
                      className={`h-full ${strength.color} transition-all`}
                      style={{ width: `${(strength.score / 4) * 100}%` }}
                    />
                  </div>
                  <p className="text-[11px] text-muted">{strength.label}</p>
                </div>
              )}
              <input
                type={showPw ? 'text' : 'password'}
                {...register('confirmPassword', { required: 'Please confirm password' })}
                placeholder="Confirm password"
                className="dearly-input"
              />
              <button type="submit" disabled={submitting} className="dearly-btn-primary w-full py-3">
                {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Verify & Activate Account'}
              </button>
              <button
                type="button"
                disabled={submitting || resendCooldown > 0}
                onClick={() => handleResendVerification(pendingEmail)}
                className="dearly-btn-soft w-full text-xs"
              >
                {resendCooldown > 0 ? `Resend Code (${resendCooldown}s)` : 'Resend Verification Code'}
              </button>
              <button
                type="button"
                onClick={() => setEmailStep(1)}
                className="w-full text-xs text-muted hover:text-cocoa"
              >
                Use a different email
              </button>
            </form>
          )
        ) : (
          <form onSubmit={handleSubmit(handleDearlyRegister)} className="space-y-3.5">
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-cocoa mb-1">Full Name</label>
                <input
                  type="text"
                  {...register('name', { required: 'Full name is required' })}
                  placeholder="Your full name"
                  className="dearly-input"
                />
                {errors.name && <p className="text-xs text-rose-500 mt-1">{errors.name.message}</p>}
              </div>
              <div>
                <label className="block text-xs font-medium text-cocoa mb-1">Unique Username</label>
                <input
                  type="text"
                  {...register('username', {
                    required: 'Username is required',
                    pattern: {
                      value: /^[a-zA-Z0-9_.-]{3,30}$/,
                      message: '3-30 chars (letters, numbers, _, ., -)',
                    },
                  })}
                  placeholder="your_username"
                  className="dearly-input"
                />
                {errors.username && <p className="text-xs text-rose-500 mt-1">{errors.username.message}</p>}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-cocoa mb-1">Email Address</label>
              <input
                type="email"
                {...register('email', { required: 'Email is required' })}
                placeholder="you@example.com"
                className="dearly-input"
              />
              {errors.email && <p className="text-xs text-rose-500 mt-1">{errors.email.message}</p>}
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-cocoa mb-1">Password</label>
                <div className="relative">
                  <input
                    type={showPw ? 'text' : 'password'}
                    {...register('password', {
                      required: 'Password is required',
                      minLength: { value: 8, message: 'At least 8 characters' },
                    })}
                    placeholder="Letters & numbers"
                    className="dearly-input pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPw((s) => !s)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted"
                  >
                    {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {errors.password && <p className="text-xs text-rose-500 mt-1">{errors.password.message}</p>}
              </div>
              <div>
                <label className="block text-xs font-medium text-cocoa mb-1">Confirm Password</label>
                <input
                  type={showPw ? 'text' : 'password'}
                  {...register('confirmPassword', { required: 'Confirm password' })}
                  placeholder="Repeat password"
                  className="dearly-input"
                />
              </div>
            </div>

            {passwordVal && (
              <div className="space-y-1">
                <div className="h-1.5 rounded-full bg-blush/40 overflow-hidden">
                  <div
                    className={`h-full ${strength.color} transition-all`}
                    style={{ width: `${(strength.score / 4) * 100}%` }}
                  />
                </div>
                <p className="text-[11px] text-muted">Strength: {strength.label}</p>
              </div>
            )}

            <div className="grid sm:grid-cols-2 gap-3 items-center">
              <div>
                <label className="block text-xs font-medium text-cocoa mb-1">Date of Birth (optional)</label>
                <input type="date" {...register('birthday')} className="dearly-input" />
              </div>
              <div>
                <label className="block text-xs font-medium text-cocoa mb-1">Profile Photo (optional)</label>
                <label className="dearly-input flex items-center gap-2 cursor-pointer text-muted">
                  <Camera className="w-4 h-4 text-dusty shrink-0" />
                  <span className="truncate">{avatarFile ? avatarFile.name : 'Choose photo'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => setAvatarFile(e.target.files?.[0] || null)}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            <label className="flex items-start gap-2 text-xs text-cocoa cursor-pointer pt-1">
              <input
                type="checkbox"
                {...register('termsAccepted', { required: 'Please accept Terms and Privacy Policy' })}
                className="mt-0.5 rounded text-dusty"
              />
              <span>
                I accept Dearly&apos;s{' '}
                <Link to="/terms" className="text-dusty underline">
                  Terms
                </Link>{' '}
                and{' '}
                <Link to="/privacy" className="text-dusty underline">
                  Privacy Policy
                </Link>
                .
              </span>
            </label>
            {errors.termsAccepted && <p className="text-xs text-rose-500">{errors.termsAccepted.message}</p>}

            <button type="submit" disabled={submitting} className="dearly-btn-primary w-full py-3">
              {submitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <>
                  Create Dearly Account <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>
        )}

        <p className="text-sm text-muted text-center mt-6">
          Already have a journal?{' '}
          <Link to="/login" className="text-dusty font-medium hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
