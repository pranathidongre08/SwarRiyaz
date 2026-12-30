export interface SwaraDef {
  dev: string;
  eng: string;
  shortEng: string;
  semi: number;
}

export interface TaalDef {
  id: TaalId;
  name: string;
  beats: number;
  bols: string[];
  marks: Record<number, string>;
}

export type TaalId = 'dadra' | 'rupak' | 'bhajani' | 'keherva' | 'jhaptaal' | 'ektaal' | 'teental';
export type TablaSoundId = 'concert' | 'studio' | 'baithak';
export type TanpuraStyle = 'Pa' | 'Ma';
export type KeyboardInstrumentId = 'piano' | 'harmonium' | 'violin' | 'flute' | 'guitar' | 'sitar';

export const KEYBOARD_INSTRUMENTS: Array<{ id: KeyboardInstrumentId; label: string }> = [
  { id: 'piano', label: 'Piano' },
  { id: 'harmonium', label: 'Harmonium' },
  { id: 'violin', label: 'Violin' },
  { id: 'flute', label: 'Flute' },
  { id: 'guitar', label: 'Guitar' },
  { id: 'sitar', label: 'Sitar' },
];

export interface PianoNoteDef {
  name: string;
  black: boolean;
  swara: string;
  idx: number;
}

export interface RaagDef {
  name: string;
  arohan: string;
  avrohan: string;
  chalan: string;
  vaadi: string;
  samvaadi: string;
  pradhan: 'Pa-Pradhan' | 'Ma-Pradhan';
  time: string;
  semis: number[];
  thaat?: string;
}

export interface ParsedSwaraNote {
  semi: number;
  label: string;
  phraseBreakAfter: boolean;
}

export const SCALE_KEYS = [
  'A2', 'A#2', 'B2', 'C3', 'C#3', 'D3', 'D#3', 'E3', 'F3', 'F#3',
  'G3', 'G#3', 'A3', 'A#3', 'B3', 'C4', 'C#4', 'D4', 'D#4', 'E4',
] as const;

export type ScaleKey = (typeof SCALE_KEYS)[number];

export const SCALE_FREQS: Record<ScaleKey, number> = {
  'A2': 110.00,
  'A#2': 116.54,
  'B2': 123.47,
  'C3': 130.81,
  'C#3': 138.59,
  'D3': 146.83,
  'D#3': 155.56,
  'E3': 164.81,
  'F3': 174.61,
  'F#3': 185.00,
  'G3': 196.00,
  'G#3': 207.65,
  'A3': 220.00,
  'A#3': 233.08,
  'B3': 246.94,
  'C4': 261.63,
  'C#4': 277.18,
  'D4': 293.66,
  'D#4': 311.13,
  'E4': 329.63,
};

export const SWARAS: SwaraDef[] = [
  { dev: 'सा', eng: 'Sa', shortEng: 'Sa', semi: 0 },
  { dev: 'रे॒', eng: 'Komal Re', shortEng: 're', semi: 1 },
  { dev: 'रे', eng: 'Re', shortEng: 'Re', semi: 2 },
  { dev: 'ग॒', eng: 'Komal Ga', shortEng: 'ga', semi: 3 },
  { dev: 'ग', eng: 'Ga', shortEng: 'Ga', semi: 4 },
  { dev: 'म', eng: 'Ma', shortEng: 'Ma', semi: 5 },
  { dev: 'म तीव्र', eng: 'Tivra Ma', shortEng: 'Ma#', semi: 6 },
  { dev: 'प', eng: 'Pa', shortEng: 'Pa', semi: 7 },
  { dev: 'ध॒', eng: 'Komal Dha', shortEng: 'dha', semi: 8 },
  { dev: 'ध', eng: 'Dha', shortEng: 'Dha', semi: 9 },
  { dev: 'नि॒', eng: 'Komal Ni', shortEng: 'ni', semi: 10 },
  { dev: 'नि', eng: 'Ni', shortEng: 'Ni', semi: 11 },
];

