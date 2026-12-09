import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { Loader2 } from 'lucide-react';
import api from '../services/api';
import { useToast } from '../context/ToastContext';
import { DearlyLogo } from '../components/UI';

export default function ResetPasswordPage() {
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);
  const { register, handleSubmit } = useForm({ defaultValues: { token } });

  const onSubmit = async (values) => {
    setSubmitting(true);
    try {
      await api.post('/auth/reset-password', values);
      showToast('Password updated! Please sign in.');
      navigate('/login');
    } catch (err) {
      showToast(err.response?.data?.message || 'Reset failed.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen dearly-backdrop flex items-center justify-center p-5">
      <div className="w-full max-w-md dearly-card p-8 text-center">
        <DearlyLogo />
        <h1 className="font-serif text-2xl text-cocoa mt-5">Choose a new password</h1>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 mt-6 text-left">
          <input type="hidden" {...register('token')} />
          <div>
            <label className="block text-xs font-medium text-cocoa mb-1">New Password</label>
            <input
              type="password"
              {...register('password', { required: true, minLength: 8 })}
              placeholder="At least 8 characters"
              className="dearly-input"
            />
          </div>
          <button type="submit" disabled={submitting} className="dearly-btn-primary w-full">
            {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Save New Password'}
          </button>
        </form>
        <Link to="/login" className="inline-block mt-6 text-sm text-dusty hover:underline">
          Return to Sign In
        </Link>
      </div>
    </div>
  );
}
