import { useSearchParams } from 'react-router-dom';
import { Cake, Clock, Gift, Heart, Inbox, Mail } from 'lucide-react';
import LettersToPeoplePage from './LettersToPeoplePage';
import InboxPage from './InboxPage';
import TimeCapsulePage from './TimeCapsulePage';
import BirthdayPage from './BirthdayPage';
import MemoryCapsulesPage from './MemoryCapsulesPage';

const TABS = [
  { id: 'to-people', label: 'Letters to Other People', icon: Mail },
  { id: 'received', label: 'Received Letters', icon: Inbox },
  { id: 'future-me', label: 'Letters to Future Me', icon: Clock },
  { id: 'birthday', label: 'Birthday Letters', icon: Cake },
  { id: 'open-when', label: 'Open When Letters', icon: Heart },
  { id: 'capsules', label: 'Memory Capsules', icon: Gift },
];

export default function LettersHubPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const requested = searchParams.get('tab') || 'to-people';
  const activeTab = TABS.some((t) => t.id === requested) ? requested : 'to-people';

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
        {activeTab === 'to-people' && <LettersToPeoplePage />}
        {activeTab === 'received' && <InboxPage />}
        {activeTab === 'future-me' && <TimeCapsulePage initialMode="date" />}
        {activeTab === 'birthday' && <BirthdayPage />}
        {activeTab === 'open-when' && <TimeCapsulePage initialMode="manual" />}
        {activeTab === 'capsules' && <MemoryCapsulesPage />}
      </div>
    </div>
  );
}