export const TAALS: Record<TaalId, TaalDef> = {
  dadra: {
    id: 'dadra',
    name: 'Dadra',
    beats: 6,
    bols: ['Dha', 'Dhin', 'Na', 'Dha', 'Tin', 'Na'],
    marks: { 1: 'X', 4: '0' },
  },
  rupak: {
    id: 'rupak',
    name: 'Rupak',
    beats: 7,
    bols: ['Tin', 'Tin', 'Na', 'Dhin', 'Na', 'Dhin', 'Na'],
    marks: { 1: '0', 4: '2', 6: '3' },
  },
  bhajani: {
    id: 'bhajani',
    name: 'Bhajani',
    beats: 8,
    bols: ['Dhin', 'Na', 'Dhin', 'Dhin', 'Na', 'Tin', 'Na', 'Dhin'],
    marks: { 1: 'X', 5: '0' },
  },
  keherva: {
    id: 'keherva',
    name: 'Keherva',
    beats: 8,
    bols: ['Dha', 'Ge', 'Na', 'Ti', 'Na', 'Ka', 'Dhi', 'Na'],
    marks: { 1: 'X', 5: '0' },
  },
  jhaptaal: {
    id: 'jhaptaal',
    name: 'Jhaptaal',
    beats: 10,
    bols: ['Dhin', 'Na', 'Dhin', 'Dhin', 'Na', 'Tin', 'Na', 'Dhin', 'Dhin', 'Na'],
    marks: { 1: 'X', 3: '2', 6: '0', 8: '3' },
  },
  ektaal: {
    id: 'ektaal',
    name: 'Ektaal',
    beats: 12,
    bols: ['Dhin', 'Dhin', 'Dhage', 'Tirakit', 'Tu', 'Na', 'Kat', 'Ta', 'Dhage', 'Tirakit', 'Dhin', 'Na'],
    marks: { 1: 'X', 3: '0', 5: '2', 7: '0', 9: '3', 11: '4' },
  },
  teental: {
    id: 'teental',
    name: 'Teental',
    beats: 16,
    bols: ['Dha', 'Dhin', 'Dhin', 'Dha', 'Dha', 'Dhin', 'Dhin', 'Dha', 'Dha', 'Tin', 'Tin', 'Ta', 'Ta', 'Dhin', 'Dhin', 'Dha'],
    marks: { 1: 'X', 5: '2', 9: '0', 13: '3' },
  },
};

export const TAAL_LIST: TaalDef[] = [
  TAALS.dadra,
  TAALS.rupak,
  TAALS.bhajani,
  TAALS.keherva,
  TAALS.jhaptaal,
  TAALS.ektaal,
  TAALS.teental,
];

export const PIANO_NOTES: PianoNoteDef[] = [
  // Octave 1 (C3 - B3 • Mandra)
  { name: 'C3', black: false, swara: 'सा Sa', idx: 0 },
  { name: 'C#3', black: true, swara: 'रे॒', idx: 1 },
  { name: 'D3', black: false, swara: 'रे Re', idx: 2 },
  { name: 'D#3', black: true, swara: 'ग॒', idx: 3 },
  { name: 'E3', black: false, swara: 'ग Ga', idx: 4 },
  { name: 'F3', black: false, swara: 'म Ma', idx: 5 },
  { name: 'F#3', black: true, swara: 'म तीव्र', idx: 6 },
  { name: 'G3', black: false, swara: 'प Pa', idx: 7 },
  { name: 'G#3', black: true, swara: 'ध॒', idx: 8 },
  { name: 'A3', black: false, swara: 'ध Dha', idx: 9 },
  { name: 'A#3', black: true, swara: 'नि॒', idx: 10 },
  { name: 'B3', black: false, swara: 'नि Ni', idx: 11 },
  // Octave 2 (C4 - B4 • Madhya)
  { name: 'C4', black: false, swara: 'सां Sa', idx: 12 },
  { name: 'C#4', black: true, swara: 'रें॒', idx: 13 },
  { name: 'D4', black: false, swara: 'रें Re', idx: 14 },
  { name: 'D#4', black: true, swara: 'गं॒', idx: 15 },
  { name: 'E4', black: false, swara: 'गं Ga', idx: 16 },
  { name: 'F4', black: false, swara: 'मं Ma', idx: 17 },
  { name: 'F#4', black: true, swara: 'मं तीव्र', idx: 18 },
  { name: 'G4', black: false, swara: 'पं Pa', idx: 19 },
  { name: 'G#4', black: true, swara: 'धं॒', idx: 20 },
  { name: 'A4', black: false, swara: 'धं Dha', idx: 21 },
  { name: 'A#4', black: true, swara: 'निं॒', idx: 22 },
  { name: 'B4', black: false, swara: 'निं Ni', idx: 23 },
  // Octave 3 (C5 - B5 • Taar)
  { name: 'C5', black: false, swara: "सां' Sa", idx: 24 },
  { name: 'C#5', black: true, swara: "रें'॒", idx: 25 },
  { name: 'D5', black: false, swara: "रें' Re", idx: 26 },
  { name: 'D#5', black: true, swara: "गं'॒", idx: 27 },
  { name: 'E5', black: false, swara: "गं' Ga", idx: 28 },
  { name: 'F5', black: false, swara: "मं' Ma", idx: 29 },
  { name: 'F#5', black: true, swara: "मं' तीव्र", idx: 30 },
  { name: 'G5', black: false, swara: "पं' Pa", idx: 31 },
  { name: 'G#5', black: true, swara: "धं'॒", idx: 32 },
  { name: 'A5', black: false, swara: "धं' Dha", idx: 33 },
  { name: 'A#5', black: true, swara: "निं'॒", idx: 34 },
  { name: 'B5', black: false, swara: "निं' Ni", idx: 35 },
];

