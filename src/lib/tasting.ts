/**
 * Vakteszt sörkóstoló – adatmodell, link-kódolás, titkosítás, bináris beszúrás és pontszámítás.
 *
 * Megosztás backend nélkül: a kóstoló leírása a link `#` utáni részében utazik (a szerver soha nem kapja meg).
 * A valódi sörnevek AES-GCM-mel titkosítva vannak a linkben; a kulcsot a szervező rövid feloldó kódjából
 * (PBKDF2) származtatjuk, így a résztvevők csak a kód bemondása után láthatják őket.
 */

// ---------- Fantázianevek ----------

export const ANIMALS: { emoji: string; name: string }[] = [
  { emoji: '🦊', name: 'Vörös Róka' },
  { emoji: '🐳', name: 'Kék Bálna' },
  { emoji: '🦉', name: 'Bölcs Bagoly' },
  { emoji: '🦔', name: 'Tüskés Sün' },
  { emoji: '🐺', name: 'Szürke Farkas' },
  { emoji: '🐙', name: 'Tengeri Polip' },
  { emoji: '🐻', name: 'Barna Medve' },
  { emoji: '🦁', name: 'Bátor Oroszlán' },
  { emoji: '🐯', name: 'Csíkos Tigris' },
  { emoji: '🐼', name: 'Lusta Panda' },
  { emoji: '🐨', name: 'Álmos Koala' },
  { emoji: '🦘', name: 'Ugrós Kenguru' },
  { emoji: '🦒', name: 'Nyakigláb Zsiráf' },
  { emoji: '🐘', name: 'Öreg Elefánt' },
  { emoji: '🦓', name: 'Pizsamás Zebra' },
  { emoji: '🦛', name: 'Pocakos Víziló' },
  { emoji: '🦏', name: 'Morcos Orrszarvú' },
  { emoji: '🐊', name: 'Mosolygós Krokodil' },
  { emoji: '🐢', name: 'Lassú Teknős' },
  { emoji: '🐸', name: 'Brekegő Béka' },
  { emoji: '🦎', name: 'Fürge Gyík' },
  { emoji: '🐍', name: 'Ravasz Kígyó' },
  { emoji: '🦅', name: 'Büszke Sas' },
  { emoji: '🦜', name: 'Fecsegő Papagáj' },
  { emoji: '🦩', name: 'Rózsaszín Flamingó' },
  { emoji: '🐧', name: 'Elegáns Pingvin' },
  { emoji: '🦢', name: 'Fehér Hattyú' },
  { emoji: '🦆', name: 'Vidám Kacsa' },
  { emoji: '🐓', name: 'Hajnali Kakas' },
  { emoji: '🦚', name: 'Pompás Páva' },
  { emoji: '🐝', name: 'Szorgos Méh' },
  { emoji: '🦋', name: 'Táncoló Pillangó' },
  { emoji: '🐞', name: 'Pöttyös Katica' },
  { emoji: '🐌', name: 'Ráérős Csiga' },
  { emoji: '🦀', name: 'Oldalazó Rák' },
  { emoji: '🦞', name: 'Páncélos Homár' },
  { emoji: '🐬', name: 'Játékos Delfin' },
  { emoji: '🦈', name: 'Éhes Cápa' },
  { emoji: '🐠', name: 'Trópusi Hal' },
  { emoji: '🐄', name: 'Tarka Tehén' },
  { emoji: '🦦', name: 'Ügyes Vidra' },
  { emoji: '🐁', name: 'Félénk Egér' },
  { emoji: '🐿️', name: 'Kíváncsi Mókus' },
  { emoji: '🦇', name: 'Éjszakai Denevér' },
  { emoji: '🐗', name: 'Szőrös Vaddisznó' },
  { emoji: '🦌', name: 'Nemes Szarvas' },
  { emoji: '🐇', name: 'Tapsifüles Nyúl' },
  { emoji: '🐐', name: 'Szakállas Kecske' },
  { emoji: '🦙', name: 'Pökhendi Láma' },
  { emoji: '🐫', name: 'Szomjas Teve' },
  { emoji: '🐑', name: 'Gyapjas Bárány' },
  { emoji: '🐈', name: 'Doromboló Macska' },
  { emoji: '🦡', name: 'Mogorva Borz' },
  { emoji: '🐂', name: 'Erős Bika' },
  { emoji: '🐒', name: 'Huncut Majom' },
];

