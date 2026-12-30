import React, { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Trash2, Volume2 } from 'lucide-react';
import { audioEngine } from '../audio/audioEngine';
import { useApp } from '../context/AppContext';
import { SWARAS } from '../data/musicData';
import { TopBar } from './TopBar';
import { BottomTanpuraBar } from './BottomTanpuraBar';

type SensorMode = 'detector' | 'game';

export const SurSensorView: React.FC = () => {
  const {
    tanpura,
    gameStats,
    gameAttempts,
    addGameAttempt,
    deleteGameAttempt,
    recordGameResult,
    addPracticeHistory,
  } = useApp();

  const [mode, setMode] = useState<SensorMode>('detector');

  // Live Sur Detector state
  const [liveListening, setLiveListening] = useState(false);
  const [liveSwara, setLiveSwara] = useState('ग • Ga');
  const [liveFreqText, setLiveFreqText] = useState(`Scale: ${tanpura.scale} • 174.6 Hz`);
  const [liveCents, setLiveCents] = useState(0);
  const [liveError, setLiveError] = useState<string | null>(null);

  // Sur Game state
  const [targetIdx, setTargetIdx] = useState(4); // Ga
  const [gameListening, setGameListening] = useState(false);
  const [feedback, setFeedback] = useState<{
    text: string;
    tone: 'neutral' | 'success' | 'error';
  }>({ text: 'Tap Sing to match the Swara', tone: 'neutral' });

  const streamRef = useRef<MediaStream | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const rafRef = useRef<number | null>(null);
  const runningRef = useRef(false);
  const gameTimeoutRef = useRef<number | null>(null);
  const bestDetectedSemiRef = useRef<number | null>(null);

  const accuracyPct =
    gameStats.attempts > 0 ? Math.round((gameStats.hits / gameStats.attempts) * 100) : 0;

  const stopMic = () => {
    runningRef.current = false;
    setLiveListening(false);
    setGameListening(false);
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (gameTimeoutRef.current !== null) {
      window.clearTimeout(gameTimeoutRef.current);
      gameTimeoutRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    analyserRef.current = null;
  };

  useEffect(() => {
    return () => stopMic();
  }, []);

  const switchMode = (next: SensorMode) => {
    stopMic();
    setLiveError(null);
    setMode(next);
  };

  const liveLoop = () => {
    if (!runningRef.current || !analyserRef.current) return;
    const buf = new Float32Array(analyserRef.current.fftSize);
    analyserRef.current.getFloatTimeDomainData(buf);
    const freq = audioEngine.autoCorrelate(buf, audioEngine.getSampleRate());
    if (freq > 60 && freq < 1100) {
      const result = audioEngine.detectSwaraFromFreq(freq, tanpura.scale);
      setLiveSwara(`${result.swara.dev} • ${result.swara.eng}`);
      setLiveFreqText(
        `Scale: ${tanpura.scale} • ${result.freq.toFixed(1)} Hz (${result.cents >= 0 ? '+' : ''}${result.cents} ¢)`
      );
      setLiveCents(Math.max(-50, Math.min(50, result.cents)));
    }
    rafRef.current = requestAnimationFrame(liveLoop);
  };

  const handleToggleLiveMic = async () => {
    if (liveListening) {
      stopMic();
      return;
    }
    try {
      setLiveError(null);
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      analyserRef.current = audioEngine.createMicAnalyser(stream);
      runningRef.current = true;
      setLiveListening(true);
      liveLoop();
    } catch {
      setLiveError('Microphone permission is required for live Swara detection.');
    }
  };

  const finalizeGameAttempt = (targetSemi: number, detectedSemi: number | null) => {
    stopMic();
    const targetSwara = SWARAS[targetSemi];
    const nowLabel = `Today, ${new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`;

    if (detectedSemi === null) {
      setFeedback({
        text: 'No clear pitch detected — try singing closer to the mic.',
        tone: 'neutral',
      });
      return;
    }

    const isPerfect = detectedSemi === targetSemi;
    recordGameResult(isPerfect);

    if (isPerfect) {
      setFeedback({ text: 'Perfect!', tone: 'success' });
      addGameAttempt({
        date: nowLabel,
        swara: `${targetSwara.dev} • ${targetSwara.eng}`,
        result: 'Perfect!',
        score: '+20',
        perfect: true,
      });
      addPracticeHistory(`${targetSwara.dev} • ${targetSwara.eng} (Sur Game)`, 'Perfect', true);
    } else {
      const wrong = SWARAS[detectedSemi];
      setFeedback({
        text: `Not Perfect — You sang ${wrong.dev} • ${wrong.eng}`,
        tone: 'error',
      });
      addGameAttempt({
        date: nowLabel,
        swara: `${targetSwara.dev} • ${targetSwara.eng}`,
        result: `Sang ${wrong.eng}`,
        score: '0',
        perfect: false,
      });
    }
  };

  const handleSingAndCheck = async () => {
    if (gameListening) {
      finalizeGameAttempt(targetIdx, bestDetectedSemiRef.current);
      return;
    }

    const currentTarget = targetIdx;
    bestDetectedSemiRef.current = null;

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      analyserRef.current = audioEngine.createMicAnalyser(stream);
      runningRef.current = true;
      setGameListening(true);
      setFeedback({ text: `Listening... Sing ${SWARAS[currentTarget].dev} • ${SWARAS[currentTarget].eng}`, tone: 'neutral' });

      const gameLoop = () => {
        if (!runningRef.current || !analyserRef.current) return;
        const buf = new Float32Array(analyserRef.current.fftSize);
        analyserRef.current.getFloatTimeDomainData(buf);
        const freq = audioEngine.autoCorrelate(buf, audioEngine.getSampleRate());
        if (freq > 60 && freq < 1100) {
          const result = audioEngine.detectSwaraFromFreq(freq, tanpura.scale);
          bestDetectedSemiRef.current = result.semi;
          if (result.semi === currentTarget && Math.abs(result.cents) <= 22) {
            finalizeGameAttempt(currentTarget, result.semi);
            return;
          }
        }
        rafRef.current = requestAnimationFrame(gameLoop);
      };

      gameLoop();
      gameTimeoutRef.current = window.setTimeout(() => {
        finalizeGameAttempt(currentTarget, bestDetectedSemiRef.current);
      }, 2800);
    } catch {
      setFeedback({
        text: 'Microphone permission needed. Allow mic access to play Sur Game.',
        tone: 'error',
      });
    }
  };

  const handleNextSwara = () => {
    stopMic();
    setTargetIdx((prev) => (prev + 3) % SWARAS.length);
    setFeedback({ text: 'Tap Sing to match the Swara', tone: 'neutral' });
  };

  const targetSwara = SWARAS[targetIdx];
  const feedbackClasses =
    feedback.tone === 'success'
      ? 'bg-success-container border-success text-on-success-container'
      : feedback.tone === 'error'
      ? 'bg-light-error-container border-light-error text-light-on-error-container'
      : 'bg-light-surface-container-low border-light-outline-variant text-light-on-surface-variant';

  const needlePercent = 50 + (liveCents / 50) * 48;

  return (
    <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface pb-24">
      <TopBar
        mode="contextual"
        title="Sur Sensor & Game"
        subtitle="सुर संवेदक व खेल"
        containerClass="max-w-4xl"
      />

      <main className="flex-1 w-full max-w-4xl mx-auto px-gutter-md py-gutter-md md:py-gutter-lg flex flex-col gap-gutter-md">
        {/* Mode Tabs */}
        <div
          role="tablist"
          aria-label="Sur Sensor Modes"
          className="grid grid-cols-2 p-1 rounded-full bg-light-surface-container-high border border-light-outline-variant"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'detector'}
            onClick={() => switchMode('detector')}
            className={`min-h-[44px] rounded-full text-[14px] font-semibold transition-colors duration-150 whitespace-nowrap cursor-pointer ${
              mode === 'detector'
                ? 'bg-light-primary text-light-on-primary'
                : 'text-light-on-surface-variant hover:text-light-on-surface'
            }`}
          >
            Live Sur Detector
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'game'}
            onClick={() => switchMode('game')}
            className={`min-h-[44px] rounded-full text-[14px] font-semibold transition-colors duration-150 whitespace-nowrap cursor-pointer ${
              mode === 'game'
                ? 'bg-light-primary text-light-on-primary'
                : 'text-light-on-surface-variant hover:text-light-on-surface'
            }`}
          >
            Sur Game
          </button>
        </div>

        {/* PANEL A: LIVE SUR DETECTOR */}
        {mode === 'detector' && (
          <section role="tabpanel" aria-label="Live Sur Detector">
            <div className="rounded-[24px] bg-light-surface-container-lowest border border-light-outline-variant p-8 md:p-12 flex flex-col items-center text-center gap-gutter-md max-w-xl mx-auto">
              <span className="text-[13px] font-medium text-light-on-surface-variant">
                You are singing:
              </span>

              <div className="font-headline text-[42px] md:text-[52px] font-bold text-light-primary leading-tight">
                {liveSwara}
              </div>

              <span className="font-mono text-[13px] text-light-on-surface-variant tabular-nums">
                {liveFreqText}
              </span>

              {/* Visual tuning indicator */}
              <div className="w-full max-w-xs relative h-2 rounded-full bg-light-outline-variant/60 overflow-hidden my-1">
                <div className="absolute left-1/2 top-0 bottom-0 w-0.5 -translate-x-1/2 bg-light-on-surface/40" />
                <div
                  style={{ left: `${needlePercent}%` }}
                  className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-full bg-light-primary border-2 border-white transition-[left] duration-100"
                />
              </div>

              {liveError && (
                <p className="text-[13px] text-light-error bg-light-error-container border border-light-error rounded-[12px] px-4 py-2 w-full">
                  {liveError}
                </p>
              )}

              <button
                type="button"
                onClick={handleToggleLiveMic}
                className={`w-full inline-flex items-center justify-center gap-2 min-h-[52px] rounded-full text-[15px] font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary cursor-pointer ${
                  liveListening
                    ? 'bg-light-primary-container text-light-on-primary'
                    : 'bg-light-primary text-light-on-primary hover:bg-light-primary-container'
                }`}
              >
                {liveListening ? (
                  <MicOff className="w-5 h-5" aria-hidden="true" />
                ) : (
                  <Mic className="w-5 h-5" aria-hidden="true" />
                )}
                <span>
                  {liveListening ? 'Listening... Tap to Stop' : 'Start Live Listening'}
                </span>
              </button>
            </div>
          </section>
        )}

        {/* PANEL B: SUR GAME */}
        {mode === 'game' && (
          <section role="tabpanel" aria-label="Sur Game" className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-md items-start">
            <div className="lg:col-span-7 flex flex-col gap-gutter-md">
              {/* Score, Streak, Accuracy */}
              <div className="grid grid-cols-3 gap-gutter-sm">
                <div className="rounded-[20px] bg-light-surface-container-low border border-light-outline-variant p-4 flex flex-col items-center">
                  <span className="text-[12px] font-medium text-light-on-surface-variant">
                    Score
                  </span>
                  <span className="font-mono text-[22px] font-semibold text-light-primary tabular-nums">
                    {gameStats.score}
                  </span>
                </div>
                <div className="rounded-[20px] bg-light-surface-container-low border border-light-outline-variant p-4 flex flex-col items-center">
                  <span className="text-[12px] font-medium text-light-on-surface-variant">
                    Streak
                  </span>
                  <span className="font-mono text-[22px] font-semibold text-light-on-surface tabular-nums">
                    {gameStats.streak}
                  </span>
                </div>
                <div className="rounded-[20px] bg-light-surface-container-low border border-light-outline-variant p-4 flex flex-col items-center">
                  <span className="text-[12px] font-medium text-light-on-surface-variant">
                    Accuracy
                  </span>
                  <span className="font-mono text-[22px] font-semibold text-success tabular-nums">
                    {accuracyPct}%
                  </span>
                </div>
              </div>

              {/* Prompt Card */}
              <div className="rounded-[24px] bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg flex flex-col items-center text-center gap-gutter-md">
                <span className="text-[12px] font-medium text-light-on-surface-variant">
                  Challenge
                </span>

                <div className="flex items-center gap-3">
                  <h2 className="font-headline text-[30px] md:text-[36px] font-bold text-light-on-surface">
                    Sing {targetSwara.dev} • {targetSwara.eng}
                  </h2>
                  <button
                    type="button"
                    aria-label="Play target Swara reference tone"
                    onClick={() =>
                      audioEngine.playSwaraTone(
                        audioEngine.getBaseFrequency(tanpura.scale, targetSwara.semi)
                      )
                    }
                    className="w-10 h-10 rounded-full bg-light-surface-container-high text-light-primary flex items-center justify-center hover:bg-light-surface-container-highest transition-colors cursor-pointer shrink-0"
                  >
                    <Volume2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>

                <div
                  className={`w-full rounded-[14px] border p-3.5 text-[14px] font-medium ${feedbackClasses}`}
                >
                  {feedback.text}
                </div>

                <div className="w-full grid grid-cols-2 gap-gutter-sm">
                  <button
                    type="button"
                    onClick={handleSingAndCheck}
                    className="min-h-[48px] px-4 rounded-full bg-light-primary text-light-on-primary text-[14px] font-semibold hover:bg-light-primary-container transition-colors duration-150 whitespace-nowrap cursor-pointer"
                  >
                    {gameListening ? 'Stop & Check' : 'Sing & Check'}
                  </button>
                  <button
                    type="button"
                    onClick={handleNextSwara}
                    className="min-h-[48px] px-4 rounded-full bg-light-surface-container-high text-light-on-surface text-[14px] font-semibold hover:bg-light-surface-container-highest transition-colors duration-150 whitespace-nowrap cursor-pointer"
                  >
                    Next Swara
                  </button>
                </div>
              </div>
            </div>

            {/* Attempt History with Delete */}
            <div className="lg:col-span-5 flex flex-col gap-gutter-sm">
              <h3 className="font-headline text-[22px] font-semibold text-light-on-surface">
                Attempt History
              </h3>
              {gameAttempts.length === 0 ? (
                <div className="rounded-[16px] bg-light-surface-container-low border border-light-outline-variant p-gutter-md text-[13px] text-light-on-surface-variant">
                  No attempts yet. Sing a Swara to start tracking!
                </div>
              ) : (
                <div className="flex flex-col gap-gutter-xs">
                  {gameAttempts.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-[14px] bg-light-surface-container-lowest border border-light-outline-variant p-3.5 flex items-center justify-between gap-gutter-sm"
                    >
                      <div className="flex flex-col min-w-0">
                        <span className="text-[14px] font-medium text-light-on-surface truncate">
                          {item.swara} — {item.result}
                        </span>
                        <span className="font-mono text-[12px] text-light-on-surface-variant tabular-nums">
                          {item.date} • {item.score} pts
                        </span>
                      </div>
                      <button
                        type="button"
                        aria-label={`Delete ${item.swara} entry`}
                        onClick={() => deleteGameAttempt(item.id)}
                        className="w-9 h-9 rounded-full hover:bg-light-error-container text-light-error flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        )}
      </main>

      <BottomTanpuraBar variant="controls" containerClass="max-w-4xl" />
    </div>
  );
};
