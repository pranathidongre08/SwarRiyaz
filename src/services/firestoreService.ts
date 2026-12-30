import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  clampInt,
  db,
  handleFirestoreError,
  OperationType,
  sanitizeAvatarUrl,
  sanitizeScale,
  sanitizeString,
} from '../firebase';
import { ScaleKey, TanpuraStyle } from '../data/musicData';

export interface CloudUserProfile {
  uid: string;
  displayName: string;
  email: string;
  contact: string;
  avatarUrl: string;
  defaultScale: ScaleKey;
  defaultBpm: number;
  tanpuraStyle: TanpuraStyle;
  tanpuraVolume: number;
  tanpuraSpeed: number;
  tanpuraTone: number;
  practiceSeconds: number;
  gameScore: number;
  gameStreak: number;
  gameAttemptsCount: number;
  gameHitsCount: number;
}

export interface CloudPracticeHistoryEntry {
  id: string;
  title: string;
  result: string;
  when: string;
  positive: boolean;
  createdAtMs: number;
}

export interface CloudGameAttemptEntry {
  id: string;
  date: string;
  swara: string;
  result: string;
  score: string;
  perfect: boolean;
  createdAtMs: number;
}

export interface LoadedCloudData {
  profile: CloudUserProfile | null;
  practiceHistory: CloudPracticeHistoryEntry[];
  gameAttempts: CloudGameAttemptEntry[];
}

function toMs(value: unknown): number {
  if (value instanceof Timestamp) return value.toMillis();
  return 0;
}

export async function loadUserCloudData(uid: string): Promise<LoadedCloudData> {
  const userPath = `users/${uid}`;
  let profile: CloudUserProfile | null = null;

  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (snap.exists()) {
      const d = snap.data();
      profile = {
        uid: String(d.uid ?? uid),
        displayName: sanitizeString(String(d.displayName ?? ''), 80, 'Musician'),
        email: sanitizeString(String(d.email ?? ''), 160, ''),
        contact: sanitizeString(String(d.contact ?? ''), 120, ''),
        avatarUrl: sanitizeAvatarUrl(typeof d.avatarUrl === 'string' ? d.avatarUrl : ''),
        defaultScale: sanitizeScale(String(d.defaultScale ?? 'C#3')),
        defaultBpm: clampInt(Number(d.defaultBpm ?? 96), 40, 200),
        tanpuraStyle: d.tanpuraStyle === 'Ma' ? 'Ma' : 'Pa',
        tanpuraVolume: clampInt(Number(d.tanpuraVolume ?? 75), 0, 100),
        tanpuraSpeed: clampInt(Number(d.tanpuraSpeed ?? 100), 50, 160),
        tanpuraTone: clampInt(Number(d.tanpuraTone ?? 1500), 400, 3200),
        practiceSeconds: clampInt(Number(d.practiceSeconds ?? 0), 0, 100000000),
        gameScore: clampInt(Number(d.gameScore ?? 0), 0, 10000000),
        gameStreak: clampInt(Number(d.gameStreak ?? 0), 0, 100000),
        gameAttemptsCount: clampInt(Number(d.gameAttemptsCount ?? 0), 0, 10000000),
        gameHitsCount: clampInt(Number(d.gameHitsCount ?? 0), 0, 10000000),
      };
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }

  let practiceHistory: CloudPracticeHistoryEntry[] = [];
  if (profile) {
    const historyPath = `users/${uid}/practiceHistory`;
    try {
      const q = query(
        collection(db, 'users', uid, 'practiceHistory'),
        where('ownerId', '==', uid),
        limit(50)
      );
      const snap = await getDocs(q);
      practiceHistory = snap.docs
        .map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            title: String(d.title ?? ''),
            result: String(d.result ?? ''),
            when: String(d.whenLabel ?? ''),
            positive: Boolean(d.positive),
            createdAtMs: toMs(d.createdAt),
          };
        })
        .sort((a, b) => b.createdAtMs - a.createdAtMs)
        .slice(0, 20);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, historyPath);
    }
  }

  let gameAttempts: CloudGameAttemptEntry[] = [];
  if (profile) {
    const attemptsPath = `users/${uid}/gameAttempts`;
    try {
      const q = query(
        collection(db, 'users', uid, 'gameAttempts'),
        where('ownerId', '==', uid),
        limit(50)
      );
      const snap = await getDocs(q);
      gameAttempts = snap.docs
        .map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            date: String(d.dateLabel ?? ''),
            swara: String(d.swara ?? ''),
            result: String(d.result ?? ''),
            score: String(d.score ?? ''),
            perfect: Boolean(d.perfect),
            createdAtMs: toMs(d.createdAt),
          };
        })
        .sort((a, b) => b.createdAtMs - a.createdAtMs)
        .slice(0, 20);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, attemptsPath);
    }
  }

  return { profile, practiceHistory, gameAttempts };
}