export const MAX_BEERS = ANIMALS.length;
export const MIN_BEERS = 2;

import { getLang, t as tr } from '../i18n';

/** Alaplista nyelvenként: a helyi boltokban kapható, változatos sörök */
const DEFAULT_BEERS_HU = [
  'Kőbányai Sör',
  'Kronenbourg 1664 Blanc',
  'Arany Ászok',
  'Soproni Klasszikus',
  'Dreher Classic',
  'Perlenbacher Pils',
  'Perlenbacher Hefe-Weissbier',
  'Karlskrone Pils',
  'Borsodi Világos',
  'Pilsner Urquell',
  'Paulaner Hefe-Weißbier',
  'Soproni Óvatos Duhaj IPA',
  'BrewDog Punk IPA',
  'Dreher Bak (barna)',
  'Guinness Draught',
];
const DEFAULT_BEERS_EN = [
  'Heineken',
  'Stella Artois',
  'Carlsberg',
  'Peroni Nastro Azzurro',
  'Corona Extra',
  'Pilsner Urquell',
  'Budweiser Budvar',
  "Beck's",
  'Hoegaarden Witbier',
  'Paulaner Hefe-Weißbier',
  'BrewDog Punk IPA',
  'Sierra Nevada Pale Ale',
  'Brooklyn Lager',
  'Newcastle Brown Ale',
  'Guinness Draught',
];
const DEFAULT_BEERS_DE = [
  'Krombacher Pils',
  'Bitburger Premium Pils',
  'Warsteiner Premium',
  "Beck's Pils",
  'Jever Pilsener',
  'Radeberger Pilsner',
  'Veltins Pilsener',
  'Augustiner Lagerbier Hell',
  'Rothaus Tannenzäpfle',
  'Paulaner Hefe-Weißbier',
  'Erdinger Weißbier',
  'Franziskaner Hefe-Weissbier Dunkel',
  'Köstritzer Schwarzbier',
  'BrewDog Punk IPA',
  'Guinness Draught',
];
export const defaultBeers = () => {
  const l = getLang();
  return [...(l === 'en' ? DEFAULT_BEERS_EN : l === 'de' ? DEFAULT_BEERS_DE : DEFAULT_BEERS_HU)];
};

/** A sorrend az eredménylinkek része (bitmaszk) – csak a végére szabad újat felvenni! */
export const FLAVOR_TAGS = [
  'keserű', 'banános', 'kukoricás', 'citromos', 'édeskés', 'üres/vizes', 'malátás', 'kenyeres', 'karamelles',
  'pörkölt/kávés', 'gyümölcsös', 'virágos', 'fűszeres', 'gyantás', 'savanykás', 'fémes', 'szénsavas', 'krémes',
];

// ---------- Típusok ----------

export interface Tasting {
  id: string;
  title: string;
  /** a #(i+1) minta állatának indexe az ANIMALS-ben */
  animals: number[];
  /** titkosított sörnevek (base64url) */
  salt: string;
  iv: string;
  ct: string;
  role: 'host' | 'guest';
  /** valódi nevek: a szervezőnél mindig, a résztvevőnél csak leleplezés után */
  beers?: string[];
  /** feloldó kód: a szervezőnél mindig, a résztvevőnél, ha leleplező linkkel jött */
  code?: string;
  createdAt: number;
  /** a titkosított nevek tömörítve vannak */
  zip?: boolean;
}

