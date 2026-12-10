import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  Check,
  Film,
  Heart,
  Image as ImageIcon,
  Lock,
  Mic,
  PenLine,
  Sparkles,
  BookMarked,
} from 'lucide-react';
import { DearlyLogo } from '../components/UI';
import { BotanicalSprig, RibbonBow, SparkleCluster, WaxSeal } from '../components/Decorations';

const FEATURES = [
  {
    icon: PenLine,
    title: 'Digital Diary & Mood Journal',
    desc: 'Write with rich formatting, mood tags, weather notes, voice attachments, and calm autosave.',
    tint: 'bg-blush/50',
  },
  {
    icon: ImageIcon,
    title: 'Scrapbook Photo & Video Gallery',
    desc: 'Arrange Polaroid-framed photographs, videos, albums, and locations in masonry or timeline views.',
    tint: 'bg-lavender/60',
  },
  {
    icon: Lock,
    title: 'Future Self Time Capsules',
    desc: 'Seal letters, voice notes, and videos with a server-enforced unlock date and delivery alert.',
    tint: 'bg-ivory',
  },
  {
    icon: BookOpen,
    title: 'Personal Reading & Film Shelves',
    desc: 'Track books, favorite quotes, movies, series, ratings, rewatches, and yearly reading goals.',
    tint: 'bg-sage/60',
  },
  {
    icon: Sparkles,
    title: 'Milestones & Interactive Calendar',
    desc: 'Celebrate birthdays, graduations, anniversaries, and everyday wins with countdowns and reminders.',
    tint: 'bg-blush/40',
  },
  {
    icon: BookMarked,
    title: 'Monthly Recaps & PDF Yearbooks',
    desc: 'Automatically weave your favorite moods, photos, quotes, and chapters into downloadable PDF keepsakes.',
    tint: 'bg-lavender/50',
  },
];

