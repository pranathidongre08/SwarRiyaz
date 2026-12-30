import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import { audioEngine } from '../audio/audioEngine';
import { auth, googleProvider, sanitizeAvatarUrl } from '../firebase';
import {
  clearCloudPracticeHistory,
  createCloudGameAttempt,
  createCloudPracticeHistory,
  createUserProfileDoc,
  deleteCloudGameAttempt,
  loadUserCloudData,
  syncCloudGameStats,
  syncCloudPracticeSeconds,
  updateCloudAudioPrefs,
  updateCloudProfileFields,
} from '../services/firestoreService';
import { ScaleKey, TanpuraStyle, TaalId, TablaSoundId } from '../data/musicData';

export type AppView = 'home' | 'login' | 'tools' | 'trainer' | 'raags' | 'sensor';

export interface PracticeHistoryItem {
  id: string;
  title: string;
  result: string;
  when: string;
  positive: boolean;
}

export interface GameAttempt {
  id: string;
  date: string;
  swara: string;
  result: string;
  score: string;
  perfect: boolean;
}

interface TanpuraState {
  playing: boolean;
  scale: ScaleKey;
  swaraOffset: number;
  style: TanpuraStyle;
  volume: number;
  speed: number;
  tone: number;
}

interface TablaState {
  taal: TaalId;
  sound: TablaSoundId;
  bpm: number;
  volume: number;
}

export function formatPracticeDuration(totalSeconds: number): string {
  const sec = Math.max(0, Math.floor(totalSeconds));
  if (sec === 0) return '0 min';
  if (sec < 60) return `${sec} sec`;
  const mins = Math.floor(sec / 60);
  const remSec = sec % 60;
  if (mins < 60) {
    return remSec > 0 && mins < 10 ? `${mins}m ${remSec}s` : `${mins} min`;
  }
  const hrs = Math.floor(mins / 60);
  const remMins = mins % 60;
  return `${hrs}h ${String(remMins).padStart(2, '0')}m`;
}

function nowStamp(): string {
  return `Today, ${new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`;
}

interface GoogleSignInResult {
  name: string;
  email: string;
  avatarUrl: string;
  hasExistingProfile: boolean;
}