export const BLACK_KEY_POSITIONS: Record<string, number> = {
  'C#3': 1,
  'D#3': 2,
  'F#3': 4,
  'G#3': 5,
  'A#3': 6,
  'C#4': 8,
  'D#4': 9,
  'F#4': 11,
  'G#4': 12,
  'A#4': 13,
  'C#5': 15,
  'D#5': 16,
  'F#5': 18,
  'G#5': 19,
  'A#5': 20,
};

export const ALL_RAAG_NAMES: string[] = [
  'Abhogi', 'Adana', 'Ahir Bhairav', 'Alhaiya Bilawal', 'Asavari', 'Bageshri', 'Bahar', 'Bairagi',
  'Basant', 'Basant Mukhari', 'Bhairav', 'Bhairavi', 'Bhatiyar', 'Bhimpalasi', 'Bhopali', 'Bibhas',
  'Bihag', 'Bilaskhani Todi', 'Brindavani Sarang', 'Chandrakauns', 'Charukeshi', 'Chhayanat', 'Darbari Kanada', 'Desh',
  'Deshkar', 'Devgandhar', 'Dhanashree', 'Durga', 'Gara', 'Gaud Malhar', 'Gaud Sarang', 'Gorakh Kalyan',
  'Gujari Todi', 'Gunakri', 'Hamir', 'Hamsadhwani', 'Hindol', 'Jaijaivanti', 'Jaunpuri', 'Jhinjhoti',
  'Jog', 'Jogkauns', 'Kafi', 'Kalavati', 'Kalyan', 'Kamod', 'Kausi Kanada', 'Kedar',
  'Khamaj', 'Khat', 'Kirwani', 'Komala Rishabh Asavari', 'Lalit', 'Madhuvanti', 'Madhyamad Sarang', 'Malgunji',
  'Malkauns', 'Mand', 'Maru Bihag', 'Marwa', 'Megh', 'Megh Malhar', 'Miyan ki Malhar', 'Miyan ki Todi',
  'Multani', 'Nand', 'Nat Bhairav', 'Nayaki Kanada', 'Pahadi', 'Paraj', 'Patdeep', 'Pilu',
  'Puriya', 'Puriya Dhanashree', 'Puriya Kalyan', 'Purvi', 'Rageshree', 'Ramdasi Malhar', 'Ramkali', 'Reva',
  'Saraswati', 'Shahana', 'Shankara', 'Shivaranjani', 'Shree', 'Shuddha Kalyan', 'Shuddha Sarang', 'Shyam Kalyan',
  'Sindhura', 'Sohini', 'Sorath', 'Suha', 'Sukhia', 'Surdasi Malhar', 'Tilak Kamod', 'Tilang',
  'Todi', 'Vachaspati', 'Vibhas', 'Yaman',
];