export type Verdict = 2 | 1 | 0 | -1 | -2;
/** az x minta v mértékben jobb, mint az y (mintaindexek, 0-tól) */
export interface Cmp { x: number; y: number; v: Verdict }
export interface Note { text: string; tags: string[] }

export interface Progress {
  /** az éppen kóstolt minta indexe; == minták száma → kész */
  cur: number;
  phase: 'intro' | 'note' | 'compare';
  /** bináris keresés tartománya a csoportok listáján */
  lo: number;
  hi: number;
  /** rangsor a legjobbtól: holtversenyben lévő minták egy csoportban */
  groups: number[][];
  cmps: Cmp[];
  notes: Record<number, Note>;
}

export interface Saved {
  tasting: Tasting;
  progress: Progress;
  history: Progress[];
  revealed: boolean;
  /** a szervezőnél: a résztvevőktől beérkezett eredmények */
  results?: Result[];
}

/** Egy résztvevő eredménye (mintaindex szerinti tömbök) */
export interface Result {
  name: string;
  rank: number[];
  /** 0–10, egy tizedesre kerekítve */
  score: number[];
  /** íz-címkék bitmaszkja (FLAVOR_TAGS indexei) */
  tags: number[];
  receivedAt: number;
}

export const sampleCount = (t: Tasting) => t.animals.length;
/** Állat a mintához – a név a felület nyelvén (a linkben csak az index utazik) */
export const animalOf = (t: Tasting, i: number) => {
  const a = ANIMALS[t.animals[i]];
  return a ? { emoji: a.emoji, name: tr(a.name) } : { emoji: '🍺', name: tr('Minta {n}', { n: i + 1 }) };
};
/** íz-címke a felület nyelvén (tárolva mindig a magyar kulcs) */
export const tagLabel = (g: string) => tr(g);

// ---------- Mentés ----------

const KEY = 'sorlabor.tasting.v1';
const BEERS_KEY = 'sorlabor.tasting.beers.v1';
const NAME_KEY = 'sorlabor.tasting.name.v1';

export function loadName(): string {
  try {
    return localStorage.getItem(NAME_KEY) ?? '';
  } catch {
    return '';
  }
}
export function storeName(n: string) {
  try {
    localStorage.setItem(NAME_KEY, n);
  } catch {
    /* tárhely nem elérhető */
  }
}

export function loadSaved(): Saved | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const s = JSON.parse(raw) as Saved;
    return s && s.tasting && s.progress ? { ...s, history: s.history ?? [] } : null;
  } catch {
    return null;
  }
}
export function storeSaved(s: Saved | null) {
  try {
    if (s) localStorage.setItem(KEY, JSON.stringify(s));
    else localStorage.removeItem(KEY);
  } catch {
    /* tárhely nem elérhető */
  }
}
export function loadDraftBeers(): string[] {
  try {
    const raw = localStorage.getItem(BEERS_KEY);
    const arr = raw ? JSON.parse(raw) : null;
    return Array.isArray(arr) && arr.every((x) => typeof x === 'string') ? arr : defaultBeers();
  } catch {
    return defaultBeers();
  }
}
export function storeDraftBeers(b: string[]) {
  try {
    // érintetlen alaplistát nem mentünk – így nyelvváltáskor a másik nyelv alaplistája jön
    if (JSON.stringify(b) === JSON.stringify(defaultBeers())) localStorage.removeItem(BEERS_KEY);
    else localStorage.setItem(BEERS_KEY, JSON.stringify(b));
  } catch {
    /* tárhely nem elérhető */
  }
}

// ---------- Véletlen, base64url ----------

function randInt(n: number): number {
  // torzítás nélküli egyenletes választás
  const lim = Math.floor(0x100000000 / n) * n;
  const buf = new Uint32Array(1);
  do crypto.getRandomValues(buf);
  while (buf[0] >= lim);
  return buf[0] % n;
}
function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = randInt(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const b64u = (bytes: Uint8Array) => {
  let s = '';
  bytes.forEach((b) => (s += String.fromCharCode(b)));
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const unb64u = (s: string) => {
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (s.length % 4)) % 4));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
};
const enc = new TextEncoder();
const dec = new TextDecoder();

