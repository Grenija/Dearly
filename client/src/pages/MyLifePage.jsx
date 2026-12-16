import { useSearchParams } from 'react-router-dom';
import { BookOpen, Film, Layers, LayoutGrid, Music, Trophy } from 'lucide-react';
import BooksPage from './BooksPage';
import MediaPage from './MediaPage';
import LifeChaptersPage from './LifeChaptersPage';
import MilestonesPage from './MilestonesPage';
import SoundtrackPage from './SoundtrackPage';
import VisionBoardPage from './VisionBoardPage';

const TABS = [
  { id: 'reading', label: 'Reading Tracker', icon: BookOpen },
  { id: 'media', label: 'Movies and Series Tracker', icon: Film },
  { id: 'chapters', label: 'Life Chapters', icon: Layers },
  { id: 'milestones', label: 'Milestones', icon: Trophy },
  { id: 'soundtrack', label: 'Soundtrack of My Life', icon: Music },
  { id: 'vision-board', label: 'Vision Board', icon: LayoutGrid },
];

export default function MyLifePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const requested = searchParams.get('tab') || 'reading';
  const activeTab = TABS.some((t) => t.id === requested) ? requested : 'reading';

  const handleSelectTab = (tabId) => {
    const next = new URLSearchParams(searchParams);
    next.set('tab', tabId);
    setSearchParams(next, { replace: true });
  };

  return (
    <div className="space-y-6">
      <div className="dearly-card p-3 sm:p-4 flex items-center gap-1.5 overflow-x-auto print:hidden">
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

      <div>
        {activeTab === 'reading' && <BooksPage />}
        {activeTab === 'media' && <MediaPage />}
        {activeTab === 'chapters' && <LifeChaptersPage />}
        {activeTab === 'milestones' && <MilestonesPage />}
        {activeTab === 'soundtrack' && <SoundtrackPage />}
        {activeTab === 'vision-board' && <VisionBoardPage />}
      </div>
    </div>
  );
}
