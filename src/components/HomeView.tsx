import React, { useState } from 'react';
import {
  AudioLines,
  Clock,
  Gamepad2,
  Library,
  Mic,
  X,
} from 'lucide-react';
import { formatPracticeDuration, useApp } from '../context/AppContext';
import { SCALE_FREQS, SCALE_KEYS, ScaleKey } from '../data/musicData';
import { TopBar } from './TopBar';
import { BottomTanpuraBar } from './BottomTanpuraBar';

function getGreetingPeriod(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Morning Riyaz';
  if (hour < 17) return 'Afternoon Riyaz';
  if (hour < 21) return 'Evening Riyaz';
  return 'Night Riyaz';
}

export const HomeView: React.FC = () => {
  const {
    navigate,
    userName,
    practiceSeconds,
    practiceHistory,
    clearPracticeHistory,
    defaultScale,
    setDefaultScale,
    defaultBpm,
    setDefaultBpm,
  } = useApp();
  const [infoPanel, setInfoPanel] = useState<'history' | 'settings' | null>(null);

  const cards = [
    {
      id: 'tools' as const,
      kicker: '01 • तानपूरा, तबला व पियानो',
      title: 'Tanpura, Tabla & Piano',
      description: 'Riyaz Tools • 20-scale drone, 7 classical Taals with bols, and 3-octave sustained reference piano.',
      icon: AudioLines,
      featured: true,
    },
    {
      id: 'trainer' as const,
      kicker: '02 • स्वर अभ्यास',
      title: 'Swara Trainer',
      description: 'Practice all 12 Swaras (सा to नि) with live mic pitch detection and exact cents accuracy.',
      icon: Mic,
      featured: false,
    },
    {
      id: 'raags' as const,
      kicker: '03 • राग संग्रह',
      title: 'Raag Library',
      description: '100+ Raags with Arohan, Avrohan, Chalan, Vaadi-Samvaadi, and guided Tanpura playback.',
      icon: Library,
      featured: false,
    },
    {
      id: 'sensor' as const,
      kicker: '04 • सुर संवेदक व खेल',
      title: 'Sur Sensor & Game',
      description: 'Always-on live Swara detector and pitch-matching game with streak and accuracy tracking.',
      icon: Gamepad2,
      featured: false,
    },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface pb-24">
      <TopBar
        mode="brand"
        showOverflowMenu
        onOpenHistory={() => setInfoPanel('history')}
        onOpenSettings={() => setInfoPanel('settings')}
        containerClass="max-w-4xl"
      />

      <main className="flex-1 w-full max-w-4xl mx-auto px-gutter-md py-gutter-lg md:py-10 flex flex-col gap-gutter-lg">
        {/* Greeting & Practice Summary */}
        <section className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-gutter-sm">
          <div className="flex flex-col gap-1">
            <span className="text-[13px] font-medium text-light-on-surface-variant">
              नमस्ते • {getGreetingPeriod()}
            </span>
            <h1 className="font-headline text-[28px] md:text-[36px] leading-tight font-bold text-light-on-surface">
              {userName}
            </h1>
          </div>

          <div className="self-start sm:self-auto px-gutter-md py-2 rounded-full bg-light-surface-container-low border border-light-outline-variant flex items-center gap-gutter-xs">
            <Clock className="w-4 h-4 text-light-primary shrink-0" aria-hidden="true" />
            <span className="font-mono text-[13px] font-medium text-light-on-surface tabular-nums whitespace-nowrap">
              {formatPracticeDuration(practiceSeconds)}
            </span>
          </div>
        </section>

        {/* 4 Main Section Cards */}
        <section aria-label="Practice Sections" className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
          {cards.map((card) => {
            const Icon = card.icon;
            return (
              <button
                key={card.id}
                type="button"
                onClick={() => navigate(card.id)}
                className={`text-left rounded-[24px] border border-light-outline-variant p-gutter-lg flex flex-col gap-gutter-sm transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary cursor-pointer ${
                  card.featured
                    ? 'bg-light-surface-container-lowest hover:bg-light-surface-container-low'
                    : 'bg-light-surface-container-low hover:bg-light-surface-container'
                }`}
              >
                <div className="flex items-start justify-between gap-gutter-sm w-full">
                  <div className="flex flex-col gap-1 min-w-0">
                    <span
                      className={`text-[12px] font-medium ${
                        card.featured ? 'text-light-primary' : 'text-light-secondary'
                      }`}
                    >
                      {card.kicker}
                    </span>
                    <h2 className="text-[19px] font-semibold text-light-on-surface leading-snug">
                      {card.title}
                    </h2>
                  </div>
                  <div
                    className={`w-12 h-12 rounded-full flex items-center justify-center shrink-0 ${
                      card.featured
                        ? 'bg-light-primary text-light-on-primary'
                        : 'bg-light-surface-container-highest text-light-primary'
                    }`}
                  >
                    <Icon className="w-6 h-6" aria-hidden="true" />
                  </div>
                </div>
                <p className="text-[14px] leading-relaxed text-light-on-surface-variant">
                  {card.description}
                </p>
              </button>
            );
          })}
        </section>

        {/* Quick Panel for History or Settings from 3-dot menu */}
        {infoPanel && (
          <section className="rounded-[24px] bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
            <div className="flex items-center justify-between gap-gutter-sm">
              <h3 className="font-headline text-[22px] font-semibold text-light-on-surface">
                {infoPanel === 'history' ? 'Practice History' : 'User Settings'}
              </h3>
              <div className="flex items-center gap-2">
                {infoPanel === 'history' && practiceHistory.length > 0 && (
                  <button
                    type="button"
                    onClick={clearPracticeHistory}
                    className="min-h-[36px] px-3 rounded-full text-[12px] font-medium text-light-error hover:bg-light-error-container transition-colors cursor-pointer"
                  >
                    Clear
                  </button>
                )}
                <button
                  type="button"
                  aria-label="Close panel"
                  onClick={() => setInfoPanel(null)}
                  className="w-10 h-10 rounded-full bg-light-surface-container-low flex items-center justify-center text-light-on-surface hover:bg-light-surface-container transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" aria-hidden="true" />
                </button>
              </div>
            </div>

            {infoPanel === 'history' ? (
              <div className="flex flex-col divide-y divide-light-outline-variant">
                {practiceHistory.length === 0 ? (
                  <p className="text-[14px] text-light-on-surface-variant py-gutter-sm">
                    No practice sessions logged yet.
                  </p>
                ) : (
                  practiceHistory.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-gutter-sm py-3"
                    >
                      <span className="text-[14px] text-light-on-surface truncate">
                        {item.title}
                      </span>
                      <span
                        className={`font-mono text-[12px] font-medium tabular-nums whitespace-nowrap shrink-0 ${
                          item.positive ? 'text-success' : 'text-light-error'
                        }`}
                      >
                        {item.result} • {item.when}
                      </span>
                    </div>
                  ))
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
                <label className="flex flex-col gap-gutter-xs">
                  <span className="text-[13px] font-medium text-light-on-surface">
                    Default Scale (Shruti)
                  </span>
                  <select
                    value={defaultScale}
                    onChange={(e) => setDefaultScale(e.target.value as ScaleKey)}
                    className="min-h-[44px] rounded-[12px] bg-light-surface-container-low border border-light-outline text-light-on-surface font-mono text-[14px] px-3 focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 outline-none"
                  >
                    {SCALE_KEYS.map((key) => (
                      <option key={key} value={key}>
                        {key} ({SCALE_FREQS[key].toFixed(1)} Hz)
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex flex-col gap-gutter-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-[13px] font-medium text-light-on-surface">
                      Default Tabla BPM
                    </span>
                    <span className="font-mono text-[12px] text-light-primary tabular-nums">
                      {defaultBpm} BPM
                    </span>
                  </div>
                  <input
                    type="range"
                    min={40}
                    max={200}
                    value={defaultBpm}
                    onChange={(e) => setDefaultBpm(Number(e.target.value))}
                    className="riyaz-slider w-full mt-2"
                  />
                </label>
              </div>
            )}
          </section>
        )}
      </main>

      <BottomTanpuraBar variant="controls" containerClass="max-w-4xl" />
    </div>
  );
};
