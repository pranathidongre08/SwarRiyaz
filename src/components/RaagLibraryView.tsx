import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronRight, Mic, MicOff, Play, Search, Square } from 'lucide-react';
import { audioEngine } from '../audio/audioEngine';
import { useApp } from '../context/AppContext';
import { ALL_RAAG_NAMES, getRaagData, RaagDef } from '../data/musicData';
import { TopBar } from './TopBar';
import { BottomTanpuraBar } from './BottomTanpuraBar';

export const RaagLibraryView: React.FC = () => {
  const { tanpura, navigate, addPracticeHistory } = useApp();
  const [query, setQuery] = useState('');
  const [selectedRaag, setSelectedRaag] = useState<RaagDef | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playStatus, setPlayStatus] = useState<string | null>(null);
  const [activePhase, setActivePhase] = useState<'Arohan' | 'Avrohan' | 'Chalan' | null>(null);
  const [raagVoice, setRaagVoice] = useState<'bansuri' | 'harmonium' | 'sitar' | 'violin'>('bansuri');

  const [micActive, setMicActive] = useState(false);
  const [micMessage, setMicMessage] = useState<string | null>(null);
  const [micScore, setMicScore] = useState<number>(0);

  const streamRef = useRef<MediaStream | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const rafRef = useRef<number | null>(null);
  const micRunningRef = useRef(false);
  const countsRef = useRef<{ total: number; matched: number }>({ total: 0, matched: 0 });
  const allowedSemisRef = useRef<Set<number>>(new Set());

  const filteredRaags = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ALL_RAAG_NAMES.filter((name) => name.toLowerCase().includes(q)).map((name) =>
      getRaagData(name)
    );
  }, [query]);

  const stopPracticeMic = (logToHistory = false) => {
    if (logToHistory && selectedRaag && countsRef.current.total > 0) {
      const pct = Math.round((countsRef.current.matched / countsRef.current.total) * 100);
      addPracticeHistory(`Raag ${selectedRaag.name} • Practice`, `${pct}%`, pct >= 70);
    }
    micRunningRef.current = false;
    setMicActive(false);
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    analyserRef.current = null;
  };

  useEffect(() => {
    return () => {
      audioEngine.stopRaagPlayback();
      stopPracticeMic(false);
    };
  }, []);

  const openDetail = (raag: RaagDef) => {
    audioEngine.stopRaagPlayback();
    setIsPlaying(false);
    setPlayStatus(null);
    setActivePhase(null);
    stopPracticeMic(false);
    setMicMessage(null);
    setMicScore(0);
    setSelectedRaag(raag);
    allowedSemisRef.current = new Set(raag.semis.map((s) => ((s % 12) + 12) % 12));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleBack = () => {
    if (selectedRaag) {
      audioEngine.stopRaagPlayback();
      setIsPlaying(false);
      setPlayStatus(null);
      setActivePhase(null);
      stopPracticeMic(false);
      setSelectedRaag(null);
    } else {
      navigate('home');
    }
  };

  const handlePlaySequence = () => {
    if (!selectedRaag) return;
    if (isPlaying) {
      audioEngine.stopRaagPlayback();
      setIsPlaying(false);
      setPlayStatus(null);
      setActivePhase(null);
      return;
    }
    setIsPlaying(true);
    audioEngine.playRaagSequence(
      tanpura.scale,
      selectedRaag,
      (phase, swaraLabel) => {
        setActivePhase(phase);
        setPlayStatus(`${phase}: ${swaraLabel}`);
      },
      () => {
        setIsPlaying(false);
        setPlayStatus(null);
        setActivePhase(null);
        addPracticeHistory(`Raag ${selectedRaag.name} • Listened`, 'Completed', true);
      },
      raagVoice
    );
  };

  const listenLoop = () => {
    if (!micRunningRef.current || !analyserRef.current || !selectedRaag) return;
    const buf = new Float32Array(analyserRef.current.fftSize);
    analyserRef.current.getFloatTimeDomainData(buf);
    const freq = audioEngine.autoCorrelate(buf, audioEngine.getSampleRate());
    if (freq > 60 && freq < 1100) {
      const detected = audioEngine.detectSwaraFromFreq(freq, tanpura.scale);
      const inRaag = allowedSemisRef.current.has(detected.semi);
      countsRef.current.total += 1;
      if (inRaag) countsRef.current.matched += 1;
      const pct = Math.round((countsRef.current.matched / countsRef.current.total) * 100);
      setMicScore(pct);
      setMicMessage(
        inRaag
          ? `${detected.swara.dev} • ${detected.swara.eng} — In Raag ${selectedRaag.name}`
          : `${detected.swara.dev} • ${detected.swara.eng} — Outside Raag notes`
      );
    }
    rafRef.current = requestAnimationFrame(listenLoop);
  };

  const handleToggleMicPractice = async () => {
    if (!selectedRaag) return;
    if (micActive) {
      stopPracticeMic(true);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      analyserRef.current = audioEngine.createMicAnalyser(stream);
      countsRef.current = { total: 0, matched: 0 };
      micRunningRef.current = true;
      setMicActive(true);
      setMicScore(0);
      setMicMessage(`Listening for ${selectedRaag.name} Swaras...`);
      listenLoop();
    } catch {
      setMicMessage('Microphone permission needed to check Raag notes.');
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface pb-24">
      <TopBar
        mode="contextual"
        title={selectedRaag ? selectedRaag.name : 'Raag Library'}
        subtitle={
          selectedRaag
            ? `${selectedRaag.pradhan} • ${selectedRaag.time}`
            : 'राग संग्रह • 100 Classical Raags'
        }
        onBack={handleBack}
        backLabel={selectedRaag ? 'Back to Raag List' : 'Back to Home'}
        containerClass="max-w-4xl"
      />

      <main className="flex-1 w-full max-w-4xl mx-auto px-gutter-md py-gutter-md md:py-gutter-lg flex flex-col gap-gutter-md">
        {!selectedRaag ? (
          <section className="flex flex-col gap-gutter-md">
            {/* Search Bar */}
            <label className="relative flex items-center">
              <Search
                className="w-5 h-5 absolute left-4 text-light-on-surface-variant"
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search 100 Raags (e.g., Yaman, Bhairav)..."
                className="w-full min-h-[48px] pl-11 pr-4 py-2 rounded-full bg-light-surface-container-lowest border border-light-outline text-light-on-surface placeholder:text-light-on-surface-variant focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 outline-none text-[14px]"
              />
            </label>

            <div className="flex items-center justify-between gap-gutter-sm">
              <span className="font-mono text-[12px] font-medium text-light-on-surface-variant tabular-nums">
                {filteredRaags.length} Raags
              </span>
              <span className="text-[12px] font-medium text-light-primary">
                Tap any Raag for Arohan &amp; Practice
              </span>
            </div>

            {filteredRaags.length === 0 ? (
              <div className="rounded-[20px] bg-light-surface-container-low border border-light-outline-variant p-gutter-lg text-center">
                <p className="text-[14px] text-light-on-surface-variant">
                  No Raags found matching &ldquo;{query}&rdquo;.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-gutter-sm">
                {filteredRaags.map((raag) => (
                  <button
                    key={raag.name}
                    type="button"
                    onClick={() => openDetail(raag)}
                    className="w-full text-left rounded-[16px] bg-light-surface-container-lowest border border-light-outline-variant p-gutter-md flex items-center justify-between gap-gutter-sm hover:bg-light-surface-container-low transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary cursor-pointer"
                  >
                    <div className="flex flex-col min-w-0">
                      <span className="text-[16px] font-semibold text-light-on-surface truncate">
                        {raag.name}
                      </span>
                      <span className="text-[12px] text-light-on-surface-variant truncate">
                        {raag.pradhan} • {raag.time}
                      </span>
                    </div>
                    <ChevronRight className="w-5 h-5 text-light-primary shrink-0" aria-hidden="true" />
                  </button>
                ))}
              </div>
            )}
          </section>
        ) : (
          <section className="rounded-[24px] bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
            <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-gutter-sm">
              <div className="flex flex-col gap-1">
                <span className="text-[12px] font-medium text-light-primary">
                  {selectedRaag.pradhan}
                  {selectedRaag.thaat ? ` • ${selectedRaag.thaat} Thaat` : ''}
                </span>
                <h2 className="font-headline text-[28px] md:text-[34px] font-bold text-light-on-surface leading-tight">
                  {selectedRaag.name}
                </h2>
              </div>
              <span className="self-start text-[12px] font-medium text-light-on-surface-variant px-3 py-1.5 rounded-full bg-light-surface-container-low border border-light-outline-variant whitespace-nowrap">
                {selectedRaag.time}
              </span>
            </div>

            {/* Vaadi & Samvaadi */}
            <div className="grid grid-cols-2 gap-gutter-sm">
              <div className="p-3.5 rounded-[14px] bg-light-surface-container-low">
                <span className="text-[12px] text-light-on-surface-variant block">
                  Vaadi (वादी)
                </span>
                <span className="text-[16px] font-semibold text-light-on-surface">
                  {selectedRaag.vaadi}
                </span>
              </div>
              <div className="p-3.5 rounded-[14px] bg-light-surface-container-low">
                <span className="text-[12px] text-light-on-surface-variant block">
                  Samvaadi (संवादी)
                </span>
                <span className="text-[16px] font-semibold text-light-on-surface">
                  {selectedRaag.samvaadi}
                </span>
              </div>
            </div>

            {/* Arohan, Avrohan, Chalan */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-sm">
              <div
                className={`p-4 rounded-[14px] border transition-colors duration-150 ${
                  activePhase === 'Arohan'
                    ? 'bg-light-primary/10 border-light-primary'
                    : 'bg-light-surface-container-low border-light-outline-variant'
                }`}
              >
                <span
                  className={`text-[12px] font-medium block mb-1 ${
                    activePhase === 'Arohan' ? 'text-light-primary' : 'text-light-on-surface-variant'
                  }`}
                >
                  Arohan (आरोहण)
                </span>
                <p className="text-[15px] text-light-on-surface leading-relaxed">
                  {selectedRaag.arohan}
                </p>
              </div>
              <div
                className={`p-4 rounded-[14px] border transition-colors duration-150 ${
                  activePhase === 'Avrohan'
                    ? 'bg-light-primary/10 border-light-primary'
                    : 'bg-light-surface-container-low border-light-outline-variant'
                }`}
              >
                <span
                  className={`text-[12px] font-medium block mb-1 ${
                    activePhase === 'Avrohan' ? 'text-light-primary' : 'text-light-on-surface-variant'
                  }`}
                >
                  Avrohan (अवरोहण)
                </span>
                <p className="text-[15px] text-light-on-surface leading-relaxed">
                  {selectedRaag.avrohan}
                </p>
              </div>
              <div
                className={`p-4 rounded-[14px] border transition-colors duration-150 ${
                  activePhase === 'Chalan'
                    ? 'bg-light-primary/10 border-light-primary'
                    : 'bg-light-surface-container-low border-light-outline-variant'
                }`}
              >
                <span
                  className={`text-[12px] font-medium block mb-1 ${
                    activePhase === 'Chalan' ? 'text-light-primary' : 'text-light-on-surface-variant'
                  }`}
                >
                  Chalan / Pakad (चलन)
                </span>
                <p className="text-[15px] text-light-on-surface leading-relaxed">
                  {selectedRaag.chalan}
                </p>
              </div>
            </div>

            {/* Playback Sound Selector */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <span className="text-[12px] font-medium text-light-on-surface-variant">
                Playback Sound
              </span>
              <div className="flex flex-wrap gap-1.5">
                {([
                  { id: 'bansuri', label: 'Bansuri' },
                  { id: 'harmonium', label: 'Harmonium' },
                  { id: 'sitar', label: 'Sitar' },
                  { id: 'violin', label: 'Violin' },
                ] as const).map((v) => {
                  const selected = raagVoice === v.id;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => {
                        if (isPlaying) {
                          audioEngine.stopRaagPlayback();
                          setIsPlaying(false);
                          setPlayStatus(null);
                          setActivePhase(null);
                        }
                        setRaagVoice(v.id);
                      }}
                      className={`min-h-[34px] px-3.5 rounded-full text-[12px] font-semibold transition-colors duration-150 whitespace-nowrap cursor-pointer ${
                        selected
                          ? 'bg-light-primary text-light-on-primary'
                          : 'bg-light-surface-container-low text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container'
                      }`}
                    >
                      {v.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Playback & Mic Practice Actions */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
              <button
                type="button"
                onClick={handlePlaySequence}
                className="w-full inline-flex items-center justify-center gap-2 min-h-[52px] px-5 rounded-full bg-light-primary text-light-on-primary text-[14px] font-semibold hover:bg-light-primary-container transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary cursor-pointer"
              >
                {isPlaying ? (
                  <Square className="w-4 h-4 fill-current" aria-hidden="true" />
                ) : (
                  <Play className="w-5 h-5" aria-hidden="true" />
                )}
                <span>
                  {isPlaying ? playStatus || 'Stop Playback' : 'Play Arohan → Avrohan → Chalan'}
                </span>
              </button>

              <button
                type="button"
                onClick={handleToggleMicPractice}
                className={`w-full inline-flex items-center justify-center gap-2 min-h-[52px] px-5 rounded-full text-[14px] font-semibold border transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary cursor-pointer ${
                  micActive
                    ? 'bg-light-primary-container text-light-on-primary border-light-primary-container'
                    : 'bg-light-surface-container-high text-light-on-surface border-light-outline-variant hover:bg-light-surface-container-highest'
                }`}
              >
                {micActive ? (
                  <MicOff className="w-5 h-5" aria-hidden="true" />
                ) : (
                  <Mic className="w-5 h-5" aria-hidden="true" />
                )}
                <span>{micActive ? 'Stop Mic Practice' : 'Mic Practice (Check Notes)'}</span>
              </button>
            </div>

            {micMessage && (
              <div className="rounded-[14px] bg-light-surface-container-low border border-light-outline-variant p-gutter-md flex items-center justify-between gap-gutter-sm">
                <span className="text-[14px] text-light-on-surface">{micMessage}</span>
                <span className="font-mono text-[20px] font-semibold text-light-primary tabular-nums shrink-0">
                  {micScore}%
                </span>
              </div>
            )}
          </section>
        )}
      </main>

      <BottomTanpuraBar variant="controls" containerClass="max-w-4xl" />
    </div>
  );
};
