import type { Preset } from '../data/presets';
import { YEASTS } from '../data/yeasts';
import type { Yeast } from '../types';
import { getStyle, getYeast } from './catalog';
import { t } from '../i18n';

/**
 * Erjesztési hely szerinti ajánló: hűtő nélkül a környezet hőfoka dönti el,
 * milyen sört (milyen élesztővel) érdemes főzni az adott hónapban.
 */

export type Place = 'garage' | 'cellar' | 'room' | 'custom';
export const PLACES: Place[] = ['garage', 'cellar', 'room', 'custom'];

/**
 * Tipikus környezeti hőfok [min, max] °C hónaponként (jan–dec), magyarországi
 * viszonyokra becsülve. Garázs: fűtetlen, házhoz épített; pince: földbe süllyesztett;
 * lakás: fűtött télen, hűtetlen nyáron.
 */
const AMBIENT: Record<Exclude<Place, 'custom'>, [number, number][]> = {
  garage: [[0, 6], [1, 7], [5, 11], [9, 15], [13, 19], [17, 23], [19, 26], [19, 26], [15, 21], [10, 16], [5, 11], [1, 7]],
  cellar: [[7, 10], [7, 10], [8, 11], [9, 12], [11, 14], [12, 16], [14, 17], [14, 17], [13, 16], [11, 14], [9, 12], [8, 11]],
  room: [[19, 22], [19, 22], [19, 22], [20, 23], [21, 24], [23, 26], [24, 28], [24, 28], [22, 25], [20, 23], [19, 22], [19, 22]],
};

export function placeLabel(p: Place): string {
  switch (p) {
    case 'garage': return t('Garázs');
    case 'cellar': return t('Pince');
    case 'room': return t('Lakás (szobahő)');
    default: return t('Saját tartomány');
  }
}

export const placeIcon: Record<Place, string> = { garage: '🚗', cellar: '🪨', room: '🏠', custom: '🎛️' };

export function ambientFor(place: Place, month: number, custom: [number, number]): [number, number] {
  return place === 'custom' ? custom : AMBIENT[place][month];
}

/**
 * Az erjedés hőt termel: egy 20 L-es fermentor a csúcson 2-4 °C-kal melegebb a környezetnél.
 * A sör hőfoka így nagyjából [környezet min + 1, környezet max + 3].
 */
export function beerTemp(ambient: [number, number]): [number, number] {
  return [ambient[0] + 1, ambient[1] + 3];
}

export type FitLevel = 'ideal' | 'ok' | 'cold' | 'hot';

/** Mennyire illik az élesztő ajánlott tartománya a sör várható hőfokához. */
export function yeastFit(y: Yeast, beer: [number, number]): FitLevel {
  const [lo, hi] = beer;
  const [ylo, yhi] = y.temp;
  // 1 °C tűrés mindkét oldalon
  if (lo >= ylo - 1 && hi <= yhi + 1) return 'ideal';
  // „figyelni kell”: legalább félig átfed, vagy legfeljebb 3 °C-kal lóg ki – egy hűvösebb sarok, vizes kád vagy takaró megoldja
  const overlap = Math.min(hi, yhi) - Math.max(lo, ylo);
  if (overlap >= (hi - lo) / 2 || (lo >= ylo - 3 && hi <= yhi + 3)) return 'ok';
  return (lo + hi) / 2 < (ylo + yhi) / 2 ? 'cold' : 'hot';
}

const RANK: Record<FitLevel, number> = { ideal: 0, ok: 1, cold: 2, hot: 2 };

export interface PresetFit {
  /** a recept saját élesztőjével */
  own: FitLevel;
  /** jobb, stílushű élesztő, ha a sajátja nem ideális */
  swap?: { yeast: Yeast; fit: FitLevel };
  /** a legjobb elérhető (saját vagy csere) */
  best: FitLevel;
  /** rendezéshez: kisebb = jobb */
  score: number;
}

/** Hasonlóság az eredeti élesztőhöz (karakter megtartása). */
const likeness = (a: Yeast, b: Yeast) =>
  (a.kind === b.kind ? 0 : 6) + Math.abs(a.ester - b.ester) + Math.abs(a.phenol - b.phenol);

export function presetFit(p: Preset, beer: [number, number]): PresetFit {
  const y = getYeast(p.yeast);
  if (!y) return { own: 'ok', best: 'ok', score: 5 };
  const own = yeastFit(y, beer);
  const mid = (beer[0] + beer[1]) / 2;
  const dist = Math.abs(mid - (y.temp[0] + y.temp[1]) / 2);
  if (own === 'ideal') return { own, best: own, score: dist / 100 };

  const kinds = getStyle(p.styleId)?.yeast ?? [y.kind];
  const alts = YEASTS.filter((a) => a.id !== y.id && kinds.includes(a.kind))
    .map((a) => ({ yeast: a, fit: yeastFit(a, beer) }))
    .filter((a) => RANK[a.fit] < RANK[own])
    .sort((a, b) => RANK[a.fit] - RANK[b.fit] || likeness(y, a.yeast) - likeness(y, b.yeast));
  const swap = alts[0];
  const best = swap ? swap.fit : own;
  // csere esetén kis büntetés, hogy a saját élesztővel működő receptek előrébb legyenek
  const score = RANK[best] * 10 + (swap ? 3 : 0) + dist / 100;
  return { own, swap, best, score };
}

/** Praktikus tipp a hely és a hőfok alapján. */
export function climateTip(place: Place, beer: [number, number]): string {
  const [lo, hi] = beer;
  if (hi > 26) return t('Meleg van: a fermentort tedd vizes kádba, és tekerj rá nedves törölközőt, vagy cserélj benne naponta fagyasztott PET-palackot – így 3-6 °C-kal hűvösebb lesz. Kveik és saison élesztővel viszont épp ez az ideális.');
  if (lo < 10) return t('Hideg van: ale-hez kell egy fűtőöv vagy akváriumfűtő (vizes kádban) és egy hőfokszabályzó. Fűtés nélkül csak lager élesztő jöhet szóba – a lassú, hideg erjedés épp jót tesz neki.');
  if (place === 'cellar' && hi <= 16) return t('A pince stabil hőfoka ideális: a lager itt hűtő nélkül is tisztán erjed.');
  return t('Az első 3 nap a legfontosabb: ekkor melegszik a sör a legjobban. Egy hőmérős matrica a fermentoron sokat segít.');
}
