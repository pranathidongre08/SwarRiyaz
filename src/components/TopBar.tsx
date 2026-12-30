import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Clock,
  History,
  Home,
  LogOut,
  MoreVertical,
  Music,
  SlidersHorizontal,
  User,
} from 'lucide-react';
import { formatPracticeDuration, useApp } from '../context/AppContext';

interface TopBarProps {
  mode: 'brand' | 'contextual';
  title?: string;
  subtitle?: string;
  onBack?: () => void;
  backLabel?: string;
  showOverflowMenu?: boolean;
  onOpenHistory?: () => void;
  onOpenSettings?: () => void;
  containerClass?: string;
}

export const TopBar: React.FC<TopBarProps> = ({
  mode,
  title = 'SwarRiyaz',
  subtitle = 'स्वररियाज़ • Riyaz Studio',
  onBack,
  backLabel = 'Back to Home',
  showOverflowMenu = false,
  onOpenHistory,
  onOpenSettings,
  containerClass = 'max-w-4xl',
}) => {
  const { navigate, logout, userName, practiceSeconds, isAuthenticated } = useApp();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false);
    };
    if (menuOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('keydown', handleEsc);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [menuOpen]);

  return (
    <header className="sticky top-0 z-30 bg-light-surface/95 backdrop-blur-md border-b border-light-outline-variant px-gutter-md py-gutter-sm">
      <div className={`${containerClass} mx-auto flex items-center justify-between gap-gutter-sm`}>
        <div className="flex items-center gap-gutter-sm min-w-0">
          {mode === 'brand' ? (
            <button
              type="button"
              onClick={() => navigate('home')}
              className="flex items-center gap-gutter-sm text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary rounded-full pr-2 cursor-pointer"
            >
              <div className="w-10 h-10 rounded-full bg-light-primary text-light-on-primary flex items-center justify-center shrink-0">
                <Music className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="flex flex-col min-w-0">
                <span className="font-headline text-[18px] leading-tight font-semibold text-light-on-surface truncate">
                  {title}
                </span>
                <span className="font-body text-[12px] leading-tight text-light-on-surface-variant truncate">
                  {subtitle}
                </span>
              </div>
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={onBack ?? (() => navigate('home'))}
                aria-label={backLabel}
                className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-light-surface-container-low text-light-on-surface hover:bg-light-surface-container transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary shrink-0 cursor-pointer"
              >
                <ArrowLeft className="w-5 h-5" aria-hidden="true" />
              </button>
              <div className="flex flex-col min-w-0">
                <h1 className="font-headline text-[18px] leading-tight font-semibold text-light-on-surface truncate">
                  {title}
                </h1>
                <span className="font-body text-[12px] leading-tight text-light-on-surface-variant truncate">
                  {subtitle}
                </span>
              </div>
            </>
          )}
        </div>

        {showOverflowMenu ? (
          <div ref={menuRef} className="relative shrink-0">
            <button
              type="button"
              aria-label="Open menu"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((prev) => !prev)}
              className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-light-surface-container-low text-light-on-surface hover:bg-light-surface-container transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary cursor-pointer"
            >
              <MoreVertical className="w-5 h-5" aria-hidden="true" />
            </button>

            {menuOpen && (
              <div
                role="menu"
                className="absolute right-0 mt-gutter-xs w-64 rounded-[20px] bg-light-surface-container-lowest border border-light-outline-variant p-gutter-sm z-40 shadow-lg shadow-light-on-surface/10"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    navigate('login');
                  }}
                  className="w-full flex items-center gap-gutter-sm px-gutter-md py-gutter-sm rounded-[12px] hover:bg-light-surface-container-low text-light-on-surface text-left transition-colors cursor-pointer"
                >
                  <User className="w-5 h-5 text-light-primary shrink-0" aria-hidden="true" />
                  <div className="flex flex-col min-w-0">
                    <span className="text-[14px] font-medium">Profile</span>
                    <span className="text-[12px] text-light-on-surface-variant truncate">
                      {userName || 'Musician'}
                    </span>
                  </div>
                </button>

                <div
                  role="menuitem"
                  className="flex items-center justify-between px-gutter-md py-gutter-sm rounded-[12px] text-light-on-surface"
                >
                  <div className="flex items-center gap-gutter-sm">
                    <Clock className="w-5 h-5 text-light-primary shrink-0" aria-hidden="true" />
                    <span className="text-[14px]">Total Practice</span>
                  </div>
                  <span className="font-mono text-[12px] font-medium text-light-primary tabular-nums">
                    {formatPracticeDuration(practiceSeconds)}
                  </span>
                </div>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    if (onOpenHistory) onOpenHistory();
                    else navigate('home');
                  }}
                  className="w-full flex items-center gap-gutter-sm px-gutter-md py-gutter-sm rounded-[12px] hover:bg-light-surface-container-low text-light-on-surface text-left transition-colors cursor-pointer"
                >
                  <History className="w-5 h-5 text-light-primary shrink-0" aria-hidden="true" />
                  <span className="text-[14px]">History</span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    if (onOpenSettings) onOpenSettings();
                    else navigate('home');
                  }}
                  className="w-full flex items-center gap-gutter-sm px-gutter-md py-gutter-sm rounded-[12px] hover:bg-light-surface-container-low text-light-on-surface text-left transition-colors cursor-pointer"
                >
                  <SlidersHorizontal className="w-5 h-5 text-light-primary shrink-0" aria-hidden="true" />
                  <span className="text-[14px]">Settings</span>
                </button>

                <div className="my-gutter-xs border-t border-light-outline-variant" />

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    logout();
                  }}
                  className="w-full flex items-center gap-gutter-sm px-gutter-md py-gutter-sm rounded-[12px] hover:bg-light-error-container text-light-error text-left transition-colors cursor-pointer"
                >
                  <LogOut className="w-5 h-5 shrink-0" aria-hidden="true" />
                  <span className="text-[14px] font-medium">Logout</span>
                </button>
              </div>
            )}
          </div>
        ) : isAuthenticated ? (
          <button
            type="button"
            onClick={() => navigate('home')}
            aria-label="Home"
            className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-light-surface-container-low text-light-on-surface hover:bg-light-surface-container transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary shrink-0 cursor-pointer"
          >
            <Home className="w-5 h-5" aria-hidden="true" />
          </button>
        ) : (
          <div className="w-11 h-11 shrink-0" />
        )}
      </div>
    </header>
  );
};
