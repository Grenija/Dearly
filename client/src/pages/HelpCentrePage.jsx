import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  ChevronDown,
  ChevronUp,
  HelpCircle,
  LifeBuoy,
  Search,
  Sparkles,
  Wrench,
} from 'lucide-react';
import api from '../services/api';

export default function HelpCentrePage() {
  const navigate = useNavigate();

  const [data, setData] = useState({
    categories: [],
    explorerGroups: [],
    tutorials: [],
    troubleshooting: [],
  });
  const [selectedCat, setSelectedCat] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState(null);
  const [openFaqKey, setOpenFaqKey] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    api
      .get('/assistant/faqs', { params: { page: '/app/help' } })
      .then((res) => {
        if (!active) return;
        setData({
          categories: res.data.categories || [],
          explorerGroups: res.data.explorerGroups || [],
          tutorials: res.data.tutorials || [],
          troubleshooting: res.data.troubleshooting || [],
        });
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const q = searchQuery.trim();
    if (!q) {
      setSearchResults(null);
      return;
    }
    const timer = setTimeout(() => {
      api
        .get('/assistant/search', { params: { q } })
        .then((res) => setSearchResults(res.data.results || null))
        .catch(() => {});
    }, 180);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const openGuideWidget = () => {
    window.dispatchEvent(new CustomEvent('dearly:open-guide'));
  };

  const visibleCategories =
    selectedCat === 'All'
      ? data.categories
      : data.categories.filter((c) => c.category === selectedCat);

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-10">
      {/* Header Banner */}
      <div className="rounded-3xl border border-roseSoft/50 bg-gradient-to-br from-blush/50 via-cream to-lavender/40 p-6 sm:p-8 shadow-soft">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-dusty">
              <HelpCircle className="w-3.5 h-3.5" /> Dearly Help Centre
            </span>
            <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-cocoa">
              Guides, Answers &amp; Little Tips ♡
            </h1>
            <p className="text-sm text-muted">
              Browse step-by-step tutorials, privacy answers, and troubleshooting steps — or open Dearly Guide anytime in the bottom-right corner.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={openGuideWidget}
              className="inline-flex items-center gap-2 rounded-full bg-btnBg text-btnText px-4 py-2 text-xs sm:text-sm font-medium hover:opacity-90 transition shadow-sm"
            >
              <Sparkles className="w-4 h-4" /> Chat with Dearly Guide
            </button>
            <Link
              to="/contact"
              className="inline-flex items-center gap-1.5 rounded-full border border-roseSoft/70 bg-cream px-4 py-2 text-xs sm:text-sm font-medium text-cocoa hover:bg-blush/45 transition"
            >
              <LifeBuoy className="w-4 h-4 text-dusty" /> Contact Support
            </Link>
          </div>
        </div>

        {/* Live Search */}
        <div className="mt-5 relative">
          <Search className="w-4 h-4 text-muted absolute left-4 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search help topics (e.g., Memory Jar, verification email, private account, yearbook...)"
            className="w-full rounded-2xl border border-roseSoft/60 bg-cream pl-11 pr-4 py-3 text-sm text-cocoa placeholder:text-muted focus:outline-none focus:border-dusty"
          />
        </div>
      </div>

      {/* Live Search Results */}
      {searchResults && (
        <div className="rounded-3xl border border-roseSoft/55 bg-cream p-5 space-y-4 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-xl font-semibold text-cocoa">
              Search Results for &ldquo;{searchQuery}&rdquo;
            </h2>
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="text-xs text-dusty hover:underline"
            >
              Clear search
            </button>
          </div>

          {searchResults.faqs.length === 0 &&
          searchResults.features.length === 0 &&
          searchResults.troubleshooting.length === 0 ? (
            <p className="text-sm text-muted">
              No exact matches found. Try asking Dearly Guide in your own words using the button above!
            </p>
          ) : (
            <div className="grid sm:grid-cols-2 gap-3">
              {searchResults.faqs.map((item, i) => (
                <div key={i} className="rounded-2xl border border-roseSoft/45 bg-ivory/75 p-4 space-y-1.5">
                  <span className="text-[10px] font-semibold uppercase tracking-wide text-dusty">
                    {item.category}
                  </span>
                  <h3 className="text-sm font-semibold text-cocoa">{item.q}</h3>
                  <p className="text-xs text-cocoa/85 leading-relaxed">{item.a}</p>
                  {Array.isArray(item.actions) && item.actions[0]?.type === 'navigate' && (
                    <button
                      type="button"
                      onClick={() => navigate(item.actions[0].target)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-dusty hover:underline pt-1"
                    >
                      {item.actions[0].label} <ArrowRight className="w-3 h-3" />
                    </button>
                  )}
                </div>
              ))}
              {searchResults.features.map((feat) => (
                <div
                  key={feat.id}
                  className="rounded-2xl border border-roseSoft/45 bg-ivory/75 p-4 space-y-1.5"
                >
                  <span className="text-[10px] font-semibold uppercase tracking-wide text-dusty">
                    Feature · {feat.category}
                  </span>
                  <h3 className="text-sm font-semibold text-cocoa">{feat.name}</h3>
                  <p className="text-xs text-cocoa/85">{feat.summary}</p>
                  <button
                    type="button"
                    onClick={() => navigate(feat.route)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-dusty hover:underline pt-1"
                  >
                    Open {feat.name} <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* FAQ Categories Filter Pills */}
      <div className="flex flex-wrap gap-2">
        {['All', ...data.categories.map((c) => c.category)].map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setSelectedCat(cat)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
              selectedCat === cat
                ? 'bg-btnBg text-btnText shadow-sm'
                : 'bg-cream border border-roseSoft/55 text-cocoa hover:bg-blush/50'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* FAQ Accordions */}
      {loading ? (
        <div className="rounded-3xl border border-roseSoft/40 bg-cream p-8 text-center text-sm text-muted">
          Loading help topics...
        </div>
      ) : (
        <div className="space-y-5">
          {visibleCategories.map((cat) => (
            <section
              key={cat.category}
              className="rounded-3xl border border-roseSoft/45 bg-cream p-5 sm:p-6 shadow-sm space-y-3"
            >
              <h2 className="font-serif text-xl font-semibold text-cocoa flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-dusty" />
                {cat.category}
              </h2>
              <div className="divide-y divide-roseSoft/30">
                {cat.items.map((item) => {
                  const key = `${cat.category}::${item.q}`;
                  const isOpen = openFaqKey === key;
                  return (
                    <div key={key} className="py-3 first:pt-1 last:pb-1">
                      <button
                        type="button"
                        onClick={() => setOpenFaqKey(isOpen ? '' : key)}
                        className="w-full flex items-center justify-between gap-3 text-left text-sm font-medium text-cocoa hover:text-dusty transition"
                      >
                        <span>{item.q}</span>
                        {isOpen ? (
                          <ChevronUp className="w-4 h-4 text-muted shrink-0" />
                        ) : (
                          <ChevronDown className="w-4 h-4 text-muted shrink-0" />
                        )}
                      </button>

                      {isOpen && (
                        <div className="mt-2.5 pl-1 space-y-2.5 text-xs text-cocoa/85 leading-relaxed">
                          <p>{item.a}</p>
                          {Array.isArray(item.steps) && item.steps.length > 0 && (
                            <ol className="list-decimal list-inside space-y-1 bg-ivory/80 rounded-2xl p-3 border border-roseSoft/35">
                              {item.steps.map((s, idx) => (
                                <li key={idx}>{s}</li>
                              ))}
                            </ol>
                          )}
                          <div className="flex flex-wrap gap-2">
                            {Array.isArray(item.actions) &&
                              item.actions.map((act, idx) =>
                                act.type === 'navigate' ? (
                                  <button
                                    key={idx}
                                    type="button"
                                    onClick={() => navigate(act.target)}
                                    className="inline-flex items-center gap-1 rounded-full bg-btnBg text-btnText px-3 py-1 text-[11px] font-medium hover:opacity-90"
                                  >
                                    {act.label} <ArrowRight className="w-3 h-3" />
                                  </button>
                                ) : null
                              )}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* Troubleshooting Flows */}
      {data.troubleshooting.length > 0 && (
        <section className="rounded-3xl border border-roseSoft/45 bg-cream p-5 sm:p-6 shadow-sm space-y-3">
          <h2 className="font-serif text-xl font-semibold text-cocoa flex items-center gap-2">
            <Wrench className="w-4 h-4 text-dusty" /> Quick Troubleshooting Checklists
          </h2>
          <div className="grid sm:grid-cols-2 gap-3">
            {data.troubleshooting.map((ts) => (
              <div key={ts.id} className="rounded-2xl border border-roseSoft/45 bg-ivory/75 p-4 space-y-2">
                <h3 className="text-sm font-semibold text-cocoa">{ts.title}</h3>
                <ol className="list-decimal list-inside space-y-1 text-xs text-cocoa/85">
                  {ts.steps.map((st, idx) => (
                    <li key={idx}>{st}</li>
                  ))}
                </ol>
                {Array.isArray(ts.actions) && ts.actions.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {ts.actions.map((act, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => navigate(act.target)}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-dusty hover:underline"
                      >
                        {act.label} <ArrowRight className="w-3 h-3" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