// ---------- Feloldó kód + titkosítás ----------

/** Félreérthető karakterek nélkül (nincs 0/O, 1/I/L) */
const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const CODE_LEN = 6;

export function randomCode(): string {
  let c = '';
  for (let i = 0; i < CODE_LEN; i++) c += CODE_ALPHABET[randInt(CODE_ALPHABET.length)];
  return c;
}
export const normCode = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, '');
export const formatCode = (c: string) => `${c.slice(0, 3)}-${c.slice(3)}`;

async function deriveKey(code: string, salt: Uint8Array): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey('raw', enc.encode(normCode(code)), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations: 150_000, hash: 'SHA-256' },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

// tömörítés titkosítás előtt (ha a böngésző tudja) – rövidebb link, kisebb QR-kód
const canZip = () => typeof CompressionStream !== 'undefined' && typeof DecompressionStream !== 'undefined';
async function pipe(data: Uint8Array, stream: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const out = new Blob([data]).stream().pipeThrough(stream);
  return new Uint8Array(await new Response(out).arrayBuffer());
}
/** sörnevek elválasztója a titkosított szövegben */
const SEP = '\n';
const zip = (d: Uint8Array) => pipe(d, new CompressionStream('deflate-raw'));
const unzip = (d: Uint8Array) => pipe(d, new DecompressionStream('deflate-raw'));

/** Új kóstoló: keverés, állatnevek kiosztása, kód generálása, nevek titkosítása. */
export async function createTasting(title: string, beers: string[]): Promise<Tasting> {
  const id = b64u(crypto.getRandomValues(new Uint8Array(6)));
  const order = shuffle(beers);
  const animals = shuffle(ANIMALS.map((_, i) => i)).slice(0, order.length);
  const code = randomCode();
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(code, salt);
  const zipped = canZip();
  const plain = enc.encode(order.join(SEP));
  const ct = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData: enc.encode(id) },
    key,
    zipped ? await zip(plain) : plain,
  );
  return {
    id, title: title.slice(0, 80), animals, role: 'host', beers: order, code, createdAt: Date.now(),
    salt: b64u(salt), iv: b64u(iv), ct: b64u(new Uint8Array(ct)), zip: zipped,
  };
}

/** Sörnevek visszafejtése a kóddal; hibás kódnál null. */
export async function decryptBeers(t: Tasting, code: string): Promise<string[] | null> {
  try {
    const key = await deriveKey(code, unb64u(t.salt));
    const pt = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: unb64u(t.iv), additionalData: enc.encode(t.id) },
      key,
      unb64u(t.ct),
    );
    const raw = new Uint8Array(pt);
    const arr = dec.decode(t.zip ? await unzip(raw) : raw).split(SEP);
    return arr.length === t.animals.length ? arr : null;
  } catch {
    return null;
  }
}

// ---------- Link ----------
// Tömör bináris formátum, egyszer base64url-kódolva:
// [verzió+jelzők 1][id 6][salt 16][iv 12][minták száma 1][állatindexek n][címhossz 1][cím UTF-8][titkosított nevek …]

const V1 = 1;
const FLAG_ZIP = 0x80;

export function encodeTasting(t: Tasting): string {
  let tt = t.title;
  while (enc.encode(tt).length > 255) tt = tt.slice(0, -1);
  const title = enc.encode(tt);
  const parts = [
    Uint8Array.of(V1 | (t.zip ? FLAG_ZIP : 0)),
    unb64u(t.id), unb64u(t.salt), unb64u(t.iv),
    Uint8Array.of(t.animals.length), Uint8Array.from(t.animals),
    Uint8Array.of(title.length), title,
    unb64u(t.ct),
  ];
  const out = new Uint8Array(parts.reduce((n, x) => n + x.length, 0));
  let o = 0;
  for (const x of parts) {
    out.set(x, o);
    o += x.length;
  }
  return b64u(out);
}

