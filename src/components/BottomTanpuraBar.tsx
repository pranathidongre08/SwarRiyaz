import React from 'react';
import { AudioLines, Pause, Play } from 'lucide-react';
import { useApp } from '../context/AppContext';

interface BottomTanpuraBarProps {
  variant?: 'controls' | 'status';
  containerClass?: string;
}

export const BottomTanpuraBar: React.FC<BottomTanpuraBarProps> = ({
  variant = 'controls',
  containerClass = 'max-w-4xl',
}) => {
  const { tanpura, toggleTanpura, navigate } = useApp();
  const statusText = `${tanpura.scale} • ${tanpura.style}-Sa-Sa-Sa • ${tanpura.playing ? 'Playing' : 'Paused'}`;

  return (
    <aside
      aria-label="Tanpura Background Drone"
      className="fixed bottom-0 inset-x-0 z-30 bg-light-surface-container-lowest/95 backdrop-blur-md border-t border-light-outline-variant px-gutter-md py-gutter-sm"
    >
      <div className={`${containerClass} mx-auto flex items-center justify-between gap-gutter-sm`}>
        <div className="flex items-center gap-gutter-sm min-w-0">
          <button
            type="button"
            onClick={toggleTanpura}
            aria-label={tanpura.playing ? 'Pause Tanpura drone' : 'Play Tanpura drone'}
            className="w-11 h-11 rounded-full bg-light-primary text-light-on-primary flex items-center justify-center shrink-0 hover:bg-light-primary-container transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary cursor-pointer"
          >
            {tanpura.playing ? (
              <Pause className="w-5 h-5" aria-hidden="true" />
            ) : (
              <Play className="w-5 h-5 ml-0.5" aria-hidden="true" />
            )}
          </button>

          <div className="flex flex-col min-w-0">
            <span className="text-[14px] font-semibold text-light-on-surface leading-tight truncate">
              {variant === 'controls' ? 'Tanpura • तानपूरा' : `Tanpura: ${tanpura.playing ? 'Playing' : 'Paused'} (${tanpura.scale})`}
            </span>
            <span className="font-mono text-[12px] text-light-on-surface-variant tabular-nums truncate">
              {variant === 'controls' ? statusText : `${tanpura.style}-Sa-Sa-Sa • Plays across tabs`}
            </span>
          </div>
        </div>

        {variant === 'controls' ? (
          <button
            type="button"
            onClick={() => navigate('tools')}
            className="min-h-[40px] px-gutter-md rounded-full bg-light-surface-container-high text-light-on-surface inline-flex items-center justify-center text-[13px] font-semibold hover:bg-light-surface-container-highest transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Controls
          </button>
        ) : (
          <div className="hidden sm:flex items-center gap-1.5 text-[12px] text-light-on-surface-variant whitespace-nowrap shrink-0">
            <AudioLines className="w-4 h-4 text-light-primary" aria-hidden="true" />
            <span>Continuous drone</span>
          </div>
        )}
      </div>
    </aside>
  );
};
