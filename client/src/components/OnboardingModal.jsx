import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, Circle, SkipForward, Sparkles } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { Modal } from './UI';
import { LumiAvatar } from './lumi';

export default function OnboardingModal({ open, onClose, onOpenGuide }) {
  const { updateUserState } = useAuth();
  const navigate = useNavigate();

  const [onboarding, setOnboarding] = useState(null);
  const [lumiPref, setLumiPref] = useState(null);
  const [busyStep, setBusyStep] = useState('');

  useEffect(() => {
    if (!open) return;
    let active = true;
    api
      .get('/ai/onboarding')
      .then((res) => {
        if (!active) return;
        if (res.data?.onboarding) setOnboarding(res.data.onboarding);
        if (res.data?.lumi) setLumiPref(res.data.lumi);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [open]);

  const handleStepAction = async (stepId, action, destination = null) => {
    setBusyStep(stepId || action);
    try {
      const { data } = await api.post('/assistant/onboarding/step', { stepId, action });
      if (data.onboarding) setOnboarding(data.onboarding);
      if (data.user) updateUserState(data.user);
    } catch {
      // allow navigation even if update fails
    } finally {
      setBusyStep('');
    }
    if (destination) {
      onClose();
      navigate(destination);
    }
  };

  const handleCloseSession = async () => {
    try {
      const { data } = await api.post('/assistant/onboarding/complete', {});
      if (data.user) updateUserState(data.user);
    } catch {
      // ignore network failure
    }
    onClose();
  };

  const handleDismissPermanent = async () => {
    try {
      const { data } = await api.post('/assistant/onboarding/step', { action: 'dismiss_permanent' });
      if (data.user) updateUserState(data.user);
    } catch {
      // ignore network failure
    }
    onClose();
  };

  const steps = onboarding?.steps || [];
  const completedCount = onboarding?.completedCount || 0;
  const totalCount = onboarding?.totalCount || 7;
  const pct = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  return (
    <Modal open={open} onClose={handleCloseSession} title="Welcome to your little corner of the internet ♡">
      <div className="space-y-4">
        <p className="text-sm text-cocoa/85 leading-relaxed">
          Let&apos;s set up your Dearly experience gently, at your own pace. Everything starts private unless you choose to share it, and you can skip any step or reopen this guide anytime.
        </p>

        {lumiPref && (
          <div className="rounded-2xl border border-roseSoft/55 bg-blush/30 p-3 flex items-center gap-3">
            <LumiAvatar size={44} personality={lumiPref.personality} interactionState="greeting" />
            <div className="text-xs space-y-0.5">
              <p className="font-semibold text-cocoa">
                Meet Lumi — your {lumiPref.personality} companion ♡
              </p>
              <p className="text-muted">
                You were matched with Lumi&apos;s {lumiPref.personality} voice! You can switch personalities or animations anytime in settings.
              </p>
            </div>
          </div>
        )}

        {/* Progress header */}
        <div className="rounded-2xl border border-roseSoft/45 bg-ivory/80 p-3.5">
          <div className="flex items-center justify-between text-xs font-medium text-cocoa mb-2">
            <span>
              Your Dearly journey: <strong>{completedCount}</strong> of <strong>{totalCount}</strong> steps completed
            </span>
            <span className="text-dusty">{pct}%</span>
          </div>
          <div className="h-2 rounded-full bg-blush/50 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-dusty to-roseSoft transition-all duration-300"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>

        {/* 7 Checklist Steps */}
        <div className="space-y-2 max-h-[48vh] overflow-y-auto pr-1">
          {steps.map((step) => (
            <div
              key={step.id}
              className={`flex items-start justify-between gap-3 rounded-2xl border p-3 transition ${
                step.completed
                  ? 'border-sage/70 bg-sage/20'
                  : 'border-roseSoft/40 bg-ivory/65 hover:border-dusty/70'
              }`}
            >
              <div className="flex items-start gap-2.5 min-w-0">
                <button
                  type="button"
                  disabled={busyStep === step.id}
                  onClick={() => handleStepAction(step.id, 'complete')}
                  title={step.completed ? 'Completed' : 'Mark step done'}
                  className={`mt-0.5 shrink-0 w-6 h-6 rounded-full flex items-center justify-center border transition ${
                    step.completed
                      ? 'bg-dusty border-dusty text-cream'
                      : 'border-roseSoft text-muted hover:border-dusty hover:text-cocoa'
                  }`}
                >
                  {step.completed ? <Check className="w-3.5 h-3.5" /> : <Circle className="w-3.5 h-3.5" />}
                </button>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className={`text-sm font-medium ${step.completed ? 'line-through text-muted' : 'text-cocoa'}`}>
                      {step.label}
                    </span>
                    {step.skipped && !step.completed && (
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-blush/70 text-muted">
                        Skipped
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-muted mt-0.5">{step.desc}</p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {!step.completed && !step.skipped && (
                  <button
                    type="button"
                    disabled={busyStep === step.id}
                    onClick={() => handleStepAction(step.id, 'skip')}
                    className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] text-muted hover:bg-blush/50 hover:text-cocoa transition"
                    title="Skip this step"
                  >
                    <SkipForward className="w-3 h-3" />
                    Skip
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    navigate(step.to);
                  }}
                  className="rounded-full bg-btnBg text-btnText px-3 py-1 text-xs font-medium hover:opacity-90 transition"
                >
                  Open
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-roseSoft/30">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                handleCloseSession();
                if (onOpenGuide) onOpenGuide();
              }}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-dusty hover:underline"
            >
              <Sparkles className="w-3.5 h-3.5" /> Ask Lumi
            </button>
            <button
              type="button"
              onClick={handleDismissPermanent}
              className="text-xs text-muted hover:text-cocoa underline"
            >
              Don&apos;t show automatically
            </button>
          </div>
          <button
            type="button"
            onClick={handleCloseSession}
            className="rounded-full border border-roseSoft/60 px-4 py-1.5 text-xs font-medium text-cocoa hover:bg-blush/50 transition"
          >
            Continue to Dearly
          </button>
        </div>
      </div>
    </Modal>
  );
}