const FEATURED_RAAGS: Record<string, Omit<RaagDef, 'name'>> = {
  Yaman: {
    arohan: 'नि रे ग म तीव्र प ध नि सां',
    avrohan: 'सां नि ध प म तीव्र ग रे सा',
    chalan: 'नि रे ग, म तीव्र ध नि सां, नि ध प, म तीव्र ग रे सा',
    vaadi: 'ग • Ga',
    samvaadi: 'नि • Ni',
    pradhan: 'Pa-Pradhan',
    time: 'Evening (6–9 PM)',
    semis: [0, 2, 4, 6, 7, 9, 11, 12],
    thaat: 'Kalyan',
  },
  Bhairav: {
    arohan: 'सा रे॒ ग म प ध॒ नि सां',
    avrohan: 'सां नि ध॒ प म ग रे॒ सा',
    chalan: 'सा ग म प ध॒ प, म ग रे॒ सा',
    vaadi: 'ध॒ • Komal Dha',
    samvaadi: 'रे॒ • Komal Re',
    pradhan: 'Ma-Pradhan',
    time: 'Early Morning (4–7 AM)',
    semis: [0, 1, 4, 5, 7, 8, 11, 12],
    thaat: 'Bhairav',
  },
  Bhairavi: {
    arohan: 'सा रे॒ ग॒ म प ध॒ नि॒ सां',
    avrohan: 'सां नि॒ ध॒ प म ग॒ रे॒ सा',
    chalan: 'सा, नि॒ सा ग॒ म, प ध॒ प, म ग॒ रे॒ सा',
    vaadi: 'म • Ma',
    samvaadi: 'सा • Sa',
    pradhan: 'Ma-Pradhan',
    time: 'Morning / Finale',
    semis: [0, 1, 3, 5, 7, 8, 10, 12],
    thaat: 'Bhairavi',
  },
  Bhopali: {
    arohan: 'सा रे ग प ध सां',
    avrohan: 'सां ध प ग रे सा',
    chalan: 'सा रे ग, प ग, ध प ग रे सा',
    vaadi: 'ग • Ga',
    samvaadi: 'ध • Dha',
    pradhan: 'Pa-Pradhan',
    time: 'Evening (6–9 PM)',
    semis: [0, 2, 4, 7, 9, 12],
    thaat: 'Kalyan',
  },
  Malkauns: {
    arohan: 'सा ग॒ म ध॒ नि॒ सां',
    avrohan: 'सां नि॒ ध॒ म ग॒ सा',
    chalan: 'सा ग॒ म, ध॒ नि॒ ध॒ म, ग॒ म ग॒ सा',
    vaadi: 'म • Ma',
    samvaadi: 'सा • Sa',
    pradhan: 'Ma-Pradhan',
    time: 'Midnight (12–3 AM)',
    semis: [0, 3, 5, 8, 10, 12],
    thaat: 'Bhairavi',
  },
  Bhimpalasi: {
    arohan: 'नि॒ सा ग॒ म प नि॒ सां',
    avrohan: 'सां नि॒ ध प म ग॒ रे सा',
    chalan: 'नि॒ सा म, ग॒ म प, ग॒ म ग॒ रे सा',
    vaadi: 'म • Ma',
    samvaadi: 'सा • Sa',
    pradhan: 'Ma-Pradhan',
    time: 'Afternoon (1–4 PM)',
    semis: [0, 3, 5, 7, 10, 12],
    thaat: 'Kafi',
  },
  Bageshri: {
    arohan: 'सा ग॒ म ध नि॒ सां',
    avrohan: 'सां नि॒ ध म प ध ग॒ म रे सा',
    chalan: 'सा नि॒ ध, सा म ग॒ म ध नि॒ ध, म ग॒ रे सा',
    vaadi: 'म • Ma',
    samvaadi: 'सा • Sa',
    pradhan: 'Ma-Pradhan',
    time: 'Late Night (9 PM–12 AM)',
    semis: [0, 3, 5, 9, 10, 12],
    thaat: 'Kafi',
  },
  'Darbari Kanada': {
    arohan: 'सा रे ग॒ म प ध॒ नि॒ सां',
    avrohan: 'सां ध॒ नि॒ प म प ग॒ म रे सा',
    chalan: 'ग॒ म रे सा, ध॒ नि॒ रे सा',
    vaadi: 'रे • Re',
    samvaadi: 'प • Pa',
    pradhan: 'Pa-Pradhan',
    time: 'Late Night (12–3 AM)',
    semis: [0, 2, 3, 5, 7, 8, 10, 12],
    thaat: 'Asavari',
  },
  Desh: {
    arohan: 'सा रे म प नि सां',
    avrohan: 'सां नि॒ ध प म ग रे सा',
    chalan: 'रे म प नि, ध प म ग रे, ग नि सा',
    vaadi: 'रे • Re',
    samvaadi: 'प • Pa',
    pradhan: 'Pa-Pradhan',
    time: 'Night (9 PM–12 AM)',
    semis: [0, 2, 5, 7, 11, 12],
    thaat: 'Khamaj',
  },
  Hamsadhwani: {
    arohan: 'सा रे ग प नि सां',
    avrohan: 'सां नि प ग रे सा',
    chalan: 'सा रे ग प, नि प ग रे, ग प नि सां',
    vaadi: 'सा • Sa',
    samvaadi: 'प • Pa',
    pradhan: 'Pa-Pradhan',
    time: 'Evening (6–9 PM)',
    semis: [0, 2, 4, 7, 11, 12],
    thaat: 'Bilawal',
  },
  Shivaranjani: {
    arohan: 'सा रे ग॒ प ध सां',
    avrohan: 'सां ध प ग॒ रे सा',
    chalan: 'सा रे ग॒ प, ध प ग॒ रे सा',
    vaadi: 'प • Pa',
    samvaadi: 'सा • Sa',
    pradhan: 'Pa-Pradhan',
    time: 'Late Night (9 PM–12 AM)',
    semis: [0, 2, 3, 7, 9, 12],
    thaat: 'Kafi',
  },
  Durga: {
    arohan: 'सा रे म प ध सां',
    avrohan: 'सां ध प म रे सा',
    chalan: 'ध म रे, रे प, म प ध प म रे सा',
    vaadi: 'ध • Dha',
    samvaadi: 'रे • Re',
    pradhan: 'Ma-Pradhan',
    time: 'Night (9 PM–12 AM)',
    semis: [0, 2, 5, 7, 9, 12],
    thaat: 'Bilawal',
  },
  'Ahir Bhairav': {
    arohan: 'सा रे॒ ग म प ध नि॒ सां',
    avrohan: 'सां नि॒ ध प म ग रे॒ सा',
    chalan: 'सा ग म, प ध नि॒ ध प, म ग रे॒ सा',
    vaadi: 'म • Ma',
    samvaadi: 'सा • Sa',
    pradhan: 'Ma-Pradhan',
    time: 'Early Morning (4–7 AM)',
    semis: [0, 1, 4, 5, 7, 9, 10, 12],
    thaat: 'Bhairav',
  },
  Kafi: {
    arohan: 'सा रे ग॒ म प ध नि॒ सां',
    avrohan: 'सां नि॒ ध प म ग॒ रे सा',
    chalan: 'सा रे ग॒ म प, ध नि॒ ध प, म ग॒ रे सा',
    vaadi: 'प • Pa',
    samvaadi: 'सा • Sa',
    pradhan: 'Pa-Pradhan',
    time: 'Late Evening (9 PM–12 AM)',
    semis: [0, 2, 3, 5, 7, 9, 10, 12],
    thaat: 'Kafi',
  },
  Khamaj: {
    arohan: 'सा ग म प ध नि सां',
    avrohan: 'सां नि॒ ध प म ग रे सा',
    chalan: 'सा ग म प, ध नि सां, नि॒ ध प म ग रे सा',
    vaadi: 'ग • Ga',
    samvaadi: 'नि • Ni',
    pradhan: 'Pa-Pradhan',
    time: 'Night (9 PM–12 AM)',
    semis: [0, 4, 5, 7, 9, 11, 12],
    thaat: 'Khamaj',
  },
  Todi: {
    arohan: 'सा रे॒ ग॒ म तीव्र प ध॒ नि सां',
    avrohan: 'सां नि ध॒ प म तीव्र ग॒ रे॒ सा',
    chalan: 'सा रे॒ ग॒ रे॒, ग॒ म तीव्र ध॒ प म तीव्र ग॒ रे॒ सा',
    vaadi: 'ध॒ • Komal Dha',
    samvaadi: 'ग॒ • Komal Ga',
    pradhan: 'Ma-Pradhan',
    time: 'Late Morning (9 AM–12 PM)',
    semis: [0, 1, 3, 6, 7, 8, 11, 12],
    thaat: 'Todi',
  },
  Marwa: {
    arohan: 'नि रे॒ ग म तीव्र ध नि सां',
    avrohan: 'सां नि ध म तीव्र ग रे॒ सा',
    chalan: 'ध म तीव्र ग रे॒ सा, रे॒ ग म तीव्र ध',
    vaadi: 'रे॒ • Komal Re',
    samvaadi: 'ध • Dha',
    pradhan: 'Ma-Pradhan',
    time: 'Sunset (4–7 PM)',
    semis: [0, 1, 4, 6, 9, 11, 12],
    thaat: 'Marwa',
  },
  Kedar: {
    arohan: 'सा म, म प ध प नि ध सां',
    avrohan: 'सां नि ध प, म तीव्र प ध प म, रे सा',
    chalan: 'सा म, म प ध प म, रे सा',
    vaadi: 'म • Ma',
    samvaadi: 'सा • Sa',
    pradhan: 'Ma-Pradhan',
    time: 'Night (9 PM–12 AM)',
    semis: [0, 5, 6, 7, 9, 11, 12],
    thaat: 'Kalyan',
  },
  Bihag: {
    arohan: 'नि सा ग म प नि सां',
    avrohan: 'सां नि ध प म तीव्र ग म ग रे सा',
    chalan: 'नि सा ग म प, म तीव्र ग म ग रे सा',
    vaadi: 'ग • Ga',
    samvaadi: 'नि • Ni',
    pradhan: 'Pa-Pradhan',
    time: 'Night (9 PM–12 AM)',
    semis: [0, 4, 5, 7, 11, 12],
    thaat: 'Bilawal',
  },
  Abhogi: {
    arohan: 'सा रे ग॒ म ध सां',
    avrohan: 'सां ध म ग॒ रे सा',
    chalan: 'सा रे ग॒ म, ध म ग॒ रे सा',
    vaadi: 'म • Ma',
    samvaadi: 'सा • Sa',
    pradhan: 'Ma-Pradhan',
    time: 'Night (9 PM–12 AM)',
    semis: [0, 2, 3, 5, 9, 12],
    thaat: 'Kafi',
  },
};

