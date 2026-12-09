import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { format } from 'date-fns';
import { Lock, MapPin } from 'lucide-react';
import api, { resolveMediaUrl } from '../services/api';
import { DearlyLogo, LoadingState } from '../components/UI';

export default function PublicTimelinePage() {
  const { slug } = useParams();
  const [timeline, setTimeline] = useState(null);
  const [items, setItems] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get(`/timelines/${slug}`)
      .then((res) => {
        setTimeline(res.data.timeline);
        setItems(res.data.items || []);
      })
      .catch((err) => setError(err.response?.data?.message || 'Timeline is private or unavailable.'))
      .finally(() => setLoading(false));
  }, [slug]);

  if (loading) {
    return (
      <div className="min-h-screen dearly-backdrop flex items-center justify-center">
        <LoadingState label="Opening shared memory timeline..." />
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen dearly-backdrop flex items-center justify-center p-6">
        <div className="dearly-card p-10 max-w-md text-center space-y-4">
          <Lock className="w-10 h-10 text-dusty mx-auto" />
          <h1 className="font-serif text-2xl text-cocoa">Private Memory Timeline</h1>
          <p className="text-sm text-muted">{error}</p>
          <Link to="/" className="dearly-btn-primary">
            Visit Dearly
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen dearly-backdrop py-10 px-5 sm:px-8">
      <div className="max-w-4xl mx-auto space-y-8">
        <div className="flex items-center justify-between">
          <Link to="/">
            <DearlyLogo />
          </Link>
          <span className="text-xs text-muted">Curated by {timeline.owner?.name}</span>
        </div>

        <div className="dearly-card p-7 sm:p-10 text-center space-y-3">
          {timeline.coverUrl && (
            <img
              src={resolveMediaUrl(timeline.coverUrl)}
              alt={timeline.title}
              className="h-56 w-full object-cover rounded-2xl mb-4"
            />
          )}
          <h1 className="font-serif text-3xl sm:text-4xl text-cocoa">{timeline.title}</h1>
          {timeline.description && <p className="text-base text-muted max-w-2xl mx-auto">{timeline.description}</p>}
        </div>

        <div className="space-y-6 border-l-2 border-roseSoft/70 pl-6 ml-3">
          {items.map((item) => (
            <div key={item._id} className="dearly-card p-5 relative space-y-3">
              <span className="w-3.5 h-3.5 rounded-full bg-dusty absolute -left-[32px] top-6 ring-4 ring-cream" />
              <p className="text-xs text-dusty font-medium">
                {item.dateLabel || format(new Date(item.eventDate), 'MMMM d, yyyy')}
              </p>
              <h2 className="font-serif text-2xl text-cocoa">{item.title}</h2>
              {item.mediaUrl && (
                <div className="rounded-2xl overflow-hidden max-h-96 bg-blush/20">
                  {item.mediaType === 'video' ? (
                    <video src={resolveMediaUrl(item.mediaUrl)} controls className="w-full max-h-96" />
                  ) : (
                    <img src={resolveMediaUrl(item.mediaUrl)} alt={item.title} className="w-full object-cover max-h-96" />
                  )}
                </div>
              )}
              {item.caption && <p className="text-sm text-cocoa/85 leading-relaxed">{item.caption}</p>}
              {item.location && (
                <p className="text-xs text-muted flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-dusty" /> {item.location}
                </p>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
