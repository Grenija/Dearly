import { Link, useSearchParams } from 'react-router-dom';
import { BookHeart, CalendarDays, Camera, Clock, History, Mic, Sparkles } from 'lucide-react';
import DiaryPage from './DiaryPage';
import GalleryPage from './GalleryPage';
import VoiceNotesPage from './VoiceNotesPage';
import MemoryJarPage from './MemoryJarPage';
import OnThisDayPage from './OnThisDayPage';
import TimelinesPage from './TimelinesPage';

const TABS = [
  { id: 'journal', label: 'Journal Entries', icon: BookHeart },
  { id: 'gallery', label: 'Photo and Video Memories', icon: Camera },
  { id: 'voice', label: 'Voice Memories', icon: Mic },
  { id: 'jar', label: 'Memory Jar', icon: Sparkles },
  { id: 'on-this-day', label: 'On This Day', icon: History },
  { id: 'timeline', label: 'Memory Timeline', icon: Clock },
];

export default function MyMemoriesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const requested = searchParams.get('tab') || 'journal';
  const activeTab = TABS.some((t) => t.id === requested) ? requested : 'journal';

  const handleSelectTab = (tabId) => {
    const next = new URLSearchParams(searchParams);
    next.set('tab', tabId);
    setSearchParams(next, { replace: true });
  };

  return (
    <div className="space-y-6">
      <div className="dearly-card p-3 sm:p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 print:hidden">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleSelectTab(tab.id)}
                className={`px-3.5 py-2 rounded-full text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 whitespace-nowrap transition min-h-[38px] ${
                  active
                    ? 'bg-gradient-to-r from-dusty to-roseSoft text-white shadow-soft'
                    : 'bg-white/75 text-cocoa hover:bg-blush/50'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>
        <div className="flex items-center gap-2 shrink-0 text-xs">
          <Link to="/app/calendar" className="dearly-btn-soft py-1.5 px-3 text-xs inline-flex items-center gap-1.5">
            <CalendarDays className="w-3.5 h-3.5 text-dusty" /> Calendar
          </Link>
        </div>
      </div>

      <div>
        {activeTab === 'journal' && <DiaryPage />}
        {activeTab === 'gallery' && <GalleryPage />}
        {activeTab === 'voice' && <VoiceNotesPage />}
        {activeTab === 'jar' && <MemoryJarPage />}
        {activeTab === 'on-this-day' && <OnThisDayPage />}
        {activeTab === 'timeline' && <TimelinesPage />}
      </div>
    </div>
  );
}