interface AppContextValue {
  view: AppView;
  navigate: (next: AppView) => void;
  authReady: boolean;
  cloudSynced: boolean;
  isAuthenticated: boolean;
  signInWithGoogle: () => Promise<GoogleSignInResult>;
  logout: () => void;
  userName: string;
  userContact: string;
  userAvatar: string | null;
  saveProfile: (name: string, contact: string, avatar?: string | null) => void;
  practiceSeconds: number;
  practiceMinutes: number;
  addPracticeSeconds: (delta: number) => void;
  addPracticeMinutes: (delta: number) => void;
  practiceHistory: PracticeHistoryItem[];
  addPracticeHistory: (title: string, result: string, positive?: boolean) => void;
  clearPracticeHistory: () => void;
  gameAttempts: GameAttempt[];
  addGameAttempt: (attempt: Omit<GameAttempt, 'id'>) => void;
  deleteGameAttempt: (id: string) => void;
  gameStats: { score: number; streak: number; attempts: number; hits: number };
  recordGameResult: (perfect: boolean) => void;
  tanpura: TanpuraState;
  toggleTanpura: () => void;
  updateTanpura: (patch: Partial<TanpuraState>) => void;
  tabla: TablaState;
  updateTabla: (patch: Partial<TablaState>) => void;
  defaultScale: ScaleKey;
  setDefaultScale: (scale: ScaleKey) => void;
  defaultBpm: number;
  setDefaultBpm: (bpm: number) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

// One-time cleanup so old seeded demo stats (e.g., 148m / Aarav Deshmukh) are wiped cleanly
function runCleanDataMigration() {
  try {
    if (localStorage.getItem('swar_data_version') !== 'v2') {
      localStorage.removeItem('swar_practice_minutes');
      localStorage.removeItem('swar_practice_seconds');
      localStorage.removeItem('swar_practice_history');
      localStorage.removeItem('swar_game_attempts');
      localStorage.removeItem('swar_game_stats');
      if (localStorage.getItem('swar_user_name') === 'Aarav Deshmukh') {
        localStorage.removeItem('swar_user_name');
        localStorage.removeItem('swar_logged_in');
      }
      const contact = localStorage.getItem('swar_user_contact');
      if (contact === '+91 98204 51120' || contact === 'aarav@swarriyaz.in') {
        localStorage.removeItem('swar_user_contact');
      }
      localStorage.setItem('swar_data_version', 'v2');
    }
  } catch {
    // ignore storage errors
  }
}

runCleanDataMigration();

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function readString(key: string, fallback: string): string {
  try {
    return localStorage.getItem(key) || fallback;
  } catch {
    return fallback;
  }
}

function readCleanUserName(): string {
  try {
    const val = localStorage.getItem('swar_user_name') || '';
    if (val === 'Aarav Deshmukh') {
      localStorage.removeItem('swar_user_name');
      localStorage.removeItem('swar_logged_in');
      return '';
    }
    return val;
  } catch {
    return '';
  }
}

function readCleanUserContact(): string {
  try {
    const val = localStorage.getItem('swar_user_contact') || '';
    if (val === '+91 98204 51120' || val === 'aarav@swarriyaz.in') {
      localStorage.removeItem('swar_user_contact');
      return '';
    }
    return val;
  } catch {
    return '';
  }
}

function readInitialAuth(): boolean {
  try {
    const savedName = readCleanUserName();
    return localStorage.getItem('swar_logged_in') === 'true' && savedName.trim().length > 0;
  } catch {
    return false;
  }
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [cloudSynced, setCloudSynced] = useState(false);

  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => readInitialAuth());
  const [view, setView] = useState<AppView>(() => (readInitialAuth() ? 'home' : 'login'));
  const [userName, setUserName] = useState<string>(() => readCleanUserName());
  const [userContact, setUserContact] = useState<string>(() => readCleanUserContact());
  const [userAvatar, setUserAvatar] = useState<string | null>(() => {
    try {
      return localStorage.getItem('swar_user_avatar');
    } catch {
      return null;
    }
  });
  const [practiceSeconds, setPracticeSeconds] = useState<number>(() =>
    readStorage('swar_practice_seconds', 0)
  );
  const practiceSecondsRef = useRef(practiceSeconds);
  practiceSecondsRef.current = practiceSeconds;

  const lastSyncedSecondsRef = useRef<number>(practiceSeconds);
  const cloudUidRef = useRef<string | null>(null);
  const tanpuraSessionStartRef = useRef<number | null>(null);
  const prefsSaveTimerRef = useRef<number | null>(null);
  const practiceMinutes = Math.floor(practiceSeconds / 60);

  const [practiceHistory, setPracticeHistory] = useState<PracticeHistoryItem[]>(() =>
    readStorage('swar_practice_history', [])
  );
  const [gameAttempts, setGameAttempts] = useState<GameAttempt[]>(() =>
    readStorage('swar_game_attempts', [])
  );
  const [gameStats, setGameStats] = useState<{ score: number; streak: number; attempts: number; hits: number }>(() =>
    readStorage('swar_game_stats', { score: 0, streak: 0, attempts: 0, hits: 0 })
  );

  const [defaultScale, setDefaultScaleState] = useState<ScaleKey>(() =>
    readString('swar_default_scale', 'C#3') as ScaleKey
  );
  const [defaultBpm, setDefaultBpmState] = useState<number>(() =>
    readStorage('swar_default_bpm', 96)
  );

  const [tanpura, setTanpura] = useState<TanpuraState>(() => ({
    playing: false,
    scale: readString('swar_default_scale', 'C#3') as ScaleKey,
    swaraOffset: 0,
    style: 'Pa',
    volume: 75,
    speed: 100,
    tone: 1500,
  }));

  const [tabla, setTabla] = useState<TablaState>(() => ({
    taal: 'teental',
    sound: 'concert',
    bpm: readStorage('swar_default_bpm', 96),
    volume: 80,
  }));

