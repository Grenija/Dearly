import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { formatDistanceToNow } from 'date-fns';
import { Bell, Check, CheckCheck, Trash2 } from 'lucide-react';
import api from '../services/api';
import { useToast } from '../context/ToastContext';
import { EmptyState, LoadingState } from '../components/UI';

export default function NotificationsPage() {
  const { showToast } = useToast();
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/notifications');
      setNotifications(data.notifications || []);
    } catch {
      showToast('Could not load notifications.', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    load();
  }, [load]);

  const markRead = async (id) => {
    await api.patch(`/notifications/${id}/read`);
    load();
  };

  const markAllRead = async () => {
    await api.patch('/notifications/read-all');
    showToast('All notifications marked as read.');
    load();
  };

  const remove = async (id) => {
    await api.delete(`/notifications/${id}`);
    load();
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl text-cocoa">Notifications</h1>
          <p className="text-sm text-muted">Milestone reminders, unlocked time capsules, monthly recaps, and yearbooks.</p>
        </div>
        {notifications.some((n) => !n.isRead) && (
          <button type="button" onClick={markAllRead} className="dearly-btn-soft">
            <CheckCheck className="w-4 h-4 text-dusty" /> Mark All Read
          </button>
        )}
      </div>

      {loading ? (
        <LoadingState label="Checking your inbox..." />
      ) : notifications.length === 0 ? (
        <EmptyState
          title="All caught up ♡"
          description="When a future letter unlocks, a milestone approaches, or a monthly recap is ready, you will see it here."
        />
      ) : (
        <div className="space-y-3">
          {notifications.map((n) => (
            <div
              key={n._id}
              className={`dearly-card p-5 flex items-start justify-between gap-4 ${
                n.isRead ? 'opacity-75' : 'bg-gradient-to-r from-blush/30 to-white border-dusty/45'
              }`}
            >
              <div className="flex items-start gap-3.5">
                <div className="w-10 h-10 rounded-full bg-blush/60 flex items-center justify-center shrink-0 mt-0.5">
                  <Bell className="w-4 h-4 text-dusty" />
                </div>
                <div>
                  <Link
                    to={n.link || '/app'}
                    onClick={() => !n.isRead && markRead(n._id)}
                    className="font-serif text-lg text-cocoa hover:underline"
                  >
                    {n.title}
                  </Link>
                  <p className="text-sm text-cocoa/80 mt-0.5">{n.message}</p>
                  <p className="text-xs text-muted mt-1.5">
                    {formatDistanceToNow(new Date(n.createdAt), { addSuffix: true })}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {!n.isRead && (
                  <button
                    type="button"
                    onClick={() => markRead(n._id)}
                    className="dearly-btn-soft text-xs py-1.5"
                    title="Mark as read"
                  >
                    <Check className="w-3.5 h-3.5" /> Read
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => remove(n._id)}
                  className="dearly-btn-soft text-xs py-1.5 text-rose-600"
                  title="Delete"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