export function decodeTasting(s: string): Tasting | null {
  try {
    const b = unb64u(s);
    if ((b[0] & 0x7f) !== V1) return null;
    let o = 1;
    const take = (n: number) => {
      if (o + n > b.length) throw new Error('short');
      const x = b.slice(o, o + n);
      o += n;
      return x;
    };
    const id = b64u(take(6));
    const salt = b64u(take(16));
    const iv = b64u(take(12));
    const n = take(1)[0];
    const animals = Array.from(take(n));
    const title = dec.decode(take(take(1)[0]));
    const ct = take(b.length - o);
    const ok = n >= MIN_BEERS && n <= MAX_BEERS && animals.every((x) => x < ANIMALS.length) && new Set(animals).size === n && ct.length > 16;
    if (!ok) return null;
    return { id, title, animals, salt, iv, ct: b64u(ct), zip: !!(b[0] & FLAG_ZIP), role: 'guest', createdAt: Date.now() };
  } catch {
    return null;
  }
}

const baseUrl = () => `${location.origin}${location.pathname}`;
export const inviteLink = (t: Tasting) => `${baseUrl()}#/kostolo/j/${encodeTasting(t)}`;
export const revealLink = (t: Tasting) => `${inviteLink(t)}/${t.code ?? ''}`;

// ---------- Kóstolási folyamat (bináris beszúrás) ----------

export const newProgress = (phase: Progress['phase'] = 'note'): Progress => ({
  cur: 0, phase, lo: 0, hi: 0, groups: [], cmps: [], notes: {},
});

export const isDone = (p: Progress, n: number) => p.cur >= n;
export const midOf = (p: Progress) => Math.floor((p.lo + p.hi) / 2);
/** akihez most hasonlítunk: a középső csoport első mintája */
export const opponentOf = (p: Progress) => p.groups[midOf(p)]?.[0] ?? null;
/** még legfeljebb ennyi kérdés jön a mostani mintánál */
export const questionsLeft = (p: Progress) => (p.phase === 'compare' ? Math.ceil(Math.log2(p.hi - p.lo + 1)) : 0);

const nextSample = (p: Progress): Progress => ({ ...p, cur: p.cur + 1, phase: 'note', lo: 0, hi: 0 });

export function setNote(p: Progress, note: Note): Progress {
  return { ...p, notes: { ...p.notes, [p.cur]: note } };
}

/** íz-emlékeztető után: az első minta a bázis, a többinél indul a bináris keresés */
export function finishNote(p: Progress): Progress {
  if (p.groups.length === 0) return nextSample({ ...p, groups: [[p.cur]] });
  return { ...p, phase: 'compare', lo: 0, hi: p.groups.length };
}

export function answer(p: Progress, v: Verdict): Progress {
  const mid = midOf(p);
  const y = p.groups[mid][0];
  const cmps = [...p.cmps, { x: p.cur, y, v }];
  if (v === 0) {
    const groups = p.groups.map((g, i) => (i === mid ? [...g, p.cur] : g));
    return nextSample({ ...p, cmps, groups });
  }
  const lo = v > 0 ? p.lo : mid + 1;
  const hi = v > 0 ? mid : p.hi;
  if (lo >= hi) {
    const groups = [...p.groups.slice(0, lo), [p.cur], ...p.groups.slice(lo)];
    return nextSample({ ...p, cmps, groups });
  }
  return { ...p, cmps, lo, hi };
}

// ---------- Pontszámítás ----------

/** pontkülönbség a válaszokhoz (0–10 skálán) */
const DIFF: Record<Verdict, number> = { 2: 2, 1: 0.75, 0: 0, [-1]: -0.75, [-2]: -2 };
const MIN_GAP = 0.2;
const PRIOR_GAP = 0.75;
const PRIOR_W = 0.15;

export type Tier = 'S' | 'A' | 'B' | 'C' | 'D';
export const TIERS: Tier[] = ['S', 'A', 'B', 'C', 'D'];

