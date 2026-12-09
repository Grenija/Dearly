import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { format } from 'date-fns';
import { Cake, Heart, Loader2, Lock, Save, Sparkles } from 'lucide-react';
import api, { resolveMediaUrl } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { LoadingState } from '../components/UI';

const CARD_THEMES = {
  blush: 'from-blush via-cream to-roseSoft/45',
  lavender: 'from-lavender via-cream to-blush/35',
  ivory: 'from-ivory via-cream to-blush/30',
  sage: 'from-sage via-cream to-ivory',
};

export default function BirthdayPage() {
  const { updateUserState } = useAuth();
  const { showToast } = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    birthday: '',
    birthdayWish: '',
    birthdayReflection: '',
    birthdayTheme: 'blush',
  });

  const loadBirthday = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/birthday');
      setData(res.data);
      setForm({
        birthday: res.data.birthday ? res.data.birthday.slice(0, 10) : '',
        birthdayWish: res.data.birthdayWish || '',
        birthdayReflection: res.data.birthdayReflection || '',
        birthdayTheme: res.data.birthdayTheme || 'blush',
      });
    } catch {
      showToast('Could not load birthday countdown.', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadBirthday();
  }, [loadBirthday]);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api.put('/auth/profile', form);
      updateUserState(res.data.user);
      showToast('Birthday keepsake saved ♡');
      loadBirthday();
    } catch {
      showToast('Could not save birthday settings.', 'error');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingState label="Counting down to your special day..." />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-3xl text-cocoa">Birthday Countdown</h1>
        <p className="text-sm text-muted">
          Celebrate every trip around the sun with wishes, past birthday memories, and letters to your next self.
        </p>
      </div>

      {/* Hero Countdown Card */}
      <section
        className={`dearly-card p-8 sm:p-10 text-center bg-gradient-to-br ${
          CARD_THEMES[form.birthdayTheme] || CARD_THEMES.blush
        } space-y-4`}
      >
        <Cake className="w-10 h-10 text-dusty mx-auto" />
        {data?.daysRemaining !== null && data?.daysRemaining !== undefined ? (
          <>
            <p className="text-xs uppercase tracking-[0.2em] text-dusty font-semibold">
              {format(new Date(data.nextBirthday), 'MMMM do, yyyy')}
            </p>
            <h2 className="font-serif text-5xl sm:text-6xl text-cocoa">
              {data.daysRemaining === 0 ? 'Happy Birthday! ♡' : `${data.daysRemaining} days`}
            </h2>
            <p className="text-sm text-muted">
              {data.daysRemaining === 0 ? 'Wishing you the softest, happiest day.' : 'until your next birthday celebration'}
            </p>
          </>
        ) : (
          <p className="font-editorial italic text-xl text-cocoa">
            Add your birthday below to start your personal countdown ♡
          </p>
        )}
      </section>

      <div className="grid lg:grid-cols-12 gap-6">
        <form onSubmit={handleSave} className="lg:col-span-6 dearly-card p-6 space-y-4">
          <h3 className="font-serif text-2xl text-cocoa flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-dusty" /> Wishes & Design
          </h3>
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-muted block mb-1">Birthday Date</label>
              <input
                type="date"
                value={form.birthday}
                onChange={(e) => setForm((f) => ({ ...f, birthday: e.target.value }))}
                className="dearly-input"
              />
            </div>
            <div>
              <label className="text-xs text-muted block mb-1">Countdown Design</label>
              <select
                value={form.birthdayTheme}
                onChange={(e) => setForm((f) => ({ ...f, birthdayTheme: e.target.value }))}
                className="dearly-input"
              >
                <option value="blush">Blush Ribbon</option>
                <option value="lavender">Lavender Dream</option>
                <option value="ivory">Warm Ivory</option>
                <option value="sage">Sage Botanical</option>
              </select>
            </div>
          </div>
          <div>
            <label className="text-xs text-muted block mb-1">Personal Birthday Wishes</label>
            <textarea
              rows={3}
              value={form.birthdayWish}
              onChange={(e) => setForm((f) => ({ ...f, birthdayWish: e.target.value }))}
              placeholder="What do you wish for your next year?"
              className="dearly-input"
            />
          </div>
          <div>
            <label className="text-xs text-muted block mb-1">Birthday Reflection</label>
            <textarea
              rows={3}
              value={form.birthdayReflection}
              onChange={(e) => setForm((f) => ({ ...f, birthdayReflection: e.target.value }))}
              placeholder="What are you proudest of from this past year?"
              className="dearly-input"
            />
          </div>
          <div className="flex flex-wrap gap-3">
            <button type="submit" disabled={saving} className="dearly-btn-primary">
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <><Save className="w-4 h-4" /> Save Wishes</>}
            </button>
            <Link to="/app/time-capsule?new=1" className="dearly-btn-soft">
              <Lock className="w-4 h-4 text-dusty" /> Write Future Birthday Letter
            </Link>
          </div>
        </form>

        <div className="lg:col-span-6 space-y-5">
          <div className="dearly-card p-6 space-y-3">
            <h3 className="font-serif text-xl text-cocoa flex items-center gap-2">
              <Heart className="w-4 h-4 text-dusty fill-blush" /> Birthday Letters
            </h3>
            {data?.birthdayLetters?.length ? (
              data.birthdayLetters.map((l) => (
                <Link
                  key={l._id}
                  to="/app/time-capsule"
                  className="block rounded-2xl bg-cream p-3.5 border border-roseSoft/40"
                >
                  <p className="font-serif text-base text-cocoa">{l.title}</p>
                  <p className="text-xs text-muted">{l.isLocked ? 'Sealed until unlock date' : 'Unlocked ♡'}</p>
                </Link>
              ))
            ) : (
              <p className="text-xs text-muted">No birthday future letters sealed yet.</p>
            )}
          </div>

          <div className="dearly-card p-6 space-y-3">
            <h3 className="font-serif text-xl text-cocoa">Previous Birthday Memories & Photos</h3>
            {data?.pastBirthdayMemories?.map((m) => (
              <Link
                key={m._id}
                to={`/app/diary?id=${m._id}`}
                className="block rounded-2xl bg-cream p-3 border border-roseSoft/35 text-sm text-cocoa"
              >
                {format(new Date(m.entryDate), 'yyyy')}: {m.title}
              </Link>
            ))}
            {data?.birthdayPhotos?.length > 0 && (
              <div className="grid grid-cols-3 gap-3 pt-2">
                {data.birthdayPhotos.map((p) => (
                  <div key={p._id} className="polaroid-frame">
                    <img src={resolveMediaUrl(p.mediaUrl)} alt={p.title} className="h-20 w-full object-cover" />
                  </div>
                ))}
              </div>
            )}
            {!data?.pastBirthdayMemories?.length && !data?.birthdayPhotos?.length && (
              <p className="text-xs text-muted">Memories saved on your birthday will appear here each year.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