export function getRaagData(name: string): RaagDef {
  if (FEATURED_RAAGS[name]) {
    return { name, ...FEATURED_RAAGS[name] };
  }
  const index = Math.max(0, ALL_RAAG_NAMES.indexOf(name));
  const isMa = index % 3 === 0;
  return {
    name,
    arohan: 'सा रे ग म प ध नि सां',
    avrohan: 'सां नि ध प म ग रे सा',
    chalan: 'सा रे ग म, प ध नि सां, प म ग रे सा',
    vaadi: isMa ? 'म • Ma' : 'प • Pa',
    samvaadi: 'सा • Sa',
    pradhan: isMa ? 'Ma-Pradhan' : 'Pa-Pradhan',
    time: index % 2 === 0 ? 'Evening (6–9 PM)' : 'Morning (7–10 AM)',
    semis: [0, 2, 4, 5, 7, 9, 11, 12],
    thaat: isMa ? 'Bilawal' : 'Kalyan',
  };
}

const DEV_SWARA_BASE: Record<string, number> = {
  'सा': 0,
  'रे': 2,
  'ग': 4,
  'म': 5,
  'प': 7,
  'ध': 9,
  'नि': 11,
};

/**
 * Parses a Devanagari classical notation string (Arohan, Avrohan, or Chalan)
 * into exact playable semitone offsets relative to Madhya Sa = 0, preserving
 * comma phrase breaks and natural Mandra/Taar octave placement.
 */
