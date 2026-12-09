import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Heart, KeyRound, Loader2, ShieldCheck } from 'lucide-react';
import { useAdminAuth } from '../../context/AdminAuthContext';

export default function AdminLoginPage() {
  const { adminUser, adminLogin, verifyAdmin2FA } = useAdminAuth();
  const navigate = useNavigate();

  const [login, setLogin] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [showPw, setShowPw] = useState(false);
  const [twoFactorStep, setTwoFactorStep] = useState({ required: false, tempToken: '' });
  const [totpCode, setTotpCode] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (adminUser) {
    return <Navigate to="/admin/dashboard" replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await adminLogin({ login, password, rememberMe });
      if (res.requiresTwoFactor) {
        setTwoFactorStep({ required: true, tempToken: res.tempToken });
      } else {
        navigate('/admin/dashboard', { replace: true });
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to sign in to Admin Studio.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerify2FA = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await verifyAdmin2FA({ tempToken: twoFactorStep.tempToken, code: totpCode });
      navigate('/admin/dashboard', { replace: true });
    } catch (err) {
      setError(err.response?.data?.message || 'Invalid authenticator code.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-[#F9F4F6] via-[#FFF9F5] to-[#F3E9EF] px-4 py-10 text-[#2E2428]">
      <div className="w-full max-w-md rounded-3xl bg-white border border-[#E8B8C8]/60 shadow-xl p-7 sm:p-9 space-y-6">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#E8B8C8] to-[#C98FA5] text-white flex items-center justify-center mx-auto shadow-sm">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <h1 className="font-serif text-2xl font-semibold text-[#2E2428]">
            Dearly Admin Studio
          </h1>
          <p className="text-xs text-[#7E6B73]">
            Authorised platform administration &amp; community care portal
          </p>
        </div>

        {error && (
          <div className="rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs text-rose-700">
            {error}
          </div>
        )}

        {!twoFactorStep.required ? (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="text-xs font-medium text-[#5A474E] block mb-1.5">
                Administrator Email or Username
              </label>
              <input
                type="text"
                required
                value={login}
                onChange={(e) => setLogin(e.target.value)}
                placeholder="admin@dearly.app or username"
                className="w-full rounded-2xl border border-[#E4CFD7] bg-[#FDFBFC] px-4 py-2.5 text-sm text-[#2E2428] focus:outline-none focus:border-[#C98FA5]"
              />
            </div>

            <div>
              <label className="text-xs font-medium text-[#5A474E] block mb-1.5">
                Password
              </label>
              <div className="relative">
                <input
                  type={showPw ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••"
                  className="w-full rounded-2xl border border-[#E4CFD7] bg-[#FDFBFC] pl-4 pr-11 py-2.5 text-sm text-[#2E2428] focus:outline-none focus:border-[#C98FA5]"
                />
                <button
                  type="button"
                  onClick={() => setShowPw((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8F7A82] hover:text-[#2E2428]"
                >
                  {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs text-[#6B5860] cursor-pointer">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
              />
              Keep administrator session active on this device
            </label>

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-full bg-[#C98FA5] text-white py-2.5 text-sm font-medium hover:opacity-90 transition flex items-center justify-center gap-2 shadow-sm disabled:opacity-50"
            >
              {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Sign In to Admin Dashboard'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleVerify2FA} className="space-y-4">
            <div className="rounded-2xl bg-[#FBF6F8] border border-[#E8B8C8]/60 p-4 text-xs text-[#5A474E] flex items-center gap-2.5">
              <KeyRound className="w-5 h-5 text-[#C98FA5] shrink-0" />
              <span>Two-factor authentication is enabled. Enter your 6-digit authenticator code.</span>
            </div>
            <input
              type="text"
              required
              maxLength={6}
              value={totpCode}
              onChange={(e) => setTotpCode(e.target.value)}
              placeholder="000000"
              className="w-full rounded-2xl border border-[#E4CFD7] bg-[#FDFBFC] px-4 py-3 text-center tracking-[0.4em] font-mono text-lg text-[#2E2428] focus:outline-none focus:border-[#C98FA5]"
            />
            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-full bg-[#C98FA5] text-white py-2.5 text-sm font-medium hover:opacity-90 transition"
            >
              {submitting ? 'Verifying...' : 'Verify & Enter Admin Studio'}
            </button>
          </form>
        )}

        <div className="pt-4 border-t border-[#EFE3E8] flex items-center justify-between text-xs text-[#8F7A82]">
          <Link to="/" className="inline-flex items-center gap-1 hover:text-[#2E2428]">
            <Heart className="w-3.5 h-3.5 text-[#C98FA5]" /> Back to Dearly
          </Link>
          <Link to="/login" className="hover:text-[#2E2428]">
            Member Sign In
          </Link>
        </div>
      </div>
    </div>
  );
}
