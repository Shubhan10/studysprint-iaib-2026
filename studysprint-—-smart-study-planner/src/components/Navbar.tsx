import { History, LayoutDashboard, Plus, Timer } from 'lucide-react';
import { ActiveTab } from '../types';

interface NavbarProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  onOpenLogModal: () => void;
  runningTimerLabel: string | null;
}

const NAV_ITEMS: Array<{ id: ActiveTab; label: string; mobileLabel: string; icon: typeof LayoutDashboard }> = [
  { id: 'dashboard', label: 'Dashboard', mobileLabel: 'Dashboard', icon: LayoutDashboard },
  { id: 'history', label: 'History', mobileLabel: 'History', icon: History },
  { id: 'focus', label: 'Focus & Exams', mobileLabel: 'Focus', icon: Timer },
];

export function Navbar({
  activeTab,
  onSelectTab,
  onOpenLogModal,
  runningTimerLabel,
}: NavbarProps) {
  return (
    <>
      {/* Top Navigation Bar: strict 3-zone contract on desktop, compact non-sticky header on mobile */}
      <header className="relative md:sticky md:top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 md:h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => onSelectTab('dashboard')}
            className="text-lg font-extrabold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 rounded-md"
          >
            Study<span className="text-indigo-600">Sprint</span>
          </button>

          {/* Zone 2: Clean single-line text navigation links (Desktop) */}
          <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-7">
            {NAV_ITEMS.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`relative py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 cursor-pointer ${
                    isActive
                      ? 'text-indigo-600'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <span>{item.label}</span>
                  {item.id === 'focus' && runningTimerLabel && (
                    <span className="font-mono tabular-nums text-xs text-indigo-600">
                      ({runningTimerLabel})
                    </span>
                  )}
                  {isActive && (
                    <span
                      className="absolute left-0 right-0 -bottom-[17px] h-0.5 bg-indigo-600 rounded-full"
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single Primary Action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={onOpenLogModal}
              className="min-h-[40px] px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="h-4 w-4 shrink-0" />
              <span>Log Session</span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Fixed Thumb-Zone Bottom Tab Bar (< 768px) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 pb-safe"
      >
        <div className="grid grid-cols-4 items-center h-14 px-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 rounded-xl transition-colors cursor-pointer ${
                  isActive ? 'text-indigo-600' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <Icon className="h-5 w-5" />
                <span className="text-[10px] font-medium tracking-tight leading-none whitespace-nowrap">
                  {item.id === 'focus' && runningTimerLabel ? runningTimerLabel : item.mobileLabel}
                </span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={onOpenLogModal}
            className="min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-indigo-600 hover:text-indigo-700 rounded-xl transition-colors cursor-pointer"
          >
            <Plus className="h-5 w-5" />
            <span className="text-[10px] font-semibold tracking-tight leading-none whitespace-nowrap">
              Log
            </span>
          </button>
        </div>
      </nav>
    </>
  );
}