  const hydrateFromCloud = useCallback(async (user: User): Promise<boolean> => {
    if (!user.emailVerified) return false;
    const data = await loadUserCloudData(user.uid);
    cloudUidRef.current = user.uid;

    if (data.profile) {
      const p = data.profile;
      setUserName(p.displayName);
      setUserContact(p.contact || p.email);
      if (p.avatarUrl) setUserAvatar(p.avatarUrl);
      setPracticeSeconds(p.practiceSeconds);
      practiceSecondsRef.current = p.practiceSeconds;
      lastSyncedSecondsRef.current = p.practiceSeconds;
      setDefaultScaleState(p.defaultScale);
      setDefaultBpmState(p.defaultBpm);
      setTanpura((prev) => ({
        ...prev,
        scale: p.defaultScale,
        style: p.tanpuraStyle,
        volume: p.tanpuraVolume,
        speed: p.tanpuraSpeed,
        tone: p.tanpuraTone,
      }));
      setTabla((prev) => ({ ...prev, bpm: p.defaultBpm }));
      setGameStats({
        score: p.gameScore,
        streak: p.gameStreak,
        attempts: p.gameAttemptsCount,
        hits: p.gameHitsCount,
      });
      setPracticeHistory(
        data.practiceHistory.map(({ id, title, result, when, positive }) => ({
          id,
          title,
          result,
          when,
          positive,
        }))
      );
      setGameAttempts(
        data.gameAttempts.map(({ id, date, swara, result, score, perfect }) => ({
          id,
          date,
          swara,
          result,
          score,
          perfect,
        }))
      );
      setIsAuthenticated(true);
      setCloudSynced(true);
      try {
        localStorage.setItem('swar_user_name', p.displayName);
        localStorage.setItem('swar_user_contact', p.contact || p.email);
        localStorage.setItem('swar_logged_in', 'true');
        localStorage.setItem('swar_practice_seconds', JSON.stringify(p.practiceSeconds));
        localStorage.setItem('swar_default_scale', p.defaultScale);
        localStorage.setItem('swar_default_bpm', JSON.stringify(p.defaultBpm));
        localStorage.setItem(
          'swar_practice_history',
          JSON.stringify(
            data.practiceHistory.map(({ id, title, result, when, positive }) => ({
              id,
              title,
              result,
              when,
              positive,
            }))
          )
        );
      } catch {
        // ignore storage errors
      }
      return true;
    }

    // First-time cloud user: create profile document with current local settings/progress
    const initialName = (readCleanUserName() || user.displayName || 'Musician').trim().slice(0, 80);
    const initialEmail = (user.email || '').trim().slice(0, 160);
    const initialContact = (readCleanUserContact() || initialEmail).trim().slice(0, 120);
    const initialAvatar = sanitizeAvatarUrl(user.photoURL);

    await createUserProfileDoc({
      uid: user.uid,
      displayName: initialName,
      email: initialEmail,
      contact: initialContact,
      avatarUrl: initialAvatar,
      defaultScale,
      defaultBpm,
      tanpuraStyle: tanpura.style,
      tanpuraVolume: tanpura.volume,
      tanpuraSpeed: tanpura.speed,
      tanpuraTone: tanpura.tone,
      practiceSeconds: practiceSecondsRef.current,
      gameScore: gameStats.score,
      gameStreak: gameStats.streak,
      gameAttemptsCount: gameStats.attempts,
      gameHitsCount: gameStats.hits,
    });
    lastSyncedSecondsRef.current = practiceSecondsRef.current;
    setUserName(initialName);
    setUserContact(initialContact);
    if (initialAvatar) setUserAvatar(initialAvatar);
    setIsAuthenticated(true);
    setCloudSynced(true);
    try {
      localStorage.setItem('swar_user_name', initialName);
      localStorage.setItem('swar_user_contact', initialContact);
      localStorage.setItem('swar_logged_in', 'true');
      if (initialAvatar) localStorage.setItem('swar_user_avatar', initialAvatar);
    } catch {
      // ignore storage errors
    }
    return false;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Auth Readiness Gate
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user && user.emailVerified) {
        try {
          await hydrateFromCloud(user);
        } catch (err) {
          console.error('Failed to sync profile from Firestore:', err);
          setCloudSynced(false);
        }
      } else {
        cloudUidRef.current = null;
        setCloudSynced(false);
      }
      setAuthReady(true);
    });
    return unsub;
  }, [hydrateFromCloud]);

  const flushPracticeSeconds = useCallback(() => {
    const uid = cloudUidRef.current;
    if (!uid) return;
    const current = practiceSecondsRef.current;
    if (current === lastSyncedSecondsRef.current) return;
    lastSyncedSecondsRef.current = current;
    void syncCloudPracticeSeconds(uid, current);
  }, []);

  // Periodically flush practice seconds to Firestore (every 30s) & on tab hide/unload
  useEffect(() => {
    if (!cloudSynced) return;
    const intervalId = window.setInterval(() => {
      flushPracticeSeconds();
    }, 30000);
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flushPracticeSeconds();
    };
    const onBeforeUnload = () => flushPracticeSeconds();
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('beforeunload', onBeforeUnload);
    };
  }, [cloudSynced, flushPracticeSeconds]);

  const scheduleAudioPrefsSync = useCallback(
    (nextPrefs: {
      defaultScale: ScaleKey;
      defaultBpm: number;
      tanpuraStyle: TanpuraStyle;
      tanpuraVolume: number;
      tanpuraSpeed: number;
      tanpuraTone: number;
    }) => {
      const uid = cloudUidRef.current;
      if (!uid) return;
      if (prefsSaveTimerRef.current !== null) {
        window.clearTimeout(prefsSaveTimerRef.current);
      }
      prefsSaveTimerRef.current = window.setTimeout(() => {
        prefsSaveTimerRef.current = null;
        void updateCloudAudioPrefs(uid, nextPrefs);
      }, 1200);
    },
    []
  );

  const addPracticeSeconds = useCallback((delta: number) => {
    if (delta <= 0) return;
    setPracticeSeconds((prev) => {
      const next = (Number(prev) || 0) + delta;
      practiceSecondsRef.current = next;
      try {
        localStorage.setItem('swar_practice_seconds', JSON.stringify(next));
      } catch {
        // ignore storage quota
      }
      return next;
    });
  }, []);

  const lastInteractionRef = useRef<number>(Date.now());

  useEffect(() => {
    const bump = () => {
      lastInteractionRef.current = Date.now();
    };
    const events = ['pointerdown', 'keydown', 'touchstart', 'input', 'change'];
    events.forEach((evt) => window.addEventListener(evt, bump, { passive: true }));
    return () => {
      events.forEach((evt) => window.removeEventListener(evt, bump));
    };
  }, []);

  useEffect(() => {
    lastInteractionRef.current = Date.now();
  }, [view]);

  // Single source of truth: count real practice seconds while audio plays
  // OR while actively practicing inside any Riyaz screen (visible & active within 2 min)
  useEffect(() => {
    if (!isAuthenticated) return;
    const isPracticeView = view === 'tools' || view === 'trainer' || view === 'raags' || view === 'sensor';
    const IDLE_CUTOFF_MS = 2 * 60 * 1000;

    const id = window.setInterval(() => {
      if (tanpura.playing || audioEngine.isAudioActive()) {
        addPracticeSeconds(1);
        return;
      }
      if (
        document.visibilityState === 'visible' &&
        isPracticeView &&
        Date.now() - lastInteractionRef.current < IDLE_CUTOFF_MS
      ) {
        addPracticeSeconds(1);
      }
    }, 1000);

    return () => window.clearInterval(id);
  }, [isAuthenticated, view, tanpura.playing, addPracticeSeconds]);

  const navigate = useCallback((next: AppView) => {
    audioEngine.stopRaagPlayback();
    flushPracticeSeconds();
    if (!isAuthenticated && next !== 'login') {
      setView('login');
      return;
    }
    setView(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [isAuthenticated, flushPracticeSeconds]);

  const signInWithGoogle = useCallback(async (): Promise<GoogleSignInResult> => {
    const cred = await signInWithPopup(auth, googleProvider);
    const user = cred.user;
    const hasExistingProfile = await hydrateFromCloud(user);
    return {
      name: (user.displayName || '').trim(),
      email: (user.email || '').trim(),
      avatarUrl: sanitizeAvatarUrl(user.photoURL),
      hasExistingProfile,
    };
  }, [hydrateFromCloud]);

  const saveProfile = useCallback((name: string, contact: string, avatar?: string | null) => {
    const cleanName = name.trim();
    const cleanContact = contact.trim();
    if (!cleanName) return;
    setUserName(cleanName);
    setUserContact(cleanContact);
    setIsAuthenticated(true);
    try {
      localStorage.setItem('swar_user_name', cleanName);
      localStorage.setItem('swar_user_contact', cleanContact);
      localStorage.setItem('swar_logged_in', 'true');
      if (avatar !== undefined) {
        setUserAvatar(avatar);
        if (avatar) localStorage.setItem('swar_user_avatar', avatar);
        else localStorage.removeItem('swar_user_avatar');
      }
    } catch {
      // ignore storage errors
    }

    const uid = cloudUidRef.current;
    if (uid && firebaseUser) {
      const safeAvatar = sanitizeAvatarUrl(avatar !== undefined ? avatar : userAvatar);
      void updateCloudProfileFields(uid, {
        displayName: cleanName,
        email: (firebaseUser.email || '').trim(),
        contact: cleanContact,
        avatarUrl: safeAvatar,
      });
    }
  }, [firebaseUser, userAvatar]);

  const logout = useCallback(() => {
    flushPracticeSeconds();
    audioEngine.stopTanpura();
    audioEngine.stopAllKeyboardNotes();
    audioEngine.stopRaagPlayback();
    setTanpura((prev) => ({ ...prev, playing: false }));
    setIsAuthenticated(false);
    setCloudSynced(false);
    cloudUidRef.current = null;
    if (auth.currentUser) {
      void signOut(auth);
    }
    try {
      localStorage.removeItem('swar_logged_in');
    } catch {
      // ignore
    }
    setView('login');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [flushPracticeSeconds]);

  const addPracticeMinutes = useCallback((delta: number) => {
    addPracticeSeconds(delta * 60);
  }, [addPracticeSeconds]);

  const addPracticeHistory = useCallback((title: string, result: string, positive = true) => {
    const id = `h-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const when = nowStamp();
    const item: PracticeHistoryItem = { id, title, result, when, positive };
    setPracticeHistory((prev) => {
      const next = [item, ...prev].slice(0, 20);
      try {
        localStorage.setItem('swar_practice_history', JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
    const uid = cloudUidRef.current;
    if (uid) {
      void createCloudPracticeHistory(uid, id, { title, result, whenLabel: when, positive });
    }
  }, []);

  const clearPracticeHistory = useCallback(() => {
    setPracticeHistory([]);
    try {
      localStorage.removeItem('swar_practice_history');
    } catch {
      // ignore
    }
    const uid = cloudUidRef.current;
    if (uid) {
      void clearCloudPracticeHistory(uid);
    }
  }, []);

  const addGameAttempt = useCallback((attempt: Omit<GameAttempt, 'id'>) => {
    const id = `g-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const entry: GameAttempt = { ...attempt, id };
    setGameAttempts((prev) => {
      const next = [entry, ...prev].slice(0, 20);
      try {
        localStorage.setItem('swar_game_attempts', JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
    const uid = cloudUidRef.current;
    if (uid) {
      void createCloudGameAttempt(uid, id, {
        dateLabel: attempt.date,
        swara: attempt.swara,
        result: attempt.result,
        score: attempt.score,
        perfect: attempt.perfect,
      });
    }
  }, []);

  const deleteGameAttempt = useCallback((id: string) => {
    setGameAttempts((prev) => {
      const next = prev.filter((item) => item.id !== id);
      try {
        localStorage.setItem('swar_game_attempts', JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
    const uid = cloudUidRef.current;
    if (uid) {
      void deleteCloudGameAttempt(uid, id);
    }
  }, []);

  const recordGameResult = useCallback((perfect: boolean) => {
    setGameStats((prev) => {
      const next = {
        score: perfect ? prev.score + 20 : prev.score,
        streak: perfect ? prev.streak + 1 : 0,
        attempts: prev.attempts + 1,
        hits: perfect ? prev.hits + 1 : prev.hits,
      };
      try {
        localStorage.setItem('swar_game_stats', JSON.stringify(next));
      } catch {
        // ignore
      }
      const uid = cloudUidRef.current;
      if (uid) {
        void syncCloudGameStats(uid, next);
      }
      return next;
    });
  }, []);

  const toggleTanpura = useCallback(() => {
    setTanpura((prev) => {
      const nextPlaying = !prev.playing;
      if (nextPlaying) {
        tanpuraSessionStartRef.current = Date.now();
        audioEngine.startTanpura({
          scale: prev.scale,
          swaraOffset: prev.swaraOffset,
          style: prev.style,
          volume: prev.volume,
          speed: prev.speed,
          tone: prev.tone,
        });
      } else {
        audioEngine.stopTanpura();
        flushPracticeSeconds();
        if (tanpuraSessionStartRef.current !== null) {
          const elapsedSec = Math.floor((Date.now() - tanpuraSessionStartRef.current) / 1000);
          tanpuraSessionStartRef.current = null;
          if (elapsedSec >= 10) {
            addPracticeHistory(`Tanpura Riyaz • ${prev.scale}`, formatPracticeDuration(elapsedSec), true);
          }
        }
      }
      return { ...prev, playing: nextPlaying };
    });
  }, [addPracticeHistory, flushPracticeSeconds]);

  const updateTanpura = useCallback((patch: Partial<TanpuraState>) => {
    setTanpura((prev) => {
      const next = { ...prev, ...patch };
      audioEngine.updateTanpuraParams({
        scale: next.scale,
        swaraOffset: next.swaraOffset,
        style: next.style,
        volume: next.volume,
        speed: next.speed,
        tone: next.tone,
      });
      scheduleAudioPrefsSync({
        defaultScale: next.scale,
        defaultBpm,
        tanpuraStyle: next.style,
        tanpuraVolume: next.volume,
        tanpuraSpeed: next.speed,
        tanpuraTone: next.tone,
      });
      return next;
    });
  }, [defaultBpm, scheduleAudioPrefsSync]);

  const updateTabla = useCallback((patch: Partial<TablaState>) => {
    setTabla((prev) => ({ ...prev, ...patch }));
  }, []);

  const setDefaultScale = useCallback((scale: ScaleKey) => {
    setDefaultScaleState(scale);
    updateTanpura({ scale });
    try {
      localStorage.setItem('swar_default_scale', scale);
    } catch {
      // ignore
    }
  }, [updateTanpura]);

  const setDefaultBpm = useCallback((bpm: number) => {
    const safe = Math.min(200, Math.max(40, Math.round(bpm)));
    setDefaultBpmState(safe);
    updateTabla({ bpm: safe });
    try {
      localStorage.setItem('swar_default_bpm', JSON.stringify(safe));
    } catch {
      // ignore
    }
    scheduleAudioPrefsSync({
      defaultScale,
      defaultBpm: safe,
      tanpuraStyle: tanpura.style,
      tanpuraVolume: tanpura.volume,
      tanpuraSpeed: tanpura.speed,
      tanpuraTone: tanpura.tone,
    });
  }, [updateTabla, defaultScale, tanpura.style, tanpura.volume, tanpura.speed, tanpura.tone, scheduleAudioPrefsSync]);

  return (
    <AppContext.Provider
      value={{
        view,
        navigate,
        authReady,
        cloudSynced,
        isAuthenticated,
        signInWithGoogle,
        logout,
        userName,
        userContact,
        userAvatar,
        saveProfile,
        practiceSeconds,
        practiceMinutes,
        addPracticeSeconds,
        addPracticeMinutes,
        practiceHistory,
        addPracticeHistory,
        clearPracticeHistory,
        gameAttempts,
        addGameAttempt,
        deleteGameAttempt,
        gameStats,
        recordGameResult,
        tanpura,
        toggleTanpura,
        updateTanpura,
        tabla,
        updateTabla,
        defaultScale,
        setDefaultScale,
        defaultBpm,
        setDefaultBpm,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
