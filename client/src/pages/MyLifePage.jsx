import { Link, useSearchParams } from 'react-router-dom';
import { BookOpen, CalendarHeart, CheckSquare, Film, Layers, LayoutGrid, Sparkles, Trophy } from 'lucide-react';
import BooksPage from './BooksPage';
import MediaPage from './MediaPage';
import LifeChaptersPage from './LifeChaptersPage';
import MilestonesPage from './MilestonesPage';
import BucketListPage from './BucketListPage';
import VisionBoardPage from './VisionBoardPage';

const TABS = [
  { id: 'reading', label: 'Reading Tracker', icon: BookOpen },
  { id: 'media', label: 'Movies and Series Tracker', icon: Film },
  { id: 'chapters', label: 'Life Chapters', icon: Layers },
  { id: 'milestones', label: 'Milestones', icon: Trophy },
  { id: 'bucket', label: 'Bucket List', icon: CheckSquare },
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
        <div className="flex items-center gap-2 shrink-0">
          <Link to="/app/yearbooks" className="dearly-btn-soft py-1.5 px-3 text-xs inline-flex items-center gap-1.5">
            <CalendarHeart className="w-3.5 h-3.5 text-dusty" /> Yearbook
          </Link>
          <Link to="/app/wrapped" className="dearly-btn-soft py-1.5 px-3 text-xs inline-flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-dusty" /> Wrapped
          </Link>
        </div>
      </div>

      <div>
        {activeTab === 'reading' && <BooksPage />}
        {activeTab === 'media' && <MediaPage />}
        {activeTab === 'chapters' && <LifeChaptersPage />}
        {activeTab === 'milestones' && <MilestonesPage />}
        {activeTab === 'bucket' && <BucketListPage />}
        {activeTab === 'vision-board' && <VisionBoardPage />}
      </div>
    </div>
  );
}
