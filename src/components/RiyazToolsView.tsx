import React, { useEffect, useRef, useState } from 'react';
import { AudioLines, Disc3, Pause, Piano, Play } from 'lucide-react';
import { audioEngine } from '../audio/audioEngine';
import { formatPracticeDuration, useApp } from '../context/AppContext';
import {
  BLACK_KEY_POSITIONS,
  KEYBOARD_INSTRUMENTS,
  KeyboardInstrumentId,
  PIANO_NOTES,
  SCALE_FREQS,
  SCALE_KEYS,
  ScaleKey,
  SWARAS,
  TAAL_LIST,
  TAALS,
  TablaSoundId,
  TaalId,
} from '../data/musicData';
import { TopBar } from './TopBar';
import { BottomTanpuraBar } from './BottomTanpuraBar';

type ToolTab = 'tanpura' | 'tabla' | 'piano';

export const RiyazToolsView: React.FC = () => {
  const {
    tanpura,
    toggleTanpura,
    updateTanpura,
    tabla,
    updateTabla,
    addPracticeHistory,
  } = useApp();
  const [activeTab, setActiveTab] = useState<ToolTab>('tanpura');

  // Tabla runtime state
  const [tablaPlaying, setTablaPlaying] = useState(false);
  const [currentBeatIdx, setCurrentBeatIdx] = useState<number>(-1);
  const tablaTimerRef = useRef<number | null>(null);
  const tablaBeatCounterRef = useRef<number>(0);
  const tablaSessionStartRef = useRef<number | null>(null);
  const tablaSessionTaalRef = useRef<string>('');
  const addPracticeHistoryRef = useRef(addPracticeHistory);
  addPracticeHistoryRef.current = addPracticeHistory;

  // Piano runtime state
  const [pianoSustain, setPianoSustain] = useState(true);
  const [keyboardInstrument, setKeyboardInstrument] = useState<KeyboardInstrumentId>('piano');
  const [keyboardOctave, setKeyboardOctave] = useState<'low' | 'mid' | 'high'>('mid');
  const [pressedNoteLabel, setPressedNoteLabel] = useState<string>('Tap or press a key');
  const [activeKeys, setActiveKeys] = useState<Set<number>>(() => new Set());
  const sustainRef = useRef(pianoSustain);
  const instrumentRef = useRef(keyboardInstrument);
  const heldPointerNotesRef = useRef<Map<number, number>>(new Map());
  const heldKeyboardKeysRef = useRef<Map<string, number>>(new Map());

  useEffect(() => {
    sustainRef.current = pianoSustain;
  }, [pianoSustain]);

  useEffect(() => {
    instrumentRef.current = keyboardInstrument;
  }, [keyboardInstrument]);

  const selectedTaal = TAALS[tabla.taal];
  const saFreq = audioEngine.getBaseFrequency(tanpura.scale, tanpura.swaraOffset);
  const activeSwara = SWARAS[tanpura.swaraOffset] ?? SWARAS[0];
  const toneLabel =
    tanpura.tone < 1100 ? 'Deep Bass' : tanpura.tone > 2200 ? 'Bright Treble' : 'Warm';

  // Run Tabla loop when playing or when taal/bpm/sound/volume changes
  useEffect(() => {
    if (tablaTimerRef.current !== null) {
      window.clearInterval(tablaTimerRef.current);
      tablaTimerRef.current = null;
    }
    if (!tablaPlaying) return;

    const ms = Math.max(250, Math.round(60000 / tabla.bpm));
    const taal = TAALS[tabla.taal];

    const tick = () => {
      const idx = tablaBeatCounterRef.current % taal.beats;
      const beatNum = idx + 1;
      const mark = taal.marks[beatNum];
      const accent = beatNum === 1 ? 'sam' : mark === '0' ? 'khali' : mark ? 'tali' : 'normal';
      setCurrentBeatIdx(idx);
      audioEngine.playTablaBol(taal.bols[idx], tabla.volume, tabla.sound, {
        scale: tanpura.scale,
        accent,
      });
      tablaBeatCounterRef.current++;
    };

    tick();
    tablaTimerRef.current = window.setInterval(tick, ms);

    return () => {
      if (tablaTimerRef.current !== null) {
        window.clearInterval(tablaTimerRef.current);
        tablaTimerRef.current = null;
      }
    };
  }, [tablaPlaying, tabla.taal, tabla.bpm, tabla.sound, tabla.volume, tanpura.scale]);

  const flushTablaSession = React.useCallback(() => {
    if (tablaSessionStartRef.current === null) return;
    const elapsedSec = Math.round((Date.now() - tablaSessionStartRef.current) / 1000);
    const taalName = tablaSessionTaalRef.current || selectedTaal.name;
    tablaSessionStartRef.current = null;
    if (elapsedSec >= 10) {
      addPracticeHistoryRef.current(
        `Tabla Riyaz • ${taalName}`,
        formatPracticeDuration(elapsedSec),
        true
      );
    }
  }, [selectedTaal.name]);

  // Flush any in-progress Tabla session on unmount
  useEffect(() => {
    return () => {
      if (tablaSessionStartRef.current !== null) {
        const elapsedSec = Math.round((Date.now() - tablaSessionStartRef.current) / 1000);
        const taalName = tablaSessionTaalRef.current;
        tablaSessionStartRef.current = null;
        if (elapsedSec >= 10 && taalName) {
          addPracticeHistoryRef.current(
            `Tabla Riyaz • ${taalName}`,
            formatPracticeDuration(elapsedSec),
            true
          );
        }
      }
    };
  }, []);

  const noteByIdx = React.useMemo(() => {
    const map = new Map<number, (typeof PIANO_NOTES)[number]>();
    PIANO_NOTES.forEach((n) => map.set(n.idx, n));
    return map;
  }, []);

  // Laptop keyboard mapping based on selected octave shift
  const keyToMidiMap = React.useMemo(() => {
    const map: Record<string, number> = {};
    // Always keep Z-M bound to lower octave white keys (C3-B3) when in Mid or High mode
    if (keyboardOctave !== 'low') {
      const lowerWhite: Array<[string, number]> = [
        ['z', 0], ['x', 2], ['c', 4], ['v', 5], ['b', 7], ['n', 9], ['m', 11],
      ];
      lowerWhite.forEach(([k, idx]) => {
        map[k] = idx;
      });
    }

    const base = keyboardOctave === 'low' ? 0 : keyboardOctave === 'mid' ? 12 : 24;
    const relativeEntries: Array<[string, number]> = [
      ['a', 0], ['w', 1], ['s', 2], ['e', 3], ['d', 4],
      ['f', 5], ['t', 6], ['g', 7], ['y', 8], ['h', 9], ['u', 10], ['j', 11],
      ['k', 12], ['o', 13], ['l', 14], ['p', 15], [';', 16], ["'", 17],
    ];
    relativeEntries.forEach(([k, offset]) => {
      const idx = base + offset;
      if (idx >= 0 && idx <= 35) {
        map[k] = idx;
      }
    });
    return map;
  }, [keyboardOctave]);

  // Reverse lookup so each rendered piano key shows its active laptop shortcut badge
  const midiToKeyBadge = React.useMemo(() => {
    const rev: Record<number, string> = {};
    Object.entries(keyToMidiMap).forEach(([k, idx]) => {
      if (!rev[idx]) {
        rev[idx] = k.toUpperCase();
      }
    });
    return rev;
  }, [keyToMidiMap]);

  const startNote = React.useCallback((idx: number) => {
    const note = noteByIdx.get(idx);
    if (!note) return;
    audioEngine.startKeyboardNote(idx, instrumentRef.current);
    setPressedNoteLabel(`${note.name} • ${note.swara}`);
    setActiveKeys((prev) => {
      if (prev.has(idx)) return prev;
      const next = new Set(prev);
      next.add(idx);
      return next;
    });
  }, [noteByIdx]);

  const stopNote = React.useCallback((idx: number) => {
    audioEngine.stopKeyboardNote(idx, sustainRef.current);
    setActiveKeys((prev) => {
      if (!prev.has(idx)) return prev;
      const next = new Set(prev);
      next.delete(idx);
      return next;
    });
  }, []);

  // Stop all active keyboard notes when leaving Piano tab or unmounting
  useEffect(() => {
    if (activeTab !== 'piano') {
      audioEngine.stopAllKeyboardNotes();
      heldPointerNotesRef.current.clear();
      heldKeyboardKeysRef.current.clear();
      setActiveKeys(new Set());
    }
  }, [activeTab]);

  useEffect(() => {
    return () => {
      audioEngine.stopAllKeyboardNotes();
    };
  }, []);

  // Laptop keyboard listener (only while Piano tab is open)
  useEffect(() => {
    if (activeTab !== 'piano') return;

    const isEditableTarget = (target: EventTarget | null) => {
      if (!(target instanceof HTMLElement)) return false;
      const tag = target.tagName.toLowerCase();
      return tag === 'input' || tag === 'textarea' || tag === 'select' || target.isContentEditable;
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || isEditableTarget(e.target)) return;
      if (e.key === '[') {
        e.preventDefault();
        setKeyboardOctave((prev) => (prev === 'high' ? 'mid' : 'low'));
        return;
      }
      if (e.key === ']') {
        e.preventDefault();
        setKeyboardOctave((prev) => (prev === 'low' ? 'mid' : 'high'));
        return;
      }
      if (e.repeat) return;

      const key = e.key.toLowerCase();
      const midiIdx = keyToMidiMap[key];
      if (midiIdx === undefined) return;
      if (heldKeyboardKeysRef.current.has(key)) return;

      e.preventDefault();
      heldKeyboardKeysRef.current.set(key, midiIdx);
      startNote(midiIdx);
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      const midiIdx = heldKeyboardKeysRef.current.get(key);
      if (midiIdx === undefined) return;
      heldKeyboardKeysRef.current.delete(key);
      stopNote(midiIdx);
    };

    const handleWindowBlur = () => {
      audioEngine.stopAllKeyboardNotes();
      heldPointerNotesRef.current.clear();
      heldKeyboardKeysRef.current.clear();
      setActiveKeys(new Set());
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleWindowBlur);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleWindowBlur);
    };
  }, [activeTab, keyToMidiMap, startNote, stopNote]);

  const handleToggleTabla = () => {
    if (!tablaPlaying) {
      tablaBeatCounterRef.current = 0;
      tablaSessionStartRef.current = Date.now();
      tablaSessionTaalRef.current = selectedTaal.name;
      setTablaPlaying(true);
    } else {
      flushTablaSession();
      setTablaPlaying(false);
    }
  };

  const handleTaalChange = (nextTaal: TaalId) => {
    if (tablaPlaying && tablaSessionStartRef.current !== null) {
      flushTablaSession();
      tablaSessionStartRef.current = Date.now();
      tablaSessionTaalRef.current = TAALS[nextTaal].name;
    }
    tablaBeatCounterRef.current = 0;
    setCurrentBeatIdx(-1);
    updateTabla({ taal: nextTaal });
  };

  const handleKeyPointerDown = (e: React.PointerEvent<HTMLButtonElement>, idx: number) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    heldPointerNotesRef.current.set(e.pointerId, idx);
    startNote(idx);
  };

  const handleKeyPointerUp = (e: React.PointerEvent<HTMLButtonElement>, idx: number) => {
    e.stopPropagation();
    if (heldPointerNotesRef.current.has(e.pointerId)) {
      heldPointerNotesRef.current.delete(e.pointerId);
    }
    stopNote(idx);
  };

  const whiteNotes = PIANO_NOTES.filter((n) => !n.black);
  const blackNotes = PIANO_NOTES.filter((n) => n.black);

  const tabs: Array<{ id: ToolTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'tanpura', label: 'Tanpura', icon: AudioLines },
    { id: 'tabla', label: 'Tabla', icon: Disc3 },
    { id: 'piano', label: 'Piano', icon: Piano },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface pb-24">
      <TopBar
        mode="contextual"
        title="Riyaz Tools"
        subtitle="तानपूरा, तबला व पियानो"
        containerClass="max-w-4xl"
      />

      <main className="flex-1 w-full max-w-4xl mx-auto px-gutter-md py-gutter-md md:py-gutter-lg flex flex-col gap-gutter-md">
        {/* Instrument Tabs: Tanpura / Tabla / Piano */}
        <div
          role="tablist"
          aria-label="Riyaz instruments"
          className="grid grid-cols-3 gap-1 p-1 rounded-full bg-light-surface-container-high border border-light-outline-variant"
        >
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 rounded-full text-[14px] font-semibold transition-colors duration-150 whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-light-primary text-light-on-primary'
                    : 'text-light-on-surface-variant hover:text-light-on-surface'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* PANEL A: TANPURA */}
        {activeTab === 'tanpura' && (
          <section role="tabpanel" aria-label="Tanpura controls" className="flex flex-col gap-gutter-md">
            {/* Play / Pause Hero Card */}
            <div className="rounded-[24px] bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg flex items-center justify-between gap-gutter-md">
              <div className="flex flex-col gap-1 min-w-0">
                <span className="text-[12px] font-medium text-light-on-surface-variant">
                  Active Shruti • तानपूरा
                </span>
                <div className="font-headline text-[26px] md:text-[32px] leading-tight font-bold text-light-on-surface">
                  {tanpura.scale} • {activeSwara.dev} {activeSwara.eng}
                </div>
                <span className="font-mono text-[13px] font-medium text-light-primary tabular-nums">
                  {saFreq.toFixed(2)} Hz • {tanpura.style}-Sa-Sa-Sa
                </span>
              </div>

              <button
                type="button"
                onClick={toggleTanpura}
                aria-label={tanpura.playing ? 'Pause Tanpura' : 'Play Tanpura'}
                className="w-16 h-16 rounded-full bg-light-primary text-light-on-primary flex items-center justify-center shrink-0 hover:bg-light-primary-container transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary cursor-pointer"
              >
                {tanpura.playing ? (
                  <Pause className="w-7 h-7" aria-hidden="true" />
                ) : (
                  <Play className="w-7 h-7 ml-1" aria-hidden="true" />
                )}
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
              {/* Scale & Tuning Style */}
              <div className="rounded-[24px] bg-light-surface-container-low border border-light-outline-variant p-gutter-md flex flex-col gap-gutter-md">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
                  <label className="flex flex-col gap-1.5">
                    <span className="text-[12px] font-medium text-light-on-surface-variant">
                      Scale (A2 – E4)
                    </span>
                    <select
                      value={tanpura.scale}
                      onChange={(e) => updateTanpura({ scale: e.target.value as ScaleKey })}
                      className="min-h-[44px] rounded-[12px] bg-light-surface-container-lowest border border-light-outline text-light-on-surface font-mono text-[14px] px-3 focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 outline-none"
                    >
                      {SCALE_KEYS.map((key) => (
                        <option key={key} value={key}>
                          {key} ({SCALE_FREQS[key].toFixed(1)} Hz)
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="flex flex-col gap-1.5">
                    <span className="text-[12px] font-medium text-light-on-surface-variant">
                      Sa Swara (12 Swaras)
                    </span>
                    <select
                      value={tanpura.swaraOffset}
                      onChange={(e) => updateTanpura({ swaraOffset: Number(e.target.value) })}
                      className="min-h-[44px] rounded-[12px] bg-light-surface-container-lowest border border-light-outline text-light-on-surface text-[14px] px-3 focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 outline-none"
                    >
                      {SWARAS.map((s) => (
                        <option key={s.semi} value={s.semi}>
                          {s.dev} • {s.eng}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <div className="flex flex-col gap-2">
                  <span className="text-[12px] font-medium text-light-on-surface-variant">
                    Tanpura Tuning Style
                  </span>
                  <div className="grid grid-cols-2 gap-gutter-sm">
                    {(['Pa', 'Ma'] as const).map((style) => {
                      const active = tanpura.style === style;
                      return (
                        <button
                          key={style}
                          type="button"
                          onClick={() => updateTanpura({ style })}
                          className={`min-h-[44px] rounded-full text-[13px] font-semibold transition-colors duration-150 whitespace-nowrap cursor-pointer ${
                            active
                              ? 'bg-light-primary text-light-on-primary'
                              : 'bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container'
                          }`}
                        >
                          {style} - Sa - Sa - Sa
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Sliders: Volume, Tempo, Tone */}
              <div className="flex flex-col gap-gutter-sm">
                <label className="flex flex-col gap-2 p-gutter-md rounded-[16px] bg-light-surface-container-low border border-light-outline-variant">
                  <div className="flex items-center justify-between">
                    <span className="text-[14px] font-semibold text-light-on-surface">Volume</span>
                    <span className="font-mono text-[12px] font-medium text-light-primary tabular-nums">
                      {tanpura.volume}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={tanpura.volume}
                    onChange={(e) => updateTanpura({ volume: Number(e.target.value) })}
                    className="riyaz-slider w-full cursor-pointer"
                  />
                </label>

                <label className="flex flex-col gap-2 p-gutter-md rounded-[16px] bg-light-surface-container-low border border-light-outline-variant">
                  <div className="flex items-center justify-between">
                    <span className="text-[14px] font-semibold text-light-on-surface">
                      Tempo / Pluck Speed
                    </span>
                    <span className="font-mono text-[12px] font-medium text-light-primary tabular-nums">
                      {(tanpura.speed / 100).toFixed(1)}x
                    </span>
                  </div>
                  <input
                    type="range"
                    min={50}
                    max={160}
                    value={tanpura.speed}
                    onChange={(e) => updateTanpura({ speed: Number(e.target.value) })}
                    className="riyaz-slider w-full cursor-pointer"
                  />
                </label>

                <label className="flex flex-col gap-2 p-gutter-md rounded-[16px] bg-light-surface-container-low border border-light-outline-variant">
                  <div className="flex items-center justify-between">
                    <span className="text-[14px] font-semibold text-light-on-surface">
                      Tone (Bass ↔ Treble)
                    </span>
                    <span className="font-mono text-[12px] font-medium text-light-primary tabular-nums">
                      {toneLabel}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={400}
                    max={3200}
                    value={tanpura.tone}
                    onChange={(e) => updateTanpura({ tone: Number(e.target.value) })}
                    className="riyaz-slider w-full cursor-pointer"
                  />
                </label>
              </div>
            </div>
          </section>
        )}

        {/* PANEL B: TABLA */}
        {activeTab === 'tabla' && (
          <section role="tabpanel" aria-label="Tabla controls" className="flex flex-col gap-gutter-md">
            {/* Taal & Sound Selectors */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
              <label className="flex flex-col gap-1.5">
                <span className="text-[12px] font-medium text-light-on-surface-variant">
                  Select Taal (ताल)
                </span>
                <select
                  value={tabla.taal}
                  onChange={(e) => handleTaalChange(e.target.value as TaalId)}
                  className="min-h-[44px] rounded-[12px] bg-light-surface-container-lowest border border-light-outline text-light-on-surface text-[14px] px-3 focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 outline-none"
                >
                  {TAAL_LIST.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({t.beats} beats)
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="text-[12px] font-medium text-light-on-surface-variant">
                  Tabla Sound
                </span>
                <select
                  value={tabla.sound}
                  onChange={(e) => updateTabla({ sound: e.target.value as TablaSoundId })}
                  className="min-h-[44px] rounded-[12px] bg-light-surface-container-lowest border border-light-outline text-light-on-surface text-[14px] px-3 focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 outline-none"
                >
                  <option value="concert">Concert Dayan</option>
                  <option value="studio">Deep Studio</option>
                  <option value="baithak">Acoustic Baithak</option>
                </select>
              </label>
            </div>

            {/* Beat Grid + Theka Bol */}
            <div className="rounded-[24px] bg-light-surface-container-lowest border border-light-outline-variant p-gutter-md md:p-gutter-lg flex flex-col gap-gutter-md">
              <div className="flex items-center justify-between gap-gutter-sm">
                <div className="flex items-center gap-3 text-[12px] text-light-on-surface-variant">
                  <span className="font-medium text-light-tertiary">Sam (1)</span>
                  <span aria-hidden="true">·</span>
                  <span>X Tali</span>
                  <span aria-hidden="true">·</span>
                  <span>0 Khali</span>
                </div>
                <span className="font-headline text-[20px] font-semibold text-light-primary">
                  {currentBeatIdx >= 0 ? selectedTaal.bols[currentBeatIdx] : selectedTaal.bols[0]}
                </span>
              </div>

              <div className="grid grid-cols-4 sm:grid-cols-4 md:grid-cols-8 gap-gutter-sm">
                {selectedTaal.bols.map((bol, idx) => {
                  const beatNum = idx + 1;
                  const isSam = beatNum === 1;
                  const isCurrent = idx === currentBeatIdx;
                  const mark = selectedTaal.marks[beatNum] || '';
                  return (
                    <button
                      key={`${selectedTaal.id}-${beatNum}`}
                      type="button"
                      onClick={() => {
                        setCurrentBeatIdx(idx);
                        const accent = isSam ? 'sam' : mark === '0' ? 'khali' : mark ? 'tali' : 'normal';
                        audioEngine.playTablaBol(bol, tabla.volume, tabla.sound, {
                          scale: tanpura.scale,
                          accent,
                        });
                      }}
                      className={`rounded-[12px] border p-2.5 flex flex-col items-center justify-center min-h-[64px] transition-colors duration-100 cursor-pointer ${
                        isCurrent
                          ? isSam
                            ? 'bg-light-tertiary text-light-on-tertiary border-light-tertiary'
                            : 'bg-light-primary text-light-on-primary border-light-primary'
                          : isSam
                          ? 'border-light-tertiary bg-light-surface-container-low text-light-tertiary'
                          : 'border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low'
                      }`}
                    >
                      <span className="font-mono text-[18px] font-semibold tabular-nums leading-tight">
                        {beatNum}
                      </span>
                      <span
                        className={`text-[11px] font-medium leading-tight mt-0.5 ${
                          isCurrent ? 'opacity-95' : 'text-light-on-surface-variant'
                        }`}
                      >
                        {bol}
                        {mark ? ` • ${mark}` : ''}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="p-3 rounded-[12px] bg-light-surface-container-low border border-light-outline-variant">
                <span className="text-[12px] font-medium text-light-on-surface-variant block mb-1">
                  Theka / Bol
                </span>
                <p className="font-mono text-[13px] md:text-[14px] text-light-on-surface leading-relaxed">
                  {selectedTaal.bols.join('  •  ')}
                </p>
              </div>
            </div>

            {/* Play/Pause + BPM & Volume Sliders */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-md items-stretch">
              <button
                type="button"
                onClick={handleToggleTabla}
                className="inline-flex items-center justify-center gap-2 min-h-[56px] rounded-full bg-light-primary text-light-on-primary text-[15px] font-semibold hover:bg-light-primary-container transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary cursor-pointer"
              >
                {tablaPlaying ? (
                  <Pause className="w-5 h-5" aria-hidden="true" />
                ) : (
                  <Play className="w-5 h-5 ml-0.5" aria-hidden="true" />
                )}
                <span>{tablaPlaying ? 'Pause Tabla' : 'Start Tabla'}</span>
              </button>

              <label className="flex flex-col justify-center gap-2 p-gutter-md rounded-[16px] bg-light-surface-container-low border border-light-outline-variant">
                <div className="flex items-center justify-between">
                  <span className="text-[13px] font-semibold text-light-on-surface">
                    Tempo (BPM)
                  </span>
                  <span className="font-mono text-[12px] font-medium text-light-primary tabular-nums">
                    {tabla.bpm} BPM
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[11px] text-light-on-surface-variant tabular-nums">
                    40
                  </span>
                  <input
                    type="range"
                    min={40}
                    max={200}
                    value={tabla.bpm}
                    onChange={(e) => updateTabla({ bpm: Number(e.target.value) })}
                    className="riyaz-slider w-full cursor-pointer"
                  />
                  <span className="font-mono text-[11px] text-light-on-surface-variant tabular-nums">
                    200
                  </span>
                </div>
              </label>

              <label className="flex flex-col justify-center gap-2 p-gutter-md rounded-[16px] bg-light-surface-container-low border border-light-outline-variant">
                <div className="flex items-center justify-between">
                  <span className="text-[13px] font-semibold text-light-on-surface">
                    Tabla Volume
                  </span>
                  <span className="font-mono text-[12px] font-medium text-light-primary tabular-nums">
                    {tabla.volume}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={tabla.volume}
                  onChange={(e) => updateTabla({ volume: Number(e.target.value) })}
                  className="riyaz-slider w-full cursor-pointer"
                />
              </label>
            </div>
          </section>
        )}

        {/* PANEL C: PIANO (3 Octaves, Press-and-Hold Multi-Instrument Keyboard) */}
        {activeTab === 'piano' && (
          <section role="tabpanel" aria-label="Piano keyboard" className="flex flex-col gap-gutter-md">
            <div className="rounded-[24px] bg-light-surface-container-lowest border border-light-outline-variant p-gutter-md md:p-gutter-lg flex flex-col gap-gutter-md">
              <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                <div className="flex flex-col gap-1">
                  <span className="text-[12px] font-medium text-light-on-surface-variant">
                    Pressed Note • पियानो (3 Octaves • C3 – B5)
                  </span>
                  <div className="font-headline text-[24px] md:text-[28px] font-bold text-light-primary">
                    {pressedNoteLabel}
                  </div>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    aria-pressed={pianoSustain}
                    onClick={() => setPianoSustain((prev) => !prev)}
                    className={`min-h-[42px] px-4 rounded-full text-[13px] font-semibold transition-colors duration-150 whitespace-nowrap cursor-pointer ${
                      pianoSustain
                        ? 'bg-light-primary text-light-on-primary'
                        : 'bg-light-surface-container-high text-light-on-surface border border-light-outline-variant'
                    }`}
                  >
                    Sustain: {pianoSustain ? 'ON' : 'OFF'}
                  </button>
                </div>
              </div>

              {/* Instrument Sound Selector */}
              <div className="flex flex-col gap-2">
                <span className="text-[12px] font-medium text-light-on-surface-variant">
                  Instrument Sound
                </span>
                <div className="flex flex-wrap gap-2">
                  {KEYBOARD_INSTRUMENTS.map((inst) => {
                    const selected = keyboardInstrument === inst.id;
                    return (
                      <button
                        key={inst.id}
                        type="button"
                        onClick={() => {
                          audioEngine.stopAllKeyboardNotes();
                          setActiveKeys(new Set());
                          setKeyboardInstrument(inst.id);
                        }}
                        className={`min-h-[38px] px-4 rounded-full text-[13px] font-semibold transition-colors duration-150 whitespace-nowrap cursor-pointer ${
                          selected
                            ? 'bg-light-primary text-light-on-primary'
                            : 'bg-light-surface-container-low text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container'
                        }`}
                      >
                        {inst.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Laptop Keyboard Octave Shift */}
              <div className="flex flex-wrap items-center justify-between gap-gutter-sm pt-2 border-t border-light-outline-variant">
                <span className="text-[12px] text-light-on-surface-variant">
                  Laptop keys: <span className="font-mono text-light-on-surface">Z–M</span> lower ·{' '}
                  <span className="font-mono text-light-on-surface">A–'</span> main ·{' '}
                  <span className="font-mono text-light-on-surface">[ / ]</span> shift octave
                </span>

                <div className="flex items-center gap-1 p-1 rounded-full bg-light-surface-container-high border border-light-outline-variant">
                  {(['low', 'mid', 'high'] as const).map((oct) => {
                    const active = keyboardOctave === oct;
                    const label = oct === 'low' ? 'C3 Low' : oct === 'mid' ? 'C4 Mid' : 'C5 High';
                    return (
                      <button
                        key={oct}
                        type="button"
                        onClick={() => setKeyboardOctave(oct)}
                        className={`px-3 py-1.5 rounded-full text-[12px] font-semibold transition-colors duration-150 whitespace-nowrap cursor-pointer ${
                          active
                            ? 'bg-light-surface-container-lowest text-light-primary shadow-sm'
                            : 'text-light-on-surface-variant hover:text-light-on-surface'
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="rounded-[24px] bg-light-surface-container-low border border-light-outline-variant p-3 md:p-4 overflow-x-auto">
              <div className="relative h-56 md:h-64 flex select-none min-w-[1080px]">
                {whiteNotes.map((n) => {
                  const isPressed = activeKeys.has(n.idx);
                  const badge = midiToKeyBadge[n.idx];
                  return (
                    <button
                      key={n.name}
                      type="button"
                      onPointerDown={(e) => handleKeyPointerDown(e, n.idx)}
                      onPointerUp={(e) => handleKeyPointerUp(e, n.idx)}
                      onPointerCancel={(e) => handleKeyPointerUp(e, n.idx)}
                      onLostPointerCapture={(e) => handleKeyPointerUp(e, n.idx)}
                      className={`flex-1 h-full border border-light-outline-variant rounded-b-[10px] flex flex-col items-center justify-end pb-3 gap-0.5 transition-colors duration-75 cursor-pointer touch-none ${
                        isPressed
                          ? 'bg-light-primary-container text-light-on-primary-container'
                          : 'bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low'
                      }`}
                    >
                      {badge && (
                        <span
                          className={`font-mono text-[10px] font-semibold mb-1 px-1.5 py-0.5 rounded-[4px] leading-none ${
                            isPressed
                              ? 'bg-light-primary text-light-on-primary'
                              : 'bg-light-surface-container text-light-on-surface-variant'
                          }`}
                        >
                          {badge}
                        </span>
                      )}
                      <span className="font-mono text-[11px] font-medium">{n.name}</span>
                      <span
                        className={`text-[10px] whitespace-nowrap ${
                          isPressed ? 'opacity-90' : 'text-light-on-surface-variant'
                        }`}
                      >
                        {n.swara}
                      </span>
                    </button>
                  );
                })}

                {blackNotes.map((n) => {
                  const pos = BLACK_KEY_POSITIONS[n.name] ?? 1;
                  const isPressed = activeKeys.has(n.idx);
                  const badge = midiToKeyBadge[n.idx];
                  return (
                    <button
                      key={n.name}
                      type="button"
                      onPointerDown={(e) => handleKeyPointerDown(e, n.idx)}
                      onPointerUp={(e) => handleKeyPointerUp(e, n.idx)}
                      onPointerCancel={(e) => handleKeyPointerUp(e, n.idx)}
                      onLostPointerCapture={(e) => handleKeyPointerUp(e, n.idx)}
                      style={{ left: `calc(${(pos / 21) * 100}% - 15px)` }}
                      className={`absolute top-0 w-[30px] h-32 md:h-36 rounded-b-[8px] z-10 flex flex-col items-center justify-end pb-2 gap-1 transition-colors duration-75 cursor-pointer touch-none ${
                        isPressed
                          ? 'bg-light-primary text-light-on-primary'
                          : 'bg-light-on-surface text-light-surface hover:bg-light-primary'
                      }`}
                    >
                      {badge && (
                        <span className="font-mono text-[9px] font-semibold leading-none opacity-80">
                          {badge}
                        </span>
                      )}
                      <span className="font-mono text-[9px] font-medium">
                        {n.name.replace('#', '♯')}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>
        )}
      </main>

      <BottomTanpuraBar variant="status" containerClass="max-w-4xl" />
    </div>
  );
};
