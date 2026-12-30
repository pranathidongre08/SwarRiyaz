import React, { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Volume2 } from 'lucide-react';
import { audioEngine } from '../audio/audioEngine';
import { useApp } from '../context/AppContext';
import { SCALE_FREQS, SCALE_KEYS, ScaleKey, SWARAS } from '../data/musicData';
import { TopBar } from './TopBar';
import { BottomTanpuraBar } from './BottomTanpuraBar';

type PitchStatus = 'idle' | 'perfect' | 'flat' | 'sharp' | 'error';

export const SwaraTrainerView: React.FC = () => {
  const { tanpura, updateTanpura } = useApp();
  const [selectedSemi, setSelectedSemi] = useState(0);
  const [micActive, setMicActive] = useState(false);
  const [pitchStatus, setPitchStatus] = useState<PitchStatus>('idle');
  const [verdict, setVerdict] = useState('Tap Mic to sing');
  const [centsText, setCentsText] = useState('0 ¢ • Waiting for voice');
  const [centsValue, setCentsValue] = useState(0);
  const [detectedHz, setDetectedHz] = useState('-- Hz');
  const [detectedSemi, setDetectedSemi] = useState<number | null>(null);

  const micStreamRef = useRef<MediaStream | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const rafRef = useRef<number | null>(null);
  const activeRef = useRef(false);
  const targetFreqRef = useRef(audioEngine.getBaseFrequency(tanpura.scale, 0));
  const selectedSemiRef = useRef(selectedSemi);
  const scaleRef = useRef(tanpura.scale);

  const selectedSwara = SWARAS[selectedSemi] ?? SWARAS[0];
  const targetFreq = audioEngine.getBaseFrequency(tanpura.scale, selectedSemi);

  useEffect(() => {
    targetFreqRef.current = targetFreq;
    selectedSemiRef.current = selectedSemi;
    scaleRef.current = tanpura.scale;
  }, [targetFreq, selectedSemi, tanpura.scale]);

  const stopMic = () => {
    activeRef.current = false;
    setMicActive(false);
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach((track) => track.stop());
      micStreamRef.current = null;
    }
    analyserRef.current = null;
    setDetectedSemi(null);
  };

  useEffect(() => {
    return () => stopMic();
  }, []);

  const listenLoop = () => {
    if (!activeRef.current || !analyserRef.current) return;
    const analyser = analyserRef.current;
    const buf = new Float32Array(analyser.fftSize);
    analyser.getFloatTimeDomainData(buf);
    const freq = audioEngine.autoCorrelate(buf, audioEngine.getSampleRate());
    if (freq > 60 && freq < 1100) {
      const target = targetFreqRef.current;
      const targetSemi = selectedSemiRef.current;
      const targetSwara = SWARAS[targetSemi] ?? SWARAS[0];
      const detected = audioEngine.detectSwaraFromFreq(freq, scaleRef.current);

      let normalized = freq;
      while (normalized < target * 0.707) normalized *= 2;
      while (normalized > target * 1.414) normalized /= 2;
      const cents = Math.round(1200 * Math.log2(normalized / target));

      setDetectedHz(`${freq.toFixed(1)} Hz`);
      setDetectedSemi(detected.semi);
      setCentsValue(Math.max(-50, Math.min(50, cents)));

      if (detected.semi === targetSemi && Math.abs(cents) <= 15) {
        setPitchStatus('perfect');
        setVerdict('Perfect!');
        setCentsText(`${cents >= 0 ? '+' : ''}${cents} ¢ • In Tune`);
      } else if (detected.semi === targetSemi) {
        setPitchStatus(cents < 0 ? 'flat' : 'sharp');
        setVerdict(cents < 0 ? 'Slightly Flat (Low)' : 'Slightly Sharp (High)');
        setCentsText(`${cents >= 0 ? '+' : ''}${cents} ¢ difference`);
      } else {
        setPitchStatus(cents < 0 ? 'flat' : 'sharp');
        setVerdict(`You're singing ${detected.swara.dev} (${detected.swara.eng})`);
        const hint = cents < 0 ? 'Go higher' : 'Go lower';
        setCentsText(`Target: ${targetSwara.dev} ${targetSwara.eng} • ${hint}`);
      }
    }
    rafRef.current = requestAnimationFrame(listenLoop);
  };

  const toggleMic = async () => {
    if (micActive) {
      stopMic();
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      micStreamRef.current = stream;
      analyserRef.current = audioEngine.createMicAnalyser(stream);
      activeRef.current = true;
      setMicActive(true);
      setPitchStatus('idle');
      setVerdict('Listening...');
      setCentsText('Sing the selected Swara steadily');
      listenLoop();
    } catch {
      setPitchStatus('error');
      setVerdict('Microphone permission needed');
      setCentsText('Allow mic access in browser to detect pitch');
    }
  };

  const handleSelectSwara = (semi: number) => {
    setSelectedSemi(semi);
    const freq = audioEngine.getBaseFrequency(tanpura.scale, semi);
    audioEngine.playSwaraTone(freq);
  };

  const bannerClasses =
    pitchStatus === 'perfect'
      ? 'bg-success-container border-success text-on-success-container'
      : pitchStatus === 'flat' || pitchStatus === 'sharp' || pitchStatus === 'error'
      ? 'bg-light-error-container border-light-error text-light-on-error-container'
      : 'bg-light-surface-container-low border-light-outline-variant text-light-on-surface';

  const needlePercent = 50 + (centsValue / 50) * 48;

  return (
    <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface pb-24">
      <TopBar
        mode="contextual"
        title="Swara Trainer"
        subtitle="स्वर अभ्यास • 12 Swaras"
        containerClass="max-w-4xl"
      />

      <main className="flex-1 w-full max-w-4xl mx-auto px-gutter-md py-gutter-md md:py-gutter-lg flex flex-col gap-gutter-md">
        {/* Scale / Shruti Selector */}
        <section className="rounded-[20px] bg-light-surface-container-low border border-light-outline-variant p-gutter-md flex items-center justify-between gap-gutter-md">
          <div className="flex flex-col">
            <span className="text-[14px] font-semibold text-light-on-surface">
              Scale / Shruti
            </span>
            <span className="text-[12px] text-light-on-surface-variant">
              Select your base Sa
            </span>
          </div>
          <select
            aria-label="Select Shruti Scale"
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
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-md items-start">
          {/* Selected Swara & Live Mic Pitch Feedback Card */}
          <section className="lg:col-span-5 rounded-[24px] bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
            <div className="flex items-center justify-between gap-gutter-sm">
              <div className="flex flex-col gap-1">
                <span className="text-[12px] font-medium text-light-on-surface-variant">
                  Selected Swara
                </span>
                <div className="font-headline text-[28px] font-bold text-light-on-surface leading-tight">
                  {selectedSwara.dev} • {selectedSwara.eng}
                </div>
                <span className="font-mono text-[13px] font-medium text-light-primary tabular-nums">
                  {targetFreq.toFixed(2)} Hz
                </span>
              </div>

              <button
                type="button"
                onClick={() => audioEngine.playSwaraTone(targetFreq)}
                className="inline-flex items-center justify-center gap-1.5 min-h-[46px] px-4 rounded-full bg-light-surface-container-high text-light-on-surface text-[14px] font-semibold hover:bg-light-surface-container-highest transition-colors duration-150 cursor-pointer shrink-0"
              >
                <Volume2 className="w-4 h-4" aria-hidden="true" />
                <span>Play</span>
              </button>
            </div>

            {/* Pitch Accuracy Banner */}
            <div className={`rounded-[16px] border p-gutter-md flex flex-col gap-3 ${bannerClasses}`}>
              <div className="flex items-center justify-between gap-gutter-sm">
                <div className="flex flex-col gap-0.5">
                  <span className="text-[16px] font-semibold">{verdict}</span>
                  <span className="font-mono text-[12px] tabular-nums opacity-90">
                    {centsText}
                  </span>
                </div>
                <span className="font-mono text-[12px] font-semibold tabular-nums px-2.5 py-1 rounded-full bg-light-surface-container-lowest/70 text-light-on-surface">
                  {detectedHz}
                </span>
              </div>

              {/* Subtle Tuning Bar */}
              <div className="relative h-2 rounded-full bg-light-outline-variant/50 overflow-hidden">
                <div className="absolute left-1/2 top-0 bottom-0 w-0.5 -translate-x-1/2 bg-light-on-surface/40" />
                <div
                  style={{ left: `${needlePercent}%` }}
                  className={`absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-full border-2 border-white transition-[left] duration-100 ${
                    pitchStatus === 'perfect'
                      ? 'bg-success'
                      : pitchStatus === 'flat' || pitchStatus === 'sharp'
                      ? 'bg-light-error'
                      : 'bg-light-primary'
                  }`}
                />
              </div>
            </div>

            <button
              type="button"
              onClick={toggleMic}
              className={`w-full inline-flex items-center justify-center gap-2 min-h-[52px] px-6 rounded-full text-[14px] font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary cursor-pointer ${
                micActive
                  ? 'bg-light-primary-container text-light-on-primary'
                  : 'bg-light-primary text-light-on-primary hover:bg-light-primary-container'
              }`}
            >
              {micActive ? (
                <MicOff className="w-5 h-5" aria-hidden="true" />
              ) : (
                <Mic className="w-5 h-5" aria-hidden="true" />
              )}
              <span>{micActive ? 'Listening... Tap to Stop' : 'Activate Mic & Listen'}</span>
            </button>
          </section>

          {/* 12 Swaras Grid */}
          <section className="lg:col-span-7 flex flex-col gap-gutter-sm">
            <h2 className="font-headline text-[22px] font-semibold text-light-on-surface">
              All 12 Swaras
            </h2>
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-gutter-sm">
              {SWARAS.map((s) => {
                const active = s.semi === selectedSemi;
                const isWrongSung = !active && micActive && detectedSemi === s.semi;
                return (
                  <button
                    key={s.semi}
                    type="button"
                    onClick={() => handleSelectSwara(s.semi)}
                    className={`min-h-[78px] p-3 rounded-[16px] flex flex-col items-center justify-center gap-1 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary cursor-pointer ${
                      active
                        ? 'bg-light-primary text-light-on-primary'
                        : isWrongSung
                        ? 'bg-light-error-container border-2 border-light-error text-light-on-error-container'
                        : 'bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container-low'
                    }`}
                  >
                    <span className="font-headline text-[20px] font-semibold leading-none">
                      {s.dev}
                    </span>
                    <span
                      className={`text-[12px] font-medium ${
                        active
                          ? 'text-light-on-primary/90'
                          : isWrongSung
                          ? 'text-light-on-error-container/90'
                          : 'text-light-on-surface-variant'
                      }`}
                    >
                      {s.eng}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        </div>
      </main>

      <BottomTanpuraBar variant="controls" containerClass="max-w-4xl" />
    </div>
  );
};
