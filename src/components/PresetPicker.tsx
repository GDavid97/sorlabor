import { useMemo, useState } from 'react';
import { PRESETS, LEVEL_ORDER, type Preset } from '../data/presets';
import { recipeFromPreset } from '../lib/presets';
import { computeStats } from '../lib/calc';
import { getStyle } from '../lib/catalog';
import { FAMILY_LABEL, FEATURED, isFlavored, presetFamily, type Family } from '../lib/presetMeta';
import { BeerGlass } from './Results';
import { fmt, fmtSG } from './ui';
import { t, locale } from '../i18n';
import { ambientFor, beerTemp, climateTip, PLACES, placeIcon, placeLabel, presetFit, type FitLevel, type Place, type PresetFit } from '../lib/climate';
import { getYeast } from '../lib/catalog';
import { levelName, presetDesc, presetName, styleName } from '../lib/names';

type Cat = 'all' | 'style' | 'flavored' | 'climate' | Family;
type Level = 'all' | Preset['level'];

/** Beépített receptek galériája – kategória- és szintszűrővel, kereséssel. */
export function PresetPicker({
  onPick,
  styleId,
  limit,
  compact,
}: {
  onPick: (p: Preset) => void;
  styleId?: string | null;
  limit?: number;
  compact?: boolean;
}) {
  const hasStyleMatch = !!styleId && PRESETS.some((p) => p.styleId === styleId);
  const [cat, setCat] = useState<Cat>(hasStyleMatch ? 'style' : 'all');
  const [level, setLevel] = useState<Level>('all');
  const [q, setQ] = useState('');
  const [climate, setClimateState] = useState<ClimatePrefs>(loadClimate);
  const [showAll, setShowAll] = useState(false);
  const setClimate = (c: Partial<ClimatePrefs>) =>
    setClimateState((prev) => {
      const next = { ...prev, ...c };
      saveClimate(next);
      return next;
    });
  const ambient = ambientFor(climate.place, climate.month, climate.custom);
  const [beerLo, beerHi] = beerTemp(ambient);

  const rows = useMemo(
    () =>
      PRESETS.map((p) => ({
        p,
        s: computeStats(recipeFromPreset(p)),
        style: getStyle(p.styleId),
        family: presetFamily(p),
        flavored: isFlavored(p),
        featured: FEATURED.indexOf(p.id),
      })),
    [],
  );

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: rows.length, flavored: rows.filter((r) => r.flavored).length };
    rows.forEach((r) => (c[r.family] = (c[r.family] ?? 0) + 1));
    return c;
  }, [rows]);

  const fits = useMemo(() => {
    const m = new Map<string, PresetFit>();
    if (cat === 'climate') rows.forEach((r) => m.set(r.p.id, presetFit(r.p, [beerLo, beerHi])));
    return m;
  }, [cat, rows, beerLo, beerHi]);
  const unsuitable = cat === 'climate' ? rows.filter((r) => isBad(fits.get(r.p.id)!.best)).length : 0;

  let list = rows.filter(
    (r) =>
      (cat === 'all'
        ? true
        : cat === 'style'
          ? r.p.styleId === styleId
          : cat === 'flavored'
            ? r.flavored
            : cat === 'climate'
              ? showAll || !isBad(fits.get(r.p.id)!.best)
              : r.family === cat) &&
      (level === 'all' || r.p.level === level) &&
      (!q || `${presetName(r.p)} ${r.style ? styleName(r.style) : ''} ${presetDesc(r.p)}`.toLowerCase().includes(q.toLowerCase())),
  );
  // kiemeltek elöl, aztán szint szerint
  list = list.sort((a, b) => {
    if (cat === 'climate') return fits.get(a.p.id)!.score - fits.get(b.p.id)!.score || LEVEL_ORDER[a.p.level] - LEVEL_ORDER[b.p.level];
    const fa = a.featured < 0 ? 99 : a.featured;
    const fb = b.featured < 0 ? 99 : b.featured;
    return cat === 'all' && !q ? fa - fb || LEVEL_ORDER[a.p.level] - LEVEL_ORDER[b.p.level] : LEVEL_ORDER[a.p.level] - LEVEL_ORDER[b.p.level];
  });
  if (limit) list = list.slice(0, limit);

  return (
    <div className={`preset-gallery ${compact ? 'compact' : ''}`}>
      {!compact && (
        <div className="preset-filters">
          <div className="chips" style={{ margin: 0 }}>
            <button className={`chip ${cat === 'all' ? 'active' : ''}`} onClick={() => setCat('all')}>{t('Mind')} <span className="chip-n">{counts.all}</span></button>
            {hasStyleMatch && <button className={`chip ${cat === 'style' ? 'active' : ''}`} onClick={() => setCat('style')}>★ {t('Célstílushoz')}</button>}
            <button className={`chip climate ${cat === 'climate' ? 'active' : ''}`} onClick={() => setCat('climate')} title={t('Hűtő nélkül: az erjesztés helye és az évszak szerint ajánl')}>🌡️ {t('Hőfok szerint')}</button>
            <button className={`chip flavored ${cat === 'flavored' ? 'active' : ''}`} onClick={() => setCat('flavored')}>🍒 {t('Ízesített')} <span className="chip-n">{counts.flavored}</span></button>
            {(Object.keys(FAMILY_LABEL) as Family[]).map((f) => (
              <button key={f} className={`chip ${cat === f ? 'active' : ''}`} onClick={() => setCat(f)}>
                {t(FAMILY_LABEL[f])} <span className="chip-n">{counts[f] ?? 0}</span>
              </button>
            ))}
          </div>
          <div className="row" style={{ gap: 8 }}>
            <div className="chips" style={{ margin: 0 }}>
              {(['all', 'kezdő', 'haladó', 'profi'] as const).map((l) => (
                <button key={l} className={`chip ${level === l ? 'active' : ''}`} onClick={() => setLevel(l)}>{l === 'all' ? t('Minden szint') : levelName(l)}</button>
              ))}
            </div>
            <span className="spacer" />
            <input className="input" style={{ maxWidth: 260 }} placeholder={t('Keresés a receptekben…')} value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          {cat === 'climate' && (
            <div className="climate-panel">
              <div className="climate-row">
                <span className="small muted">{t('Hol erjesztesz?')}</span>
                <div className="chips" style={{ margin: 0 }}>
                  {PLACES.map((pl) => (
                    <button key={pl} className={`chip ${climate.place === pl ? 'active' : ''}`} onClick={() => setClimate({ place: pl })}>
                      {placeIcon[pl]} {placeLabel(pl)}
                    </button>
                  ))}
                </div>
              </div>
              <div className="climate-row">
                {climate.place === 'custom' ? (
                  <label className="small muted climate-field">
                    {t('Környezet')}
                    <input className="input" type="number" min={-5} max={40} value={climate.custom[0]} aria-label={t('Legalacsonyabb')}
                      onChange={(e) => setClimate({ custom: clampRange(+e.target.value, climate.custom[1], 0) })} />
                    –
                    <input className="input" type="number" min={-5} max={40} value={climate.custom[1]} aria-label={t('Legmagasabb')}
                      onChange={(e) => setClimate({ custom: clampRange(climate.custom[0], +e.target.value, 1) })} />
                    °C
                  </label>
                ) : (
                  <label className="small muted climate-field">
                    {t('Hónap')}
                    <select className="select" value={climate.month} onChange={(e) => setClimate({ month: +e.target.value })}>
                      {Array.from({ length: 12 }, (_, i) => (
                        <option key={i} value={i}>
                          {monthName(i)}{i === new Date().getMonth() ? ` (${t('most')})` : ''}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                <div className="climate-temps small">
                  <span>{t('Környezet')} <b>{ambient[0]}–{ambient[1]} °C</b></span>
                  <span aria-hidden>→</span>
                  <span title={t('Az erjedés hőt termel: a sör a csúcson 2-4 °C-kal melegebb a környezetnél.')}>
                    {t('a sör erjedés közben')} <b>~{beerLo}–{beerHi} °C</b>
                  </span>
                </div>
              </div>
              <p className="small muted" style={{ margin: 0 }}>💡 {climateTip(climate.place, [beerLo, beerHi])}</p>
              {unsuitable > 0 && (
                <button className="btn sm ghost" style={{ alignSelf: 'flex-start' }} onClick={() => setShowAll((v) => !v)}>
                  {showAll ? t('Csak az ajánlottak') : t('A most nem ajánlott {n} recept is', { n: unsuitable })}
                </button>
              )}
            </div>
          )}
        </div>
      )}
      {list.length === 0 && (
        <div className="empty">
          {cat === 'climate' && !q && level === 'all'
            ? t('Ezen a hőfokon hűtés vagy fűtés nélkül egyik recept sem erjedne jól. Nézd meg a fenti tippet, vagy válassz másik helyet / hónapot.')
            : t('Nincs a szűrésnek megfelelő recept.')}
        </div>
      )}
      <div className={`preset-grid ${compact ? 'compact' : ''}`}>
        {list.map(({ p, s, style, flavored }) => {
          const fit = cat === 'climate' ? fits.get(p.id) : undefined;
          const swapYeast = fit?.swap?.yeast;
          return (
          <button
            className={`preset ${fit && isBad(fit.best) ? 'unsuitable' : ''}`}
            key={p.id}
            onClick={() => onPick(swapYeast ? { ...p, yeast: swapYeast.id } : p)}
            title={swapYeast ? t('Betöltés {yeast} élesztővel', { yeast: swapYeast.name }) : t('Betöltés szerkeszthető receptként')}
          >
            <div className="preset-glass" style={{ background: `radial-gradient(circle at 50% 70%, ${glow(s.srm)}, transparent 70%)` }}>
              <BeerGlass srm={s.srm} size={compact ? 34 : 48} />
            </div>
            <div className="preset-body">
              <strong className="preset-name">{presetName(p)}</strong>
              <div className="small muted">{style?.code} · {style ? styleName(style) : ''}</div>
              <div className="preset-badges">
                <span className={`badge lvl-${p.level}`}>{levelName(p.level)}</span>
                {flavored && <span className="badge flavored">🍒 {t('ízesített')}</span>}
                {p.method === 'extract' && <span className="badge info">{t('kivonatos')}</span>}
                {fit && <FitBadge fit={fit} yeastId={p.yeast} />}
              </div>
              {swapYeast && (
                <div className="small climate-swap">
                  🔁 {t('{from} helyett {to} ({lo}–{hi} °C)', { from: getYeast(p.yeast)?.name ?? '', to: swapYeast.name, lo: swapYeast.temp[0], hi: swapYeast.temp[1] })}
                </div>
              )}
              {!compact && <div className="small preset-desc">{presetDesc(p)}</div>}
              <div className="preset-stats">
                <span><b>{fmt(s.abv, 1)}%</b></span>
                <span>{fmt(s.ibu, 0)} IBU</span>
                <span>{fmt(s.ebc, 0)} EBC</span>
                {!compact && <span>OG {fmtSG(s.og)}</span>}
              </div>
            </div>
            <span className="preset-go" aria-hidden>→</span>
          </button>
          );
        })}
      </div>
    </div>
  );
}

/** a pohár mögötti halvány fény a sör színéből */
function glow(srm: number) {
  const a = srm < 8 ? '242,169,59' : srm < 20 ? '200,100,20' : '120,40,10';
  return `rgba(${a},0.22)`;
}

// ---------- Hőfok szerinti ajánló ----------

interface ClimatePrefs {
  place: Place;
  month: number;
  custom: [number, number];
}

const CLIMATE_KEY = 'sorlabor.climate.v1';

function loadClimate(): ClimatePrefs {
  const month = new Date().getMonth();
  const def: ClimatePrefs = { place: 'garage', month, custom: [16, 20] };
  try {
    const raw = JSON.parse(localStorage.getItem(CLIMATE_KEY) ?? 'null');
    if (!raw) return def;
    // a hónap mindig az aktuálisról indul; a hely és a saját tartomány megmarad
    const custom = Array.isArray(raw.custom) && raw.custom.length === 2 && raw.custom.every(Number.isFinite) ? raw.custom : def.custom;
    return { place: PLACES.includes(raw.place) ? raw.place : def.place, month, custom };
  } catch {
    return def;
  }
}

function saveClimate(c: ClimatePrefs) {
  try {
    localStorage.setItem(CLIMATE_KEY, JSON.stringify({ place: c.place, custom: c.custom }));
  } catch {
    /* tárhely nem elérhető */
  }
}

/** Saját tartomány: a módosított végpont tolja a másikat, -5…40 °C között. */
function clampRange(lo: number, hi: number, changed: 0 | 1): [number, number] {
  const c = (n: number) => Math.max(-5, Math.min(40, Number.isFinite(n) ? Math.round(n) : 0));
  let a = c(lo);
  let b = c(hi);
  if (a > b) {
    if (changed === 0) b = a;
    else a = b;
  }
  return [a, b];
}

const isBad = (f: FitLevel) => f === 'cold' || f === 'hot';

function monthName(i: number) {
  const s = new Date(2026, i, 1).toLocaleString(locale(), { month: 'long' });
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function FitBadge({ fit, yeastId }: { fit: PresetFit; yeastId: string }) {
  const y = getYeast(yeastId);
  const range = y ? ` (${y.temp[0]}–${y.temp[1]} °C)` : '';
  if (fit.own === 'ideal')
    return <span className="badge ok" title={t('Az élesztő tartománya{range} lefedi a várható hőfokot.', { range })}>✓ {t('ideális most')}</span>;
  if (fit.swap) return <span className={`badge ${fit.best === 'ideal' ? 'ok' : 'warn'}`}>🔁 {t('élesztőcserével')}</span>;
  if (fit.own === 'ok')
    return <span className="badge warn" title={t('Az élesztő tartománya{range} csak részben fedi a várható hőfokot – figyeld a hőmérőt.', { range })}>≈ {t('figyelni kell')}</span>;
  return fit.own === 'cold' ? (
    <span className="badge cold" title={t('Az élesztőnek{range} ez túl hideg – fűtés kell.', { range })}>❄ {t('túl hideg')}</span>
  ) : (
    <span className="badge hot" title={t('Az élesztőnek{range} ez túl meleg – hűtés kell.', { range })}>🔥 {t('túl meleg')}</span>
  );
}