export async function createUserProfileDoc(profile: CloudUserProfile): Promise<void> {
  const path = `users/${profile.uid}`;
  try {
    await setDoc(doc(db, 'users', profile.uid), {
      uid: profile.uid,
      displayName: sanitizeString(profile.displayName, 80, 'Musician'),
      email: sanitizeString(profile.email, 160, ''),
      contact: sanitizeString(profile.contact, 120, ''),
      avatarUrl: sanitizeAvatarUrl(profile.avatarUrl),
      defaultScale: sanitizeScale(profile.defaultScale),
      defaultBpm: clampInt(profile.defaultBpm, 40, 200),
      tanpuraStyle: profile.tanpuraStyle === 'Ma' ? 'Ma' : 'Pa',
      tanpuraVolume: clampInt(profile.tanpuraVolume, 0, 100),
      tanpuraSpeed: clampInt(profile.tanpuraSpeed, 50, 160),
      tanpuraTone: clampInt(profile.tanpuraTone, 400, 3200),
      practiceSeconds: clampInt(profile.practiceSeconds, 0, 100000000),
      gameScore: clampInt(profile.gameScore, 0, 10000000),
      gameStreak: clampInt(profile.gameStreak, 0, 100000),
      gameAttemptsCount: clampInt(profile.gameAttemptsCount, 0, 10000000),
      gameHitsCount: clampInt(profile.gameHitsCount, 0, 10000000),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCloudProfileFields(
  uid: string,
  fields: { displayName: string; email: string; contact: string; avatarUrl: string }
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName: sanitizeString(fields.displayName, 80, 'Musician'),
      email: sanitizeString(fields.email, 160, ''),
      contact: sanitizeString(fields.contact, 120, ''),
      avatarUrl: sanitizeAvatarUrl(fields.avatarUrl),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateCloudAudioPrefs(
  uid: string,
  prefs: {
    defaultScale: ScaleKey;
    defaultBpm: number;
    tanpuraStyle: TanpuraStyle;
    tanpuraVolume: number;
    tanpuraSpeed: number;
    tanpuraTone: number;
  }
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      defaultScale: sanitizeScale(prefs.defaultScale),
      defaultBpm: clampInt(prefs.defaultBpm, 40, 200),
      tanpuraStyle: prefs.tanpuraStyle === 'Ma' ? 'Ma' : 'Pa',
      tanpuraVolume: clampInt(prefs.tanpuraVolume, 0, 100),
      tanpuraSpeed: clampInt(prefs.tanpuraSpeed, 50, 160),
      tanpuraTone: clampInt(prefs.tanpuraTone, 400, 3200),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function syncCloudPracticeSeconds(uid: string, practiceSeconds: number): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      practiceSeconds: clampInt(practiceSeconds, 0, 100000000),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function syncCloudGameStats(
  uid: string,
  stats: { score: number; streak: number; attempts: number; hits: number }
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      gameScore: clampInt(stats.score, 0, 10000000),
      gameStreak: clampInt(stats.streak, 0, 100000),
      gameAttemptsCount: clampInt(stats.attempts, 0, 10000000),
      gameHitsCount: clampInt(stats.hits, 0, 10000000),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createCloudPracticeHistory(
  uid: string,
  entryId: string,
  entry: { title: string; result: string; whenLabel: string; positive: boolean }
): Promise<void> {
  const path = `users/${uid}/practiceHistory/${entryId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'practiceHistory', entryId), {
      ownerId: uid,
      title: sanitizeString(entry.title, 120, 'Practice Session'),
      result: sanitizeString(entry.result, 40, 'Completed'),
      whenLabel: sanitizeString(entry.whenLabel, 60, 'Today'),
      positive: Boolean(entry.positive),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function clearCloudPracticeHistory(uid: string): Promise<void> {
  const path = `users/${uid}/practiceHistory`;
  try {
    const q = query(
      collection(db, 'users', uid, 'practiceHistory'),
      where('ownerId', '==', uid),
      limit(100)
    );
    const snap = await getDocs(q);
    if (snap.empty) return;
    const batch = writeBatch(db);
    snap.docs.forEach((docSnap) => batch.delete(docSnap.ref));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createCloudGameAttempt(
  uid: string,
  attemptId: string,
  attempt: { dateLabel: string; swara: string; result: string; score: string; perfect: boolean }
): Promise<void> {
  const path = `users/${uid}/gameAttempts/${attemptId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'gameAttempts', attemptId), {
      ownerId: uid,
      dateLabel: sanitizeString(attempt.dateLabel, 60, 'Today'),
      swara: sanitizeString(attempt.swara, 40, 'Sa'),
      result: sanitizeString(attempt.result, 40, 'Attempt'),
      score: sanitizeString(attempt.score, 20, '+0'),
      perfect: Boolean(attempt.perfect),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteCloudGameAttempt(uid: string, attemptId: string): Promise<void> {
  const path = `users/${uid}/gameAttempts/${attemptId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'gameAttempts', attemptId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