/** S–D sáv a mezőny saját skáláján; ha mindenki nagyon közel van, mind B */
export function tierFor(s: number, min: number, max: number): Tier {
  const span = max - min;
  if (span < 0.5) return 'B';
  const t = (s - min) / span;
  return t >= 0.85 ? 'S' : t >= 0.62 ? 'A' : t >= 0.38 ? 'B' : t >= 0.15 ? 'C' : 'D';
}

export interface Scored {
  idx: number;
  rank: number;
  /** eltérés az 1. mintától (bázis), pontban */
  delta: number;
  /** 0–10 skála, a bázis 5.0 */
  score: number;
  tier: Tier;
}

/**
 * A szomszédos csoportok közti „hézagokat” becsüljük az összes rögzített összehasonlításból
 * (legkisebb négyzetek, nemnegatív hézagokkal, gyenge előfeltevéssel), így a „sokkal jobb”
 * nagyobb távolságot jelent, és egy-egy következetlen válasz sem borítja fel a sorrendet.
 */
export function computeScores(groups: number[][], cmps: Cmp[]): Scored[] {
  const G = groups.length;
  if (G === 0) return [];
  const groupOf = new Map<number, number>();
  groups.forEach((g, k) => g.forEach((i) => groupOf.set(i, k)));
  const obs = cmps
    .map((c) => ({ a: groupOf.get(c.x)!, b: groupOf.get(c.y)!, d: DIFF[c.v] }))
    .filter((o) => o.a !== undefined && o.b !== undefined && o.a !== o.b)
    // irány: a felső (kisebb indexű) csoport legyen az első, a különbség pozitív
    .map((o) => (o.a < o.b ? { lo: o.a, hi: o.b, d: o.d } : { lo: o.b, hi: o.a, d: -o.d }));

  const gaps = new Array(Math.max(0, G - 1)).fill(PRIOR_GAP);
  for (let it = 0; it < 4000; it++) {
    const grad = gaps.map((g) => 2 * PRIOR_W * (g - PRIOR_GAP));
    for (const o of obs) {
      let s = 0;
      for (let j = o.lo; j < o.hi; j++) s += gaps[j];
      const r = 2 * (s - o.d);
      for (let j = o.lo; j < o.hi; j++) grad[j] += r;
    }
    for (let j = 0; j < gaps.length; j++) gaps[j] = Math.max(MIN_GAP, gaps[j] - 0.02 * grad[j]);
  }

  // csoportpontok: a legjobb csoport 0, lefelé csökken
  const gScore = [0];
  for (let j = 0; j < gaps.length; j++) gScore.push(gScore[j] - gaps[j]);
  const base = gScore[groupOf.get(0) ?? 0];
  const delta = gScore.map((s) => s - base);
  const up = Math.max(0, ...delta);
  const down = Math.max(0, ...delta.map((d) => -d));
  const f = Math.min(1, up > 0 ? 5 / up : 1, down > 0 ? 5 / down : 1);
  const score = delta.map((d) => 5 + d * f);
  const tierOf = (s: number) => tierFor(s, score[G - 1], score[0]);

  const out: Scored[] = [];
  let rank = 1;
  groups.forEach((g, k) => {
    g.forEach((idx) => out.push({ idx, rank, delta: delta[k], score: score[k], tier: tierOf(score[k]) }));
    rank += g.length;
  });
  return out;
}

// ---------- Közös eredmény ----------
// Eredménylink: [verzió 1][kóstoló id 6][minták száma 1][névhossz 1][név UTF-8][mintánként: hely 1, pont×10 1, címkék 3]

const R1 = 1;