export function parseRaagNotation(
  notation: string,
  section: 'Arohan' | 'Avrohan' | 'Chalan'
): ParsedSwaraNote[] {
  const ANUDATTA = '\u0952'; // Komal mark (॒)
  const ANUSVARA = '\u0902'; // Taar saptak mark (ं)

  const rawPhrases = notation
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);

  interface RawToken {
    baseSemi: number;
    hasTaar: boolean;
    phraseIdx: number;
    isLastInPhrase: boolean;
    label: string;
  }

  const tokens: RawToken[] = [];

  rawPhrases.forEach((phrase, phraseIdx) => {
    const words = phrase.split(/\s+/).filter(Boolean);
    const parsedInPhrase: Array<{ baseSemi: number; hasTaar: boolean; label: string }> = [];

    for (let i = 0; i < words.length; i++) {
      const word = words[i];
      if (word === 'तीव्र') continue;

      const hasTaar = word.includes(ANUSVARA);
      const isKomal = word.includes(ANUDATTA);
      const stripped = word.replaceAll(ANUSVARA, '').replaceAll(ANUDATTA, '');
      const base = DEV_SWARA_BASE[stripped];
      if (base === undefined) continue;

      const isTivra = stripped === 'म' && words[i + 1] === 'तीव्र';
      if (isTivra) i++;

      let semi = base;
      if (isKomal && (stripped === 'रे' || stripped === 'ग' || stripped === 'ध' || stripped === 'नि')) {
        semi -= 1;
      } else if (isTivra) {
        semi = 6;
      }

      const sw = SWARAS[((semi % 12) + 12) % 12];
      const displayDev = hasTaar ? `${sw.dev}${ANUSVARA}` : sw.dev;
      parsedInPhrase.push({
        baseSemi: semi,
        hasTaar,
        label: `${displayDev} • ${sw.eng}`,
      });
    }

    parsedInPhrase.forEach((t, idx) => {
      tokens.push({
        baseSemi: t.baseSemi,
        hasTaar: t.hasTaar,
        phraseIdx,
        isLastInPhrase: idx === parsedInPhrase.length - 1,
        label: t.label,
      });
    });
  });

  // Resolve Mandra / Madhya / Taar octaves accurately from musical contour
  const results: ParsedSwaraNote[] = [];

  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    const prev = i > 0 ? results[i - 1] : null;
    const prevTok = i > 0 ? tokens[i - 1] : null;
    const nextTok = i < tokens.length - 1 ? tokens[i + 1] : null;

    if (tok.hasTaar) {
      results.push({
        semi: tok.baseSemi + 12,
        label: tok.label,
        phraseBreakAfter: tok.isLastInPhrase && i < tokens.length - 1,
      });
      continue;
    }

    let semi = tok.baseSemi;

    // Leading Ni/Dha/Pa in Arohan before Sa sits in Mandra saptak
    if (section === 'Arohan' && tok.baseSemi >= 7 && i <= 2) {
      const hasSaSoon = tokens.slice(i + 1, i + 4).some((t) => t.baseSemi === 0 && !t.hasTaar);
      const isDescendingStart = nextTok && !nextTok.hasTaar && nextTok.baseSemi <= 4;
      if (hasSaSoon || isDescendingStart) {
        semi -= 12;
      }
    } else if (section === 'Chalan') {
      const startsPhrase = !prevTok || prevTok.phraseIdx !== tok.phraseIdx;
      // Collect remaining tokens inside the same comma-delimited phrase
      const restInPhrase: RawToken[] = [];
      for (let j = i + 1; j < tokens.length && tokens[j].phraseIdx === tok.phraseIdx; j++) {
        restInPhrase.push(tokens[j]);
      }
      const nextIsMadhyaSaOrRe =
        nextTok &&
        nextTok.phraseIdx === tok.phraseIdx &&
        !nextTok.hasTaar &&
        nextTok.baseSemi <= 2;
      const leadsToMadhyaSaOrRe =
        tok.baseSemi >= 8 &&
        !restInPhrase.some((t) => t.hasTaar) &&
        (nextIsMadhyaSaOrRe ||
          (tok.baseSemi <= 9 &&
            nextTok &&
            nextTok.phraseIdx === tok.phraseIdx &&
            !nextTok.hasTaar &&
            nextTok.baseSemi >= 10 &&
            restInPhrase.slice(1, 3).some((t) => !t.hasTaar && t.baseSemi <= 2)));

      if (startsPhrase && leadsToMadhyaSaOrRe) {
        semi -= 12;
      } else if (prev !== null && prev.semi < 0 && tok.baseSemi >= 7 && prevTok?.phraseIdx === tok.phraseIdx) {
        // Continue Mandra run (e.g., "ध॒ नि॒" or "सा नि॒ ध")
        semi -= 12;
      } else if (
        prev !== null &&
        prev.semi === 0 &&
        tok.baseSemi >= 8 &&
        (!nextTok || nextTok.phraseIdx !== tok.phraseIdx || (!nextTok.hasTaar && nextTok.baseSemi < tok.baseSemi))
      ) {
        // Descent from Madhya Sa to Ni/Dha (e.g., Bageshri: "सा नि॒ ध")
        semi -= 12;
      } else if (
        tok.baseSemi >= 10 &&
        nextTok &&
        nextTok.phraseIdx === tok.phraseIdx &&
        !nextTok.hasTaar &&
        nextTok.baseSemi === 0 &&
        prev !== null &&
        prev.semi <= 5
      ) {
        // Cadential lower leading tone to Sa (e.g., Desh: "ग नि सा")
        semi -= 12;
      }
    }

    results.push({
      semi,
      label: tok.label,
      phraseBreakAfter: tok.isLastInPhrase && i < tokens.length - 1,
    });
  }

  return results;
}
