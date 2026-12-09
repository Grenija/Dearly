import { AnimatePresence, motion } from 'framer-motion';
import { Heart, Loader2, Star, X } from 'lucide-react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { EmptyIllustration } from './Decorations';

export function DearlyLogo({ size = 'md' }) {
  const sizes = {
    sm: 'text-xl',
    md: 'text-2xl',
    lg: 'text-4xl',
  };
  return (
    <span className="inline-flex items-center gap-2 select-none">
      <span className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-gradient-to-br from-blush to-roseSoft text-cream shadow-sm">
        <Heart className="w-4 h-4 fill-cream text-cream" />
      </span>
      <span className={`font-serif font-semibold tracking-tight text-cocoa ${sizes[size] || sizes.md}`}>
        Dearly
      </span>
    </span>
  );
}

export function Modal({ open, onClose, title, subtitle, children, maxWidth = 'max-w-2xl' }) {
  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-cocoa/35 backdrop-blur-sm"
          />
          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.97 }}
            className={`relative z-10 w-full ${maxWidth} rounded-3xl bg-cream border border-roseSoft/50 shadow-soft p-6 sm:p-7 max-h-[90vh] overflow-y-auto`}
          >
            <div className="flex items-start justify-between gap-4 mb-5">
              <div>
                <h3 className="font-serif text-2xl font-semibold text-cocoa">{title}</h3>
                {subtitle && <p className="text-sm text-muted mt-0.5">{subtitle}</p>}
              </div>
              <button
                type="button"
                onClick={onClose}
                className="rounded-full p-2 text-muted hover:bg-blush/50 hover:text-cocoa transition"
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {children}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

export function EmptyState({ title, description, actionLabel, onAction, variant = 'diary' }) {
  return (
    <div className="dearly-card p-10 text-center max-w-lg mx-auto my-6">
      <EmptyIllustration variant={variant} />
      <h3 className="font-serif text-2xl text-cocoa mt-5">{title}</h3>
      <p className="text-sm text-muted mt-2 leading-relaxed">{description}</p>
      {actionLabel && onAction && (
        <button type="button" onClick={onAction} className="dearly-btn-primary mt-6">
          {actionLabel}
        </button>
      )}
    </div>
  );
}

export function LoadingState({ label = 'Gathering your memories...' }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-muted">
      <Loader2 className="w-8 h-8 animate-spin text-dusty mb-3" />
      <p className="text-sm font-editorial italic text-base">{label}</p>
    </div>
  );
}

export function StarRating({ value = 0, onChange, readonly = false }) {
  return (
    <div className="inline-flex items-center gap-1">
      {[1, 2, 3, 4, 5].map((star) => (
        <button
          key={star}
          type="button"
          disabled={readonly}
          onClick={() => onChange && onChange(star)}
          className={`${readonly ? 'cursor-default' : 'cursor-pointer hover:scale-110'} transition`}
          aria-label={`${star} stars`}
        >
          <Star
            className={`w-4 h-4 ${
              star <= value ? 'fill-dusty text-dusty' : 'text-roseSoft/70'
            }`}
          />
        </button>
      ))}
    </div>
  );
}

export function ProtectedRoute({ children }) {
  const { isAuthenticated, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen dearly-backdrop flex items-center justify-center">
        <LoadingState label="Opening your Dearly sanctuary..." />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return children;
}