export function resultFromProgress(name: string, p: Progress, n: number): Result {
  const rank = new Array(n).fill(n);
  const score = new Array(n).fill(0);
  for (const s of computeScores(p.groups, p.cmps)) {
    rank[s.idx] = s.rank;
    score[s.idx] = Math.round(s.score * 10) / 10;
  }
  const tags = Array.from({ length: n }, (_, i) =>
    (p.notes[i]?.tags ?? []).reduce((m, g) => {
      const k = FLAVOR_TAGS.indexOf(g);
      return k >= 0 && k < 24 ? m | (1 << k) : m;
    }, 0),
  );
  return { name, rank, score, tags, receivedAt: Date.now() };
}

export const tagsOf = (mask: number) => FLAVOR_TAGS.filter((_, k) => mask & (1 << k));

export function encodeResult(tastingId: string, r: Result): string {
  let nm = r.name.trim() || tr('Névtelen');
  while (enc.encode(nm).length > 60) nm = nm.slice(0, -1);
  const name = enc.encode(nm);
  const n = r.rank.length;
  const out = new Uint8Array(1 + 6 + 1 + 1 + name.length + n * 5);
  let o = 0;
  out[o++] = R1;
  out.set(unb64u(tastingId), o);
  o += 6;
  out[o++] = n;
  out[o++] = name.length;
  out.set(name, o);
  o += name.length;
  for (let i = 0; i < n; i++) {
    out[o++] = Math.min(255, r.rank[i]);
    out[o++] = Math.max(0, Math.min(100, Math.round(r.score[i] * 10)));
    out[o++] = r.tags[i] & 0xff;
    out[o++] = (r.tags[i] >> 8) & 0xff;
    out[o++] = (r.tags[i] >> 16) & 0xff;
  }
  return b64u(out);
}

export function decodeResult(s: string): { tastingId: string; result: Result } | null {
  try {
    const b = unb64u(s);
    if (b[0] !== R1 || b.length < 9) return null;
    const tastingId = b64u(b.slice(1, 7));
    const n = b[7];
    const len = b[8];
    let o = 9;
    if (n < MIN_BEERS || n > MAX_BEERS || b.length !== o + len + n * 5) return null;
    const name = dec.decode(b.slice(o, o + len)).trim() || tr('Névtelen');
    o += len;
    const rank: number[] = [], score: number[] = [], tags: number[] = [];
    for (let i = 0; i < n; i++) {
      rank.push(b[o]);
      score.push(b[o + 1] / 10);
      tags.push(b[o + 2] | (b[o + 3] << 8) | (b[o + 4] << 16));
      o += 5;
    }
    if (rank.some((x) => x < 1 || x > n) || score.some((x) => x > 10)) return null;
    return { tastingId, result: { name, rank, score, tags, receivedAt: Date.now() } };
  } catch {
    return null;
  }
}

export const resultLink = (tastingId: string, r: Result) => `${baseUrl()}#/kostolo/r/${encodeResult(tastingId, r)}`;

