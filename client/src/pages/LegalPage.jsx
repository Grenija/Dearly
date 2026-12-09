import { Link } from 'react-router-dom';
import { DearlyLogo } from '../components/UI';

const CONTENT = {
  about: {
    title: 'About Dearly',
    body: 'Dearly was created as a soft, private digital sanctuary for documenting everyday life. Whether you are preserving Polaroid snapshots, tracking the novels that moved you, or sealing letters for your future self, every page belongs solely to you.',
  },
  privacy: {
    title: 'Privacy Policy',
    body: 'Your memories are private by default. All diary entries, uploaded photos, voice recordings, and time-capsule letters are scoped to your authenticated account, protected with bcrypt password hashing and JWT authentication. Sealed future letters are never exposed by our API before their unlock date.',
  },
  terms: {
    title: 'Terms of Sanctuary',
    body: 'You retain full ownership of everything you write, record, or upload in Dearly. You may export your complete personal archive or delete your account at any time from Profile & Settings.',
  },
  contact: {
    title: 'Contact Us',
    body: 'Have a question, feature wish, or keepsake story to share? Reach our team anytime at hello@dearly.app.',
  },
};

export default function LegalPage({ pageKey = 'about' }) {
  const info = CONTENT[pageKey] || CONTENT.about;
  return (
    <div className="min-h-screen dearly-backdrop p-6 sm:p-12">
      <div className="max-w-3xl mx-auto dearly-card p-8 sm:p-12 space-y-6">
        <Link to="/" className="inline-block">
          <DearlyLogo />
        </Link>
        <h1 className="font-serif text-3xl text-cocoa">{info.title}</h1>
        <p className="text-base text-cocoa/85 leading-relaxed">{info.body}</p>
        <Link to="/" className="dearly-btn-soft">
          Return Home
        </Link>
      </div>
    </div>
  );
}