const COMMUNITY_REFLECTIONS = [
  {
    name: 'Clara M.',
    role: 'Illustrative Story · Journaling Keeper',
    quote:
      'Opening my birthday letter from a year ago made me tear up in the best way. Dearly feels like a linen-bound keepsake box.',
  },
  {
    name: 'Elena R.',
    role: 'Illustrative Story · Book & Film Collector',
    quote:
      'I love having my diary, Polaroid trips, reading shelves, and December yearbook in one soft, peaceful place.',
  },
  {
    name: 'Maya S.',
    role: 'Illustrative Story · Voice Note Keeper',
    quote:
      'Recording short voice notes after late-night walks lets me remember exactly how a season of life sounded.',
  },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen dearly-backdrop text-cocoa">
      {/* Top Navigation */}
      <header className="sticky top-0 z-40 border-b border-roseSoft/30 bg-cream/80 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-4 flex items-center justify-between gap-4">
          <Link to="/">
            <DearlyLogo />
          </Link>
          <nav className="hidden md:flex items-center gap-7 text-sm text-cocoa/80">
            <a href="#features" className="hover:text-dusty transition">
              Features
            </a>
            <a href="#how-it-works" className="hover:text-dusty transition">
              How It Works
            </a>
            <a href="#yearbook-preview" className="hover:text-dusty transition">
              Yearbooks
            </a>
            <a href="#pricing" className="hover:text-dusty transition">
              Plans
            </a>
          </nav>
          <div className="flex items-center gap-3">
            <Link to="/login" className="dearly-btn-soft text-sm">
              Sign In
            </Link>
            <Link to="/register" className="dearly-btn-primary text-sm">
              Start Your Journal
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="max-w-7xl mx-auto px-5 sm:px-8 pt-14 pb-20 lg:pt-20 lg:pb-24">
        <div className="grid lg:grid-cols-12 gap-12 items-center">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="lg:col-span-6 space-y-6"
          >
            <span className="inline-flex items-center gap-2 rounded-full border border-roseSoft/60 bg-white/80 px-4 py-1.5 text-xs tracking-wide text-dusty font-medium shadow-sm">
              <Sparkles className="w-3.5 h-3.5" /> Your Private Digital Memory Sanctuary
            </span>
            <h1 className="font-serif text-4xl sm:text-5xl lg:text-6xl leading-[1.12] text-cocoa">
              For the moments you{' '}
              <span className="italic text-dusty font-editorial font-semibold">never want</span> to forget.
            </h1>
            <p className="text-base sm:text-lg text-cocoa/80 leading-relaxed max-w-xl">
              Dearly brings together your daily diary, Polaroid photo gallery, voice notes, book & movie shelves,
              time-capsule letters to your future self, and yearly digital yearbooks in one calm, luminous space.
            </p>
            <div className="flex flex-wrap items-center gap-4 pt-2">
              <Link to="/register" className="dearly-btn-primary px-7 py-3 text-base">
                Create Your Sanctuary <ArrowRight className="w-4 h-4" />
              </Link>
              <Link to="/login" className="dearly-btn-soft px-6 py-3 text-base">
                Sign In
              </Link>
            </div>
            <p className="text-xs text-muted flex items-center gap-2 pt-1">
              <Lock className="w-3.5 h-3.5 text-dusty" /> Private by default · Future letters locked until your chosen
              date
            </p>
          </motion.div>

          {/* Scrapbook Preview Collage */}
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.7, delay: 0.1 }}
            className="lg:col-span-6 relative"
          >
            <div className="relative dearly-card p-6 sm:p-8 bg-gradient-to-br from-cream via-white to-blush/40">
              <RibbonBow className="w-12 h-12 text-dusty absolute -top-5 left-1/2 -translate-x-1/2" />
              <div className="grid sm:grid-cols-2 gap-5 items-start">
                {/* Sample Diary Card */}
                <div className="rounded-2xl bg-cream border border-roseSoft/50 p-5 shadow-sm space-y-3">
                  <div className="flex items-center justify-between text-xs text-muted">
                    <span>Sunday · Golden Hour</span>
                    <span className="px-2.5 py-0.5 rounded-full bg-blush text-cocoa">Grateful 🤍</span>
                  </div>
                  <h3 className="font-serif text-xl text-cocoa">Peonies & Iced Matcha</h3>
                  <p className="text-xs text-cocoa/80 leading-relaxed stationery-lined">
                    Walked through the flower market before noon. Bought pale pink peonies and wrote three pages in the
                    sunlight.
                  </p>
                  <div className="flex items-center gap-2 text-[11px] text-dusty pt-1">
                    <Mic className="w-3.5 h-3.5" /> Voice memo · 01:42 attached
                  </div>
                </div>

                {/* Polaroid & Capsule Stack */}
                <div className="space-y-4">
                  <div className="polaroid-frame -rotate-2">
                    <div className="h-32 rounded-sm bg-gradient-to-br from-blush via-lavender/70 to-ivory flex flex-col items-center justify-center text-dusty">
                      <BotanicalSprig className="w-14 h-14" />
                      <span className="text-[11px] font-editorial italic">Spring picnic in the park</span>
                    </div>
                    <p className="text-center font-editorial italic text-sm text-cocoa mt-2">
                      April 18 · Little Joys ♡
                    </p>
                  </div>

                  <div className="rounded-2xl bg-lavender/45 border border-lavender p-4 flex items-center gap-3">
                    <WaxSeal className="w-11 h-11 shrink-0" />
                    <div>
                      <p className="text-[11px] uppercase tracking-wider text-dusty font-semibold">Time Capsule</p>
                      <p className="font-serif text-sm text-cocoa">Letter to my 30-year-old self</p>
                      <p className="text-xs text-muted">Sealed · Unlocks in 248 days</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
            <SparkleCluster className="w-10 h-10 text-dusty absolute -bottom-4 -right-3" />
          </motion.div>
        </div>
      </section>

      {/* Introduction */}
      <section className="max-w-5xl mx-auto px-5 sm:px-8 py-12 text-center">
        <div className="dearly-card p-8 sm:p-12 bg-gradient-to-r from-blush/30 via-cream to-lavender/30">
          <p className="font-editorial italic text-2xl sm:text-3xl text-cocoa leading-relaxed">
            “Your little corner of the world, filled with everything that makes you, you.”
          </p>
          <p className="text-sm sm:text-base text-muted mt-4 max-w-2xl mx-auto leading-relaxed">
            Instead of scattering your favorite photographs, book reviews, late-night voice memos, and diary pages
            across five apps, Dearly gathers every chapter of your life into one thoughtful personal archive.
          </p>
        </div>
      </section>

      {/* Feature Showcase */}
      <section id="features" className="max-w-7xl mx-auto px-5 sm:px-8 py-16">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <p className="text-xs uppercase tracking-[0.18em] text-dusty font-semibold">Everything Inside</p>
          <h2 className="font-serif text-3xl sm:text-4xl text-cocoa mt-2">
            Crafted for quiet reflection and creative keeping
          </h2>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {FEATURES.map((f) => {
            const Icon = f.icon;
            return (
              <div key={f.title} className="dearly-card p-6 hover:-translate-y-1 transition duration-300">
                <div className={`w-12 h-12 rounded-2xl ${f.tint} flex items-center justify-center mb-4`}>
                  <Icon className="w-5 h-5 text-cocoa" />
                </div>
                <h3 className="font-serif text-xl text-cocoa">{f.title}</h3>
                <p className="text-sm text-muted mt-2 leading-relaxed">{f.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* How Dearly Works */}
      <section id="how-it-works" className="max-w-7xl mx-auto px-5 sm:px-8 py-16">
        <div className="dearly-card p-8 sm:p-12">
          <div className="text-center mb-10">
            <p className="text-xs uppercase tracking-[0.18em] text-dusty font-semibold">How Dearly Works</p>
            <h2 className="font-serif text-3xl text-cocoa mt-2">Three gentle rituals</h2>
          </div>
          <div className="grid md:grid-cols-3 gap-8">
            {[
              {
                step: '01',
                title: 'Capture Your Days',
                text: 'Write a diary entry, snap a Polaroid memory, record a voice note, or log a book you stayed up reading.',
              },
              {
                step: '02',
                title: 'Curate & Seal',
                text: 'Organize moments into timelines and albums, mark milestones, and seal letters for your future self.',
              },
              {
                step: '03',
                title: 'Revisit as Keepsakes',
                text: 'Receive automatic monthly recaps and turn an entire year into an editorial PDF digital yearbook.',
              },
            ].map((item) => (
              <div key={item.step} className="space-y-2.5 text-center md:text-left">
                <span className="inline-block font-editorial italic text-3xl text-dusty">{item.step}</span>
                <h3 className="font-serif text-xl text-cocoa">{item.title}</h3>
                <p className="text-sm text-muted leading-relaxed">{item.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Sample Timeline & Yearbook Preview */}
      <section id="yearbook-preview" className="max-w-7xl mx-auto px-5 sm:px-8 py-16 grid lg:grid-cols-2 gap-8">
        <div className="dearly-card p-7 space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs uppercase tracking-widest text-dusty font-semibold">Sample Timeline</p>
              <h3 className="font-serif text-2xl text-cocoa">Little Moments of Happiness</h3>
            </div>
            <CalendarDays className="w-5 h-5 text-dusty" />
          </div>
          <div className="space-y-4 border-l-2 border-roseSoft/60 pl-5 ml-2">
            {[
              { date: 'March 14', title: 'First cherry blossoms by the canal', tag: 'Paris · Photo' },
              { date: 'June 02', title: 'Finished "Pride & Prejudice" in the garden', tag: 'Reading Shelf' },
              { date: 'September 21', title: 'Moved into my sunlit studio apartment', tag: 'Milestone' },
            ].map((ev) => (
              <div key={ev.title} className="relative bg-cream rounded-2xl p-4 border border-roseSoft/35">
                <span className="w-3 h-3 rounded-full bg-dusty absolute -left-[27px] top-5 ring-4 ring-cream" />
                <p className="text-xs text-dusty font-medium">{ev.date}</p>
                <p className="font-serif text-base text-cocoa mt-0.5">{ev.title}</p>
                <p className="text-xs text-muted mt-1">{ev.tag}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="dearly-card p-7 bg-gradient-to-br from-cream via-blush/25 to-lavender/35 flex flex-col justify-between space-y-6">
          <div>
            <p className="text-xs uppercase tracking-widest text-dusty font-semibold">Sample Digital Yearbook</p>
            <h3 className="font-serif text-2xl text-cocoa mt-1">2026 Keepsake Edition</h3>
            <p className="text-sm text-muted mt-2">
              Choose a soft palette, edit your opening letter, reorder chapters, and export a ready-to-print PDF.
            </p>
          </div>
          <div className="rounded-2xl bg-white/90 border border-roseSoft/50 p-6 shadow-sm space-y-4">
            <div className="text-center border-b border-roseSoft/35 pb-4">
              <p className="font-editorial italic text-sm text-dusty">DEARLY ARCHIVE</p>
              <h4 className="font-serif text-2xl text-cocoa mt-1">My 2026 Yearbook</h4>
              <p className="text-xs text-muted italic">For the moments you never want to forget.</p>
            </div>
            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="rounded-xl bg-blush/35 p-3">
                <p className="font-serif text-xl text-cocoa">64</p>
                <p className="text-[11px] text-muted">Entries</p>
              </div>
              <div className="rounded-xl bg-lavender/45 p-3">
                <p className="font-serif text-xl text-cocoa">18</p>
                <p className="text-[11px] text-muted">Books Read</p>
              </div>
              <div className="rounded-xl bg-sage/55 p-3">
                <p className="font-serif text-xl text-cocoa">142</p>
                <p className="text-[11px] text-muted">Photos</p>
              </div>
            </div>
          </div>
          <Link to="/register" className="dearly-btn-primary w-full">
            Compile Your Own Yearbook
          </Link>
        </div>
      </section>

      {/* Community Stories (illustrative examples) */}
      <section className="max-w-7xl mx-auto px-5 sm:px-8 py-16">
        <div className="text-center mb-10">
          <span className="inline-block px-3 py-1 rounded-full bg-blush/70 text-[11px] uppercase tracking-wider text-cocoa font-medium">
            Illustrative Member Reflections
          </span>
          <h2 className="font-serif text-3xl text-cocoa mt-3">Why keepers fall in love with Dearly</h2>
        </div>
        <div className="grid md:grid-cols-3 gap-6">
          {COMMUNITY_REFLECTIONS.map((t) => (
            <div key={t.name} className="dearly-card p-6 flex flex-col justify-between">
              <p className="font-editorial italic text-lg text-cocoa leading-relaxed">“{t.quote}”</p>
              <div className="mt-5 pt-4 border-t border-roseSoft/30">
                <p className="text-sm font-medium text-cocoa">{t.name}</p>
                <p className="text-xs text-muted">{t.role}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="max-w-5xl mx-auto px-5 sm:px-8 py-16">
        <div className="text-center mb-10">
          <p className="text-xs uppercase tracking-[0.18em] text-dusty font-semibold">Simple & Gentle</p>
          <h2 className="font-serif text-3xl text-cocoa mt-2">Begin your sanctuary for free</h2>
        </div>
        <div className="grid md:grid-cols-2 gap-6">
          <div className="dearly-card p-8 space-y-5">
            <div>
              <h3 className="font-serif text-2xl text-cocoa">Sanctuary Free</h3>
              <p className="text-sm text-muted mt-1">Everything you need to preserve your everyday life.</p>
            </div>
            <p className="font-serif text-4xl text-cocoa">
              $0 <span className="text-sm font-sans text-muted">/ forever</span>
            </p>
            <ul className="space-y-2.5 text-sm text-cocoa/85">
              {[
                'Unlimited diary entries & mood tracking',
                'Photo & video Polaroid gallery',
                'Book & movie trackers',
                'Future Self Time Capsules',
                'Monthly recaps & Yearbook PDF export',
              ].map((feat) => (
                <li key={feat} className="flex items-center gap-2.5">
                  <Check className="w-4 h-4 text-dusty" /> {feat}
                </li>
              ))}
            </ul>
            <Link to="/register" className="dearly-btn-soft w-full">
              Start Free
            </Link>
          </div>

          <div className="dearly-card p-8 space-y-5 bg-gradient-to-br from-blush/35 via-cream to-lavender/35 border-dusty/40">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-serif text-2xl text-cocoa">Keepsake Atelier</h3>
                <p className="text-sm text-muted mt-1">For lifelong archivists & extended media vaults.</p>
              </div>
              <span className="px-3 py-1 rounded-full bg-dusty text-cream text-xs">Coming Soon</span>
            </div>
            <p className="font-serif text-4xl text-cocoa">
              $6 <span className="text-sm font-sans text-muted">/ month</span>
            </p>
            <ul className="space-y-2.5 text-sm text-cocoa/85">
              {[
                'Everything in Sanctuary Free',
                'Extended 4K video & lossless audio vault',
                'Custom printed hardcover yearbook credits',
                'Co-authored shared couple & family timelines',
              ].map((feat) => (
                <li key={feat} className="flex items-center gap-2.5">
                  <Heart className="w-4 h-4 text-dusty fill-blush" /> {feat}
                </li>
              ))}
            </ul>
            <Link to="/register" className="dearly-btn-primary w-full">
              Join Free & Reserve Early Access
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-roseSoft/35 bg-cream/80 mt-12">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-10 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="text-center sm:text-left">
            <DearlyLogo size="sm" />
            <p className="text-xs text-muted mt-1">For the moments you never want to forget.</p>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-sm text-muted">
            <Link to="/about" className="hover:text-cocoa transition">
              About
            </Link>
            <Link to="/privacy" className="hover:text-cocoa transition">
              Privacy Policy
            </Link>
            <Link to="/terms" className="hover:text-cocoa transition">
              Terms
            </Link>
            <Link to="/contact" className="hover:text-cocoa transition">
              Contact
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