/** Az összes eredménylink kigyűjtése egy beillesztett szövegből */
export const findResultPayloads = (text: string) =>
  Array.from(text.matchAll(/#\/kostolo\/r\/([A-Za-z0-9_-]+)/g), (m) => m[1]);

/** Eredmény felvétele a listába; azonos név (kis/nagybetű nélkül) esetén felülírja. */
export function addResult(list: Result[], r: Result): { list: Result[]; replaced: boolean } {
  const key = r.name.trim().toLowerCase();
  const replaced = list.some((x) => x.name.trim().toLowerCase() === key);
  return { list: [...list.filter((x) => x.name.trim().toLowerCase() !== key), r], replaced };
}

export interface GroupRow {
  idx: number;
  avg: number;
  sd: number;
  min: number;
  max: number;
  avgRank: number;
  /** hányan tették az első helyre (holtversenyt is beleértve) */
  firsts: number;
  tier: Tier;
  /** leggyakoribb íz-címkék, darabszámmal */
  topTags: { tag: string; n: number }[];
  /** csoportos helyezés (azonos átlagnál holtverseny) */
  place: number;
}

export interface Group {
  rows: GroupRow[];
  /** a két leghasonlóbb ízlésű résztvevő */
  twins: { a: string; b: string; r: number } | null;
  /** az ízlések legnagyobb ellentéte */
  opposites: { a: string; b: string; r: number } | null;
  /** résztvevőnként: egyezés a többiek átlagával (−1…1) */
  agreement: { name: string; r: number | null }[];
}

function pearson(x: number[], y: number[]): number | null {
  const n = x.length;
  const mx = x.reduce((a, b) => a + b, 0) / n;
  const my = y.reduce((a, b) => a + b, 0) / n;
  let sxy = 0, sxx = 0, syy = 0;
  for (let i = 0; i < n; i++) {
    sxy += (x[i] - mx) * (y[i] - my);
    sxx += (x[i] - mx) ** 2;
    syy += (y[i] - my) ** 2;
  }
  return sxx < 1e-9 || syy < 1e-9 ? null : sxy / Math.sqrt(sxx * syy);
}

/**
 * Közös átlaghoz mindenki pontjait a saját átlagára igazítjuk (eltolás 5,0-ra): az 1. minta mindenkinél
 * fix 5,0-s bázis, enélkül a közös eredményben mindig pontosan 5,0 lenne, nulla szórással.
 */
export const centered = (score: number[]) => {
  const m = score.reduce((a, b) => a + b, 0) / score.length;
  return score.map((s) => Math.max(0, Math.min(10, s - m + 5)));
};

export function aggregate(results: Result[], n: number): Group {
  const R = results.length;
  const adj = results.map((r) => centered(r.score));
  const rows: GroupRow[] = Array.from({ length: n }, (_, idx) => {
    const sc = adj.map((a) => a[idx]);
    const avg = R ? sc.reduce((a, b) => a + b, 0) / R : 0;
    const sd = R ? Math.sqrt(sc.reduce((a, b) => a + (b - avg) ** 2, 0) / R) : 0;
    const counts = new Map<string, number>();
    results.forEach((r) => tagsOf(r.tags[idx]).forEach((g) => counts.set(g, (counts.get(g) ?? 0) + 1)));
    return {
      idx, avg, sd,
      min: R ? Math.min(...sc) : 0,
      max: R ? Math.max(...sc) : 0,
      avgRank: R ? results.reduce((a, r) => a + r.rank[idx], 0) / R : 0,
      firsts: results.filter((r) => r.rank[idx] === 1).length,
      tier: 'B' as Tier,
      topTags: Array.from(counts, ([tag, c]) => ({ tag, n: c })).sort((a, b) => b.n - a.n).slice(0, 3),
      place: 0,
    };
  });
  rows.sort((a, b) => b.avg - a.avg || a.avgRank - b.avgRank);
  const max = rows[0]?.avg ?? 0;
  const min = rows[rows.length - 1]?.avg ?? 0;
  rows.forEach((r, i) => {
    r.tier = tierFor(r.avg, min, max);
    const prev = rows[i - 1];
    r.place = prev && Math.abs(prev.avg - r.avg) < 0.05 && Math.abs(prev.avgRank - r.avgRank) < 1e-9 ? prev.place : i + 1;
  });

  let twins: Group['twins'] = null;
  let opposites: Group['opposites'] = null;
  for (let a = 0; a < R; a++)
    for (let b = a + 1; b < R; b++) {
      const r = pearson(results[a].score, results[b].score);
      if (r === null) continue;
      if (!twins || r > twins.r) twins = { a: results[a].name, b: results[b].name, r };
      if (!opposites || r < opposites.r) opposites = { a: results[a].name, b: results[b].name, r };
    }
  if (R < 3) opposites = null;

  const agreement = results.map((r, k) => {
    if (R < 2) return { name: r.name, r: null };
    const others = Array.from({ length: n }, (_, i) =>
      results.reduce((s, x, j) => (j === k ? s : s + x.score[i]), 0) / (R - 1),
    );
    return { name: r.name, r: pearson(r.score, others) };
  });
  return { rows, twins, opposites, agreement };
}
