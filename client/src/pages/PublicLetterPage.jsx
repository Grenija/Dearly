import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Lock } from 'lucide-react';
import api, { resolveMediaUrl } from '../services/api';
import { DearlyLogo, LoadingState } from '../components/UI';

export default function PublicLetterPage() {
  const { slug } = useParams();
  const [letter, setLetter] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get(`/letters/shared/${slug}`)
      .then((res) => setLetter(res.data.letter))
      .catch((err) => setError(err.response?.data?.message || 'This letter is private or unavailable.'))
      .finally(() => setLoading(false));
  }, [slug]);

  if (loading) {
    return (
      <div className="min-h-screen dearly-backdrop flex items-center justify-center">
        <LoadingState label="Unfolding your letter..." />
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen dearly-backdrop flex items-center justify-center p-6">
        <div className="dearly-card p-10 max-w-md text-center space-y-4">
          <Lock className="w-10 h-10 text-dusty mx-auto" />
          <h1 className="font-serif text-2xl text-cocoa">Private Letter</h1>
          <p className="text-sm text-muted">{error}</p>
          <Link to="/" className="dearly-btn-primary">
            Visit Dearly
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen dearly-backdrop py-12 px-5">
      <div className="max-w-2xl mx-auto dearly-card p-8 sm:p-12 space-y-6">
        <div className="flex items-center justify-between">
          <Link to="/">
            <DearlyLogo />
          </Link>
          <span className="text-xs text-muted">From {letter.owner?.name}</span>
        </div>
        <div>
          <p className="text-xs uppercase tracking-widest text-dusty font-semibold">For {letter.recipientName}</p>
          <h1 className="font-serif text-3xl text-cocoa mt-1">{letter.title}</h1>
        </div>
        <div className="rounded-2xl bg-cream border border-roseSoft/45 p-6 font-editorial italic text-xl text-cocoa whitespace-pre-wrap stationery-lined">
          {letter.content.replace(/<[^>]+>/g, '\n')}
        </div>
        {letter.photos?.length > 0 && (
          <div className="grid grid-cols-2 gap-3">
            {letter.photos.map((p, i) => (
              <img key={i} src={resolveMediaUrl(p.url)} alt="Memory" className="rounded-2xl object-cover h-44 w-full" />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
