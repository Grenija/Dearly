import { Link } from 'react-router-dom';
import { Lock, ShieldCheck, Sparkles } from 'lucide-react';
import { DearlyLogo } from '../components/UI';
import { RibbonBow } from '../components/Decorations';
import GoogleAuthButton from '../components/GoogleAuthButton';

export default function RegisterPage() {
  return (
    <div className="min-h-screen dearly-backdrop flex items-center justify-center p-5">
      <div className="w-full max-w-md dearly-card p-8 relative space-y-6">
        <RibbonBow className="w-10 h-10 text-dusty absolute -top-5 left-1/2 -translate-x-1/2" />
        <div className="text-center space-y-2">
          <Link to="/" className="inline-block">
            <DearlyLogo />
          </Link>
          <h1 className="font-serif text-2xl sm:text-3xl text-cocoa">Create your sanctuary</h1>
          <p className="text-sm text-muted">Your life, beautifully remembered.</p>
        </div>

        <div className="rounded-2xl bg-blush/30 border border-roseSoft/50 p-4 space-y-2 text-xs text-cocoa/85">
          <p className="font-medium text-cocoa flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-dusty" /> Google-Verified Registration
          </p>
          <p className="leading-relaxed">
            New Dearly accounts are created with your Google Account for verified sign-in, private ownership, and seamless recovery.
          </p>
        </div>

        <GoogleAuthButton label="Continue with Google to Join" />

        <div className="flex items-center justify-center gap-2 text-[11px] text-muted">
          <Lock className="w-3.5 h-3.5 text-dusty" />
          <span>Your journal and memories start private by default.</span>
        </div>

        <p className="text-[11px] text-muted text-center">
          By continuing, you agree to Dearly&apos;s{' '}
          <Link to="/terms" className="text-dusty underline">
            Terms
          </Link>{' '}
          and{' '}
          <Link to="/privacy" className="text-dusty underline">
            Privacy Policy
          </Link>
          .
        </p>

        <div className="pt-4 border-t border-roseSoft/30 text-center space-y-2">
          <p className="text-xs text-muted">
            Already created a Dearly account previously?
          </p>
          <Link
            to="/login"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-dusty hover:underline"
          >
            <Sparkles className="w-3.5 h-3.5" /> Sign in to your existing or legacy account
          </Link>
        </div>
      </div>
    </div>
  );
}
