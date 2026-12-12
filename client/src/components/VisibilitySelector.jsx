import { Lock, Users, Globe, UserCheck } from 'lucide-react';

export const VISIBILITY_LABELS = {
  only_me: 'Only Me',
  private: 'Only Me',
  followers: 'Followers',
  public: 'Public',
  selected_people: 'Selected People',
};

export function VisibilityBadge({ visibility = 'only_me' }) {
  const normalized = visibility === 'private' ? 'only_me' : visibility;
  const Icon =
    normalized === 'public'
      ? Globe
      : normalized === 'followers'
        ? Users
        : normalized === 'selected_people'
          ? UserCheck
          : Lock;
  return (
    <span className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-blush/45 text-cocoa">
      <Icon className="w-2.5 h-2.5 text-dusty" />
      {VISIBILITY_LABELS[normalized] || 'Only Me'}
    </span>
  );
}

export default function VisibilitySelector({ visibility, onChange, allowedUsernames = '', onAllowedChange }) {
  const normalized = visibility === 'private' ? 'only_me' : visibility || 'only_me';

  return (
    <div className="space-y-2">
      <label className="text-xs text-muted block">Who Can View This</label>
      <select
        value={normalized}
        onChange={(e) => onChange(e.target.value)}
        className="dearly-input text-xs"
      >
        <option value="only_me">Only Me</option>
        <option value="followers">Followers</option>
        <option value="public">Public</option>
        <option value="selected_people">Selected People</option>
      </select>
      <p className="text-[11px] text-muted leading-snug">
        {normalized === 'only_me' && 'Visible only to you.'}
        {normalized === 'followers' && 'Visible to your approved followers.'}
        {normalized === 'public' && 'Visible publicly when your account is Public (followers-only if your account is Private).'}
        {normalized === 'selected_people' && 'Visible only to the specific people you allow below.'}
      </p>
      {normalized === 'selected_people' && onAllowedChange && (
        <input
          type="text"
          value={allowedUsernames}
          onChange={(e) => onAllowedChange(e.target.value)}
          placeholder="Allowed @usernames (comma-separated)"
          className="dearly-input text-xs"
        />
      )}
    </div>
  );
}
