import { useState } from 'react';
import { Menu, Plus, X } from 'lucide-react';
import type { AppView } from '../types/expense';

interface HeaderProps {
  currentView: AppView;
  onNavigate: (view: AppView) => void;
  onCreateNew: () => void;
}

const NAV_ITEMS: Array<{ view: AppView; label: string }> = [
  { view: 'dashboard', label: 'Overview' },
  { view: 'workspace', label: 'Workspace' },
  { view: 'scenarios', label: 'Test Scenarios' },
  { view: 'guide', label: 'Safety & Guide' },
];

export function Header({ currentView, onNavigate, onCreateNew }: HeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleNav = (view: AppView) => {
    setMobileMenuOpen(false);
    onNavigate(view);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[#1E3557] bg-[#071120]/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => handleNav('dashboard')}
          className="cursor-pointer font-display text-base font-bold tracking-tight text-[#F8FAFC] transition-colors hover:text-[#FACC15] whitespace-nowrap shrink-0 sm:text-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#FACC15]"
        >
          Shared Expense Assistant
        </button>

        {/* Zone 2: Clean single-line navigation links */}
        <nav
          aria-label="Primary navigation"
          className="hidden items-center gap-7 md:flex"
        >
          {NAV_ITEMS.map((item) => {
            const isActive =
              currentView === item.view ||
              (item.view === 'workspace' && currentView === 'results');
            return (
              <button
                key={item.view}
                type="button"
                onClick={() => handleNav(item.view)}
                className={`cursor-pointer border-b-2 py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#FACC15] ${
                  isActive
                    ? 'border-[#FACC15] text-[#F8FAFC]'
                    : 'border-transparent text-[#9EB4D1] hover:border-[#33588C] hover:text-[#F8FAFC]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single Primary Action */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              onCreateNew();
            }}
            className="hidden cursor-pointer items-center gap-1.5 rounded-lg bg-[#FACC15] px-4 py-2 text-sm font-semibold text-[#071120] transition-colors hover:bg-[#FDE047] whitespace-nowrap shrink-0 sm:inline-flex focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FACC15]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            New Expense
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg border border-[#23426E] bg-[#102038] text-[#F8FAFC] transition-colors hover:border-[#33588C] md:hidden"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <div className="border-t border-[#1E3557] bg-[#0B182C] px-4 py-4 md:hidden">
          <nav className="flex flex-col gap-1" aria-label="Mobile navigation">
            {NAV_ITEMS.map((item) => {
              const isActive =
                currentView === item.view ||
                (item.view === 'workspace' && currentView === 'results');
              return (
                <button
                  key={item.view}
                  type="button"
                  onClick={() => handleNav(item.view)}
                  className={`cursor-pointer rounded-lg px-3 py-2.5 text-left text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-[#132642] text-[#FACC15]'
                      : 'text-[#C6D5EA] hover:bg-[#132642] hover:text-[#F8FAFC]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onCreateNew();
              }}
              className="mt-2 inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-[#FACC15] px-4 py-2.5 text-sm font-semibold text-[#071120] transition-colors hover:bg-[#FDE047]"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              New Expense
            </button>
          </nav>
        </div>
      )}
    </header>
  );
}
