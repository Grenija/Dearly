import { X } from 'lucide-react';
import { useAdminAuth } from '../context/AdminAuthContext';

export function useAdminSurface() {
  const { dashboardTheme } = useAdminAuth();
  const isDark = dashboardTheme === 'dark';
  return {
    isDark,
    card: isDark
      ? 'rounded-2xl border border-[#322634] bg-[#1C1622] text-[#F3ECF0] shadow-sm'
      : 'rounded-2xl border border-[#EADCE2] bg-white text-[#2E2428] shadow-sm',
    subCard: isDark
      ? 'rounded-xl border border-[#322634] bg-[#241C2B] text-[#E7DCE1]'
      : 'rounded-xl border border-[#F0E4E9] bg-[#FAF7F9] text-[#43353A]',
    muted: isDark ? 'text-[#B89CA7]' : 'text-[#7E6B73]',
    input: isDark
      ? 'w-full rounded-xl border border-[#3B2D3E] bg-[#14101A] px-3.5 py-2 text-xs text-[#F3ECF0] placeholder:text-[#8E7784] focus:outline-none focus:border-[#C98FA5]'
      : 'w-full rounded-xl border border-[#E2CED6] bg-[#FDFBFC] px-3.5 py-2 text-xs text-[#2E2428] placeholder:text-[#9A878F] focus:outline-none focus:border-[#C98FA5]',
    tableRow: isDark
      ? 'border-b border-[#2E2331] hover:bg-[#241C2B]/70 transition'
      : 'border-b border-[#F2E7EC] hover:bg-[#FDF9FB] transition',
  };
}

export function AdminBadge({ children, tone = 'neutral' }) {
  const tones = {
    neutral: 'bg-[#F3EBF0] text-[#5B4850] border-[#E4D1DA]',
    rose: 'bg-[#F6DCE5] text-[#8E4A64] border-[#E8B8C8]',
    green: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    amber: 'bg-amber-100 text-amber-800 border-amber-200',
    red: 'bg-rose-100 text-rose-800 border-rose-200',
    blue: 'bg-sky-100 text-sky-800 border-sky-200',
  };
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium border ${tones[tone] || tones.neutral}`}>
      {children}
    </span>
  );
}

export function AdminStatCard({ title, value, subtext, icon: Icon }) {
  const s = useAdminSurface();
  return (
    <div className={`${s.card} p-4 sm:p-5 flex items-start justify-between gap-3`}>
      <div className="min-w-0">
        <p className={`text-xs font-medium ${s.muted}`}>{title}</p>
        <p className="text-2xl font-serif font-semibold mt-1">{value ?? '—'}</p>
        {subtext && <p className={`text-[11px] mt-1 ${s.muted}`}>{subtext}</p>}
      </div>
      {Icon && (
        <div className="w-10 h-10 rounded-xl bg-[#F6DCE5]/80 text-[#A85F7B] flex items-center justify-center shrink-0">
          <Icon className="w-5 h-5" />
        </div>
      )}
    </div>
  );
}

export function AdminModal({ open, onClose, title, children, maxWidth = 'max-w-lg' }) {
  const s = useAdminSurface();
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto">
      <div className="fixed inset-0 bg-black/50 backdrop-blur-xs" onClick={onClose} />
      <div className={`relative z-10 w-full ${maxWidth} ${s.card} p-6 max-h-[88vh] overflow-y-auto`}>
        <div className="flex items-center justify-between gap-3 mb-4 pb-3 border-b border-inherit">
          <h3 className="font-serif text-lg font-semibold">{title}</h3>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:opacity-75">
            <X className="w-4 h-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function formatBytes(bytes = 0) {
  if (!bytes || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  let val = bytes;
  let idx = 0;
  while (val >= 1024 && idx < units.length - 1) {
    val /= 1024;
    idx += 1;
  }
  return `${val.toFixed(idx === 0 ? 0 : 1)} ${units[idx]}`;
}
