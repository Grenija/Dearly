import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { Loader2, Mail } from 'lucide-react';
import api from '../services/api';
import { useToast } from '../context/ToastContext';
import { DearlyLogo } from '../components/UI';

export default function ForgotPasswordPage() {
  const { showToast } = useToast();
  const [sent, setSent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const { register, handleSubmit } = useForm();

  const onSubmit = async ({ email }) => {
    setSubmitting(true);
    try {
      await api.post('/auth/forgot-password', { email });
      setSent(true);
      showToast('Check your email for reset instructions.');
    } catch (err) {
      showToast(err.response?.data?.message || 'Unable to process request.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen dearly-backdrop flex items-center justify-center p-5">
      <div className="w-full max-w-md dearly-card p-8 text-center">
        <DearlyLogo />
        <h1 className="font-serif text-2xl text-cocoa mt-5">Reset your password</h1>
        <p className="text-sm text-muted mt-1 mb-6">
          Enter your email and we will send a gentle link to restore access.
        </p>
        {sent ? (
          <div className="rounded-2xl bg-blush/40 p-5 text-sm text-cocoa">
            If an account exists for that email, a password reset link has been sent.
          </div>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 text-left">
            <div className="relative">
              <Mail className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                {...register('email', { required: true })}
                placeholder="you@example.com"
                className="dearly-input pl-10"
              />
            </div>
            <button type="submit" disabled={submitting} className="dearly-btn-primary w-full">
              {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Send Reset Link'}
            </button>
          </form>
        )}
        <Link to="/login" className="inline-block mt-6 text-sm text-dusty hover:underline">
          Back to Sign In
        </Link>
      </div>
    </div>
  );
}
