import { useEffect, useMemo, useRef, useState } from 'react';
import qrcode from 'qrcode-generator';
import '../styles.css';
import './tasting.css';
import { LANGS, brand, getLang, locale, setLang, t, type Lang } from '../i18n';
import { useTheme } from '../lib/theme';
import {
  defaultBeers, tagLabel, FLAVOR_TAGS, MAX_BEERS, MIN_BEERS, TIERS,
  animalOf, answer, computeScores, createTasting, decodeTasting, decryptBeers, finishNote, formatCode,
  inviteLink, isDone, loadDraftBeers, loadSaved, newProgress, normCode, opponentOf, questionsLeft, revealLink,
  sampleCount, setNote, storeDraftBeers, storeSaved,
  addResult, aggregate, decodeResult, findResultPayloads, loadName, resultFromProgress, resultLink, storeName, tagsOf,
  type Note, type Progress, type Result, type Saved, type Tasting as TastingT, type Tier, type Verdict,
} from '../lib/tasting';

// ---------- Segédek ----------

const label = (tz: TastingT, i: number) => {
  const a = animalOf(tz, i);
  return `#${i + 1} ${a.emoji} ${a.name}`;
};

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch {
      return false;
    }
  }
}

const hasProgress = (s: Saved) => s.progress.cur > 0 || Object.keys(s.progress.notes).length > 0;

const fmtScore = (n: number) => n.toLocaleString(locale(), { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const fmtDelta = (n: number) => (Math.abs(n) < 0.05 ? `±${fmtScore(0)}` : `${n > 0 ? '+' : '−'}${fmtScore(Math.abs(n))}`);

function NoteLine({ note }: { note?: Note }) {
  if (!note || (!note.text.trim() && note.tags.length === 0)) return null;
  return (
    <div className="tz-note">
      {note.tags.map((g) => <span key={g} className="tz-tag">{tagLabel(g)}</span>)}
      {note.text.trim() && <span className="tz-note-text">„{note.text.trim()}”</span>}
    </div>
  );
}

function SampleName({ tz, i, big }: { tz: TastingT; i: number; big?: boolean }) {
  const a = animalOf(tz, i);
  return (
    <span className={`tz-name ${big ? 'big' : ''}`}>
      <span className="tz-emoji" aria-hidden>{a.emoji}</span>
      <span>
        <small>#{i + 1}</small> {a.name}
      </span>
    </span>
  );
}

// ---------- QR ----------

function QrCode({ text }: { text: string }) {
  const path = useMemo(() => {
    const qr = qrcode(0, 'L');
    qr.addData(text);
    qr.make();
    const n = qr.getModuleCount();
    let d = '';
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) d += `M${c + 2} ${r + 2}h1v1h-1z`;
    return { d, size: n + 4 };
  }, [text]);
  return (
    <svg className="tz-qr" viewBox={`0 0 ${path.size} ${path.size}`} role="img" aria-label={t('QR-kód a meghívó linkhez')} shapeRendering="crispEdges">
      <rect width={path.size} height={path.size} fill="#fff" />
      <path d={path.d} fill="#000" />
    </svg>
  );
}

// ---------- Beállító képernyő ----------

function Setup({ onStart }: { onStart: (title: string, beers: string[]) => Promise<void> }) {
  const [title, setTitle] = useState(t('Vakteszt sörkóstoló'));
  const [beers, setBeers] = useState<string[]>(loadDraftBeers);
  const [busy, setBusy] = useState(false);
  const listRef = useRef<HTMLOListElement>(null);

  useEffect(() => storeDraftBeers(beers), [beers]);

  const clean = beers.map((b) => b.trim()).filter(Boolean);
  const dupes = clean.filter((b, i) => clean.findIndex((x) => x.toLowerCase() === b.toLowerCase()) !== i);
  const canStart = clean.length >= MIN_BEERS && clean.length <= MAX_BEERS && !busy;

  const add = () => {
    if (beers.length >= MAX_BEERS) return;
    setBeers([...beers, '']);
    setTimeout(() => listRef.current?.querySelector<HTMLInputElement>('li:last-child input')?.focus(), 0);
  };

  const start = async () => {
    setBusy(true);
    try {
      await onStart(title.trim() || t('Vakteszt sörkóstoló'), clean);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="tz-setup">
      <section className="card">
        <h2>🍻 {t('Új vakteszt')}</h2>
        <label className="tz-field">
          <span>{t('A kóstoló neve')}</span>
          <input className="input" value={title} maxLength={80} onChange={(e) => setTitle(e.target.value)} />
        </label>

        <div className="card-head tz-list-head">
          <h3>{t('Sörök ({n})', { n: clean.length })}</h3>
          <div className="tz-row">
            <button className="btn sm" onClick={() => { if (confirm(t('Visszaállítod az alap {n} sörös listát?', { n: defaultBeers().length }))) setBeers(defaultBeers()); }}>↺ {t('Alaplista')}</button>
            <button className="btn sm" onClick={() => { if (confirm(t('Kiüríted a listát?'))) setBeers(['', '']); }}>🧹 {t('Ürítés')}</button>
          </div>
        </div>
        <ol className="tz-beers" ref={listRef}>
          {beers.map((b, i) => (
            <li key={i}>
              <span className="tz-idx">{i + 1}.</span>
              <input
                className="input"
                value={b}
                placeholder={t('Pontos sörnév, pl. Soproni Klasszikus')}
                aria-label={t('{n}. sör neve', { n: i + 1 })}
                onChange={(e) => setBeers(beers.map((x, j) => (j === i ? e.target.value : x)))}
                onKeyDown={(e) => { if (e.key === 'Enter' && i === beers.length - 1) add(); }}
              />
              <button className="icon-btn" aria-label={t('Törlés')} title={t('Törlés')} onClick={() => setBeers(beers.filter((_, j) => j !== i))}>✕</button>
            </li>
          ))}
        </ol>
        <button className="btn" onClick={add} disabled={beers.length >= MAX_BEERS}>＋ {t('Sör hozzáadása')}</button>
        {dupes.length > 0 && <p className="tz-warn">⚠ {t('Kétszer szerepel: {names}', { names: Array.from(new Set(dupes)).join(', ') })}</p>}
        {clean.length < MIN_BEERS && <p className="tz-warn">{t('Legalább {n} sör kell.', { n: MIN_BEERS })}</p>}

        <div className="tz-start">
          <button className="btn primary big-btn" disabled={!canStart} onClick={() => void start()}>
            {busy ? t('Keverés…') : `🎲 ${t('Vakteszt indítása')}`}
          </button>
        </div>
      </section>

      <aside className="card tz-how">
        <h2>{t('Hogyan működik?')}</h2>
        <ol>
          <li>{t('Az app összekeveri a söröket, és mindegyik kap egy sorszámot meg egy állatos fantázianevet.')}</li>
          <li>{t('A meghívó linket (vagy QR-kódot) megosztod a kóstolókkal – mindenki ugyanazokat a neveket látja, ugyanabban a sorrendben.')}</li>
          <li>{t('A valódi sörnevek titkosítva vannak a linkben. A „Szervezői puska” alapján töltöd a poharakat.')}</li>
          <li>{t('Mindenki a saját telefonján rangsorol: minden új mintát pár kérdéssel hasonlít a korábbiakhoz.')}</li>
          <li>{t('A végén bemondod a feloldó kódot – ekkor mindenkinél egyszerre lepleződnek le a sörök.')}</li>
        </ol>
        <p className="muted small">{t('Nincs szerver és nincs regisztráció: a link # utáni része sosem jut el a szerverhez, minden adat a böngészőkben marad.')}</p>
      </aside>
    </div>
  );
}

// ---------- Modálok ----------

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="modal-bg" onClick={onClose}>
      <div className="modal tz-modal" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="card-head">
          <h2 className="tz-modal-title">{title}</h2>
          <button className="btn ghost" onClick={onClose} aria-label={t('Bezárás')}>✕</button>
        </div>
        {children}
      </div>
    </div>
  );
}

function ShareModal({ tz, onClose, toast }: { tz: TastingT; onClose: () => void; toast: (s: string) => void }) {
  const link = inviteLink(tz);
  const canShare = typeof navigator.share === 'function';
  const share = async () => {
    try {
      await navigator.share({ title: tz.title, text: t('Gyere kóstolni: {title} 🍻', { title: tz.title }), url: link });
    } catch {
      /* megszakítva */
    }
  };
  const copy = async (s: string, msg: string) => toast((await copyText(s)) ? msg : t('Nem sikerült másolni – jelöld ki és másold kézzel.'));
  return (
    <Modal title={`🔗 ${t('Meghívó a kóstolóra')}`} onClose={onClose}>
      <div className="tz-share">
        <QrCode text={link} />
        <div className="tz-share-side">
          <p>{t('Olvassák be a QR-kódot, vagy küldd el nekik a linket. Mindenki ugyanazokat a fantázianeveket látja, ugyanabban a sorrendben.')}</p>
          <input className="input tz-link" readOnly value={link} onFocus={(e) => e.target.select()} aria-label={t('Meghívó link')} />
          <div className="tz-row">
            {canShare && <button className="btn primary" onClick={() => void share()}>📤 {t('Megosztás')}</button>}
            <button className={`btn ${canShare ? '' : 'primary'}`} onClick={() => void copy(link, t('Link másolva ✓'))}>📋 {t('Link másolása')}</button>
          </div>
          <div className="tz-code-box">
            <small>{t('Feloldó kód – csak a végén mondd be!')}</small>
            <strong>{formatCode(tz.code ?? '')}</strong>
          </div>
          <p className="muted small">{t('A valódi sörnevek titkosítva vannak a linkben, ezzel a kóddal oldhatók fel. Ha valaki nincs ott a leleplezésnél, küldd el neki a leleplező linket (benne van a kód is).')}</p>
          <button className="btn sm" onClick={() => { if (confirm(t('A leleplező link azonnal megmutatja a valódi sörneveket. Csak a kóstolás után küldd el! Másolod?'))) void copy(revealLink(tz), t('Leleplező link másolva ✓')); }}>
            🔓 {t('Leleplező link másolása')}
          </button>
        </div>
      </div>
    </Modal>
  );
}

function KeyModal({ tz, onClose, toast }: { tz: TastingT; onClose: () => void; toast: (s: string) => void }) {
  const n = sampleCount(tz);
  const labelsText = Array.from({ length: n }, (_, i) => label(tz, i)).join('\n');
  return (
    <Modal title={`🕵️ ${t('Szervezői puska & címkék')}`} onClose={onClose}>
      <h3 className="tz-h3">{t('Töltési kulcs')}</h3>
      <table className="tz-table">
        <thead>
          <tr><th>#</th><th>{t('Kódnév')}</th><th>{t('Valódi sör')}</th></tr>
        </thead>
        <tbody>
          {Array.from({ length: n }, (_, i) => (
            <tr key={i}>
              <td>{i + 1}</td>
              <td>{animalOf(tz, i).emoji} {animalOf(tz, i).name}</td>
              <td><strong>{tz.beers?.[i] ?? '—'}</strong></td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="muted small">{t('Feloldó kód')}: <strong>{formatCode(tz.code ?? '')}</strong></p>

      <h3 className="tz-h3">{t('Pohárcímkék (valódi név nélkül)')}</h3>
      <div className="tz-labels">
        {Array.from({ length: n }, (_, i) => (
          <div key={i} className="tz-label-card">
            <span className="tz-emoji">{animalOf(tz, i).emoji}</span>
            <strong>#{i + 1}</strong>
            <span>{animalOf(tz, i).name}</span>
          </div>
        ))}
      </div>
      <div className="tz-row">
        <button className="btn" onClick={async () => toast((await copyText(labelsText)) ? t('Címkék másolva ✓') : t('Nem sikerült másolni – jelöld ki és másold kézzel.'))}>📋 {t('Címkék másolása')}</button>
        <button className="btn primary" onClick={() => setTimeout(() => window.print(), 50)}>🖨 {t('Címkék nyomtatása')}</button>
      </div>
    </Modal>
  );
}

// ---------- Élő vak-rangsor ----------

function LiveRanking({ tz, p, revealed, hot }: { tz: TastingT; p: Progress; revealed: boolean; hot: number[] }) {
  let rank = 1;
  return (
    <aside className="card tz-live">
      <h2>📊 {t('Élő vak-rangsor')}</h2>
      {p.groups.length === 0 ? (
        <p className="muted">{t('Az első minta lesz a viszonyítási alap. Ahogy haladsz, itt épül a rangsorod.')}</p>
      ) : (
        <ol className="tz-rank">
          {p.groups.map((g, k) => {
            const r = rank;
            rank += g.length;
            return (
              <li key={k} className={g.length > 1 ? 'tie' : ''}>
                <span className="tz-rank-n">{r}.</span>
                <div className="tz-rank-items">
                  {g.map((i) => (
                    <div key={i} className={`tz-rank-item ${hot.includes(i) ? 'hot' : ''}`}>
                      <SampleName tz={tz} i={i} />
                      {revealed && tz.beers && <div className="tz-real">{tz.beers[i]}</div>}
                      <NoteLine note={p.notes[i]} />
                    </div>
                  ))}
                  {g.length > 1 && <span className="tz-tie-badge">{t('holtverseny')}</span>}
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </aside>
  );
}

// ---------- Kóstolási lépések ----------

const VERDICTS: { v: Verdict; label: string; cls: string }[] = [
  { v: 2, label: 'Sokkal jobb', cls: 'v-much-better' },
  { v: 1, label: 'Kicsivel jobb', cls: 'v-better' },
  { v: 0, label: 'Ugyanolyan jó', cls: 'v-same' },
  { v: -1, label: 'Kicsivel rosszabb', cls: 'v-worse' },
  { v: -2, label: 'Sokkal rosszabb', cls: 'v-much-worse' },
];

function NoteStep({ tz, p, onNext }: { tz: TastingT; p: Progress; onNext: (note: Note) => void }) {
  const [text, setText] = useState(p.notes[p.cur]?.text ?? '');
  const [tags, setTags] = useState<string[]>(p.notes[p.cur]?.tags ?? []);
  const first = p.groups.length === 0;
  const toggle = (g: string) => setTags(tags.includes(g) ? tags.filter((x) => x !== g) : [...tags, g]);
  return (
    <section className="card tz-step">
      <div className="tz-step-kicker">{t('{k}. minta · összesen {n}', { k: p.cur + 1, n: sampleCount(tz) })}</div>
      <SampleName tz={tz} i={p.cur} big />
      <p className="muted">{first ? t('Kóstold meg! Ez lesz a viszonyítási bázis (5,0 pont) – a többit hozzá és egymáshoz méred.') : t('Kóstold meg, és jegyezd fel, mire emlékeztet – a következő kérdéseknél segíteni fog.')}</p>
      <label className="tz-field">
        <span>💭 {t('Íz-emlékeztető magadnak')}</span>
        <textarea className="input" rows={2} value={text} maxLength={200} placeholder={t('pl. olyan, mint a nyári strandsör, kicsit fémes utóíz')} onChange={(e) => setText(e.target.value)} />
      </label>
      <div className="chips">
        {FLAVOR_TAGS.map((g) => (
          <button key={g} className={`chip ${tags.includes(g) ? 'active' : ''}`} aria-pressed={tags.includes(g)} onClick={() => toggle(g)}>{tagLabel(g)}</button>
        ))}
      </div>
      <div className="tz-step-actions">
        <button className="btn primary big-btn" onClick={() => onNext({ text: text.trim(), tags })}>
          {first ? t('Mehet a következő minta →') : t('Összehasonlítás →')}
        </button>
      </div>
    </section>
  );
}

function CompareStep({ tz, p, onAnswer }: { tz: TastingT; p: Progress; onAnswer: (v: Verdict) => void }) {
  const opp = opponentOf(p)!;
  const cur = animalOf(tz, p.cur);
  const other = animalOf(tz, opp);
  const left = questionsLeft(p);
  return (
    <section className="card tz-step">
      <div className="tz-step-kicker">
        {t('{k}. minta helyének keresése', { k: p.cur + 1 })} · {left <= 1 ? t('utolsó kérdés') : t('még legfeljebb {n} kérdés', { n: left })}
      </div>
      <div className="tz-versus">
        <div className="tz-vs-card now">
          <SampleName tz={tz} i={p.cur} big />
          <NoteLine note={p.notes[p.cur]} />
        </div>
        <div className="tz-vs" aria-hidden>vs</div>
        <div className="tz-vs-card">
          <SampleName tz={tz} i={opp} big />
          <NoteLine note={p.notes[opp]} />
        </div>
      </div>
      <h3 className="tz-question">
        {t('Milyen a(z) {a} a(z) {b} mintához képest?', { a: `${cur.emoji} ${cur.name}`, b: `${other.emoji} ${other.name}` })}
      </h3>
      <div className="tz-verdicts">
        {VERDICTS.map((v) => (
          <button key={v.v} className={`tz-verdict ${v.cls}`} onClick={() => onAnswer(v.v)}>{t(v.label)}</button>
        ))}
      </div>
    </section>
  );
}

function DoneStep({ tz, onReveal }: { tz: TastingT; onReveal: (code: string) => Promise<boolean> }) {
  const [code, setCode] = useState(tz.code ? formatCode(tz.code) : '');
  const [err, setErr] = useState(false);
  const [busy, setBusy] = useState(false);
  const host = tz.role === 'host';
  const submit = async () => {
    setBusy(true);
    setErr(false);
    const ok = await onReveal(code);
    setBusy(false);
    if (!ok) setErr(true);
  };
  return (
    <section className="card tz-step tz-done">
      <div className="tz-done-icon" aria-hidden>🏁</div>
      <h2>{t('Minden minta a helyén!')}</h2>
      {host ? (
        <>
          <p>{t('Ha mindenki végzett, mondd be a feloldó kódot – a résztvevők ezzel lepleznek le:')}</p>
          <div className="tz-code-box big"><strong>{formatCode(tz.code ?? '')}</strong></div>
          <button className="btn primary big-btn" onClick={() => void onReveal(tz.code ?? '')}>🎉 {t('Leleplezés')}</button>
          <p className="muted small">{t('A résztvevők a végén egy eredménylinket / QR-kódot küldenek neked – ezekből lesz a „👥 Közös eredmény”.')}</p>
        </>
      ) : (
        <>
          <p>{t('Várd meg, amíg a szervező bemondja a feloldó kódot, és írd be ide:')}</p>
          <form className="tz-reveal-form" onSubmit={(e) => { e.preventDefault(); void submit(); }}>
            <input
              className="input tz-code-input"
              value={code}
              autoCapitalize="characters"
              autoComplete="off"
              spellCheck={false}
              placeholder="ABC-123"
              aria-label={t('Feloldó kód')}
              onChange={(e) => { setCode(e.target.value); setErr(false); }}
            />
            <button className="btn primary big-btn" disabled={normCode(code).length < 6 || busy}>{busy ? t('Feloldás…') : `🎉 ${t('Leleplezés')}`}</button>
          </form>
          {err && <p className="tz-warn">{t('Hibás kód – ellenőrizd, és próbáld újra.')}</p>}
        </>
      )}
    </section>
  );
}

// ---------- Leleplezés ----------

function Reveal({ tz, p }: { tz: TastingT; p: Progress }) {
  const scored = useMemo(() => computeScores(p.groups, p.cmps), [p.groups, p.cmps]);
  const byTier = (tier: Tier) => scored.filter((s) => s.tier === tier);
  const beer = (i: number) => tz.beers?.[i] ?? '?';
  return (
    <div className="tz-reveal">
      <section className="card">
        <h2>🏆 {t('Tier list – {title}', { title: tz.title })}</h2>
        <div className="tz-tiers">
          {TIERS.map((tier) => (
            <div key={tier} className={`tz-tier tier-${tier}`}>
              <div className="tz-tier-label">{tier}</div>
              <div className="tz-tier-cards">
                {byTier(tier).length === 0 && <span className="muted small">—</span>}
                {byTier(tier).map((s) => (
                  <div key={s.idx} className="tz-tier-card">
                    <div className="tz-real big">{beer(s.idx)}</div>
                    <div className="tz-tier-meta">
                      <SampleName tz={tz} i={s.idx} />
                      <span className="tz-score">{fmtScore(s.score)}</span>
                    </div>
                    <NoteLine note={p.notes[s.idx]} />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="card">
        <h2>🔢 {t('Numerikus ranglista')}</h2>
        <div className="tz-table-wrap">
          <table className="tz-table">
            <thead>
              <tr>
                <th>{t('Hely')}</th><th>{t('Sör')}</th><th>{t('Kódnév')}</th>
                <th className="num-col">{t('Pont (0–10)')}</th><th className="num-col">{t('Bázishoz')}</th><th>{t('Íz-jegyzet')}</th>
              </tr>
            </thead>
            <tbody>
              {scored.map((s) => (
                <tr key={s.idx}>
                  <td>{s.rank}.</td>
                  <td><strong>{beer(s.idx)}</strong></td>
                  <td className="nowrap">#{s.idx + 1} {animalOf(tz, s.idx).emoji} {animalOf(tz, s.idx).name}{s.idx === 0 && <span className="tz-tag base">{t('bázis')}</span>}</td>
                  <td className="num-col"><span className={`tz-pill tier-${s.tier}`}>{s.tier}</span> {fmtScore(s.score)}</td>
                  <td className="num-col">{fmtDelta(s.delta)}</td>
                  <td><NoteLine note={p.notes[s.idx]} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="muted small">{t('A pontszámot az összes válaszodból számoljuk: az 1. minta 5,0 pont, a „kicsivel” kb. ¾, a „sokkal” kb. 2 pont eltérést jelent. A sávok (S–D) a saját skálád szerint osztják fel a mezőnyt.')}</p>
      </section>
    </div>
  );
}

// ---------- Közös eredmény: küldés (résztvevő) ----------

function SendResult({ tz, p, toast }: { tz: TastingT; p: Progress; toast: (s: string) => void }) {
  const [name, setName] = useState(loadName);
  const [ready, setReady] = useState(() => !!loadName().trim());
  const link = useMemo(() => resultLink(tz.id, resultFromProgress(name.trim(), p, sampleCount(tz))), [tz, p, name]);
  const canShare = typeof navigator.share === 'function';
  const confirmName = () => {
    if (!name.trim()) return;
    storeName(name.trim());
    setReady(true);
  };
  return (
    <section className="card tz-send">
      <h2>📨 {t('Küldd el az eredményed a szervezőnek')}</h2>
      {!ready ? (
        <form className="tz-reveal-form left" onSubmit={(e) => { e.preventDefault(); confirmName(); }}>
          <input className="input tz-name-input" value={name} maxLength={30} placeholder={t('A neved, pl. Peti')} aria-label={t('A neved')} onChange={(e) => setName(e.target.value)} />
          <button className="btn primary" disabled={!name.trim()}>{t('Tovább →')}</button>
        </form>
      ) : (
        <div className="tz-share">
          <QrCode text={link} />
          <div className="tz-share-side">
            <p>{t('A szervező olvassa be a QR-kódot, vagy küldd el neki a linket – így bekerülsz a közös eredménybe. Valódi sörnév nincs benne.')}</p>
            <input className="input tz-link" readOnly value={link} onFocus={(e) => e.target.select()} aria-label={t('Eredménylink')} />
            <div className="tz-row">
              {canShare && <button className="btn primary" onClick={() => void navigator.share({ title: tz.title, text: t('{name} eredménye – {title}', { name: name.trim(), title: tz.title }), url: link }).catch(() => undefined)}>📤 {t('Küldés')}</button>}
              <button className={`btn ${canShare ? '' : 'primary'}`} onClick={async () => toast((await copyText(link)) ? t('Eredménylink másolva ✓') : t('Nem sikerült másolni – jelöld ki és másold kézzel.'))}>📋 {t('Link másolása')}</button>
            </div>
            <p className="muted small">{t('Név: {name}', { name: name.trim() })} · <button className="tz-link-btn" onClick={() => setReady(false)}>{t('módosítás')}</button></p>
          </div>
        </div>
      )}
    </section>
  );
}

// ---------- Közös eredmény: összesítés (szervező) ----------

const pct = (r: number) => `${Math.round(r * 100)}%`;

function GroupView({ saved, onChange, toast }: { saved: Saved; onChange: (s: Saved) => void; toast: (s: string) => void }) {
  const tz = saved.tasting;
  const n = sampleCount(tz);
  const hostDone = isDone(saved.progress, n);
  const [paste, setPaste] = useState('');
  const [hostName, setHostName] = useState(() => loadName() || t('Szervező'));
  const [includeSelf, setIncludeSelf] = useState(true);
  const [showNames, setShowNames] = useState(saved.revealed || saved.progress.cur === 0);
  const received = saved.results ?? [];

  const all: Result[] = useMemo(() => {
    const own = hostDone && includeSelf ? [resultFromProgress(hostName.trim() || t('Szervező'), saved.progress, n)] : [];
    return [...own, ...received];
  }, [hostDone, includeSelf, hostName, saved.progress, received, n]);
  const g = useMemo(() => aggregate(all, n), [all, n]);

  const name = (i: number) => (showNames && tz.beers ? tz.beers[i] : label(tz, i));
  const code = (i: number) => `#${i + 1} ${animalOf(tz, i).emoji} ${animalOf(tz, i).name}`;

  const addPasted = () => {
    let list = received;
    let added = 0, updated = 0, bad = 0;
    for (const pl of findResultPayloads(paste)) {
      const d = decodeResult(pl);
      if (!d || d.tastingId !== tz.id || d.result.rank.length !== n) { bad++; continue; }
      const res = addResult(list, d.result);
      list = res.list;
      if (res.replaced) updated++;
      else added++;
    }
    if (added + updated) onChange({ ...saved, results: list });
    setPaste('');
    const parts = [
      added ? t('{n} új eredmény', { n: added }) : '',
      updated ? t('{n} frissítve', { n: updated }) : '',
      bad ? t('{n} hibás vagy másik kóstolóé', { n: bad }) : '',
    ].filter(Boolean);
    toast(added + updated ? `${parts.join(' · ')} ✓` : t('Nem találtam ehhez a kóstolóhoz tartozó eredménylinket.'));
  };
  const remove = (r: Result) => {
    if (confirm(t('Törlöd {name} eredményét?', { name: r.name }))) onChange({ ...saved, results: received.filter((x) => x !== r) });
  };
  const toggleNames = () => {
    if (!showNames && !saved.revealed && saved.progress.cur > 0 && !confirm(t('A valódi sörnevek megjelennek – ha még kóstolsz, ez elrontja a vaktesztet. Mutassam?'))) return;
    setShowNames(!showNames);
  };

  const rows = g.rows;
  const R = all.length;
  const divisive = R >= 2 ? [...rows].sort((a, b) => b.sd - a.sd)[0] : null;

  return (
    <div className="tz-reveal">
      <section className="card">
        <div className="card-head">
          <h2>👥 {t('Közös eredmény')} <span className="count">{R}</span></h2>
          <button className="btn sm" onClick={toggleNames}>{showNames ? `🙈 ${t('Kódnevek')}` : `👀 ${t('Valódi nevek')}`}</button>
        </div>
        <p className="muted">{t('A résztvevők a kóstolás végén kapnak egy eredménylinket / QR-kódot. Nyisd meg ezen az eszközön (vagy olvasd be a kamerával), vagy másold be ide – akár többet egyszerre.')}</p>
        <div className="tz-paste">
          <textarea className="input" rows={2} value={paste} placeholder={t('Eredménylinkek beillesztése…')} aria-label={t('Eredménylinkek beillesztése')} onChange={(e) => setPaste(e.target.value)} />
          <button className="btn primary" disabled={!paste.trim()} onClick={addPasted}>＋ {t('Hozzáadás')}</button>
        </div>
        <div className="chips">
          {hostDone && (
            <label className={`chip ${includeSelf ? 'active' : ''} tz-self`}>
              <input type="checkbox" checked={includeSelf} onChange={(e) => setIncludeSelf(e.target.checked)} />
              <input className="tz-self-name" value={hostName} maxLength={30} aria-label={t('A neved')} onChange={(e) => { setHostName(e.target.value); storeName(e.target.value.trim()); }} />
              <span>({t('te')})</span>
            </label>
          )}
          {received.map((r) => (
            <span key={r.name} className="chip active">
              {r.name}
              <button className="tz-chip-x" aria-label={t('Törlés')} onClick={() => remove(r)}>✕</button>
            </span>
          ))}
        </div>
        {!hostDone && <p className="muted small">{t('Ha te is kóstolsz, a saját eredményed a kóstolás végén automatikusan bekerül.')}</p>}
      </section>

      {R === 0 ? (
        <section className="card tz-empty"><p className="muted">{t('Még nincs beérkezett eredmény.')}</p></section>
      ) : (
        <>
          <div className="tz-highlights">
            <div className="tz-hl"><span>🏆</span><small>{t('Közönségkedvenc')}</small><strong>{name(rows[0].idx)}</strong><em>{fmtScore(rows[0].avg)} {t('pont átlag')}</em></div>
            <div className="tz-hl"><span>😬</span><small>{t('Utolsó hely')}</small><strong>{name(rows[rows.length - 1].idx)}</strong><em>{fmtScore(rows[rows.length - 1].avg)} {t('pont átlag')}</em></div>
            {divisive && divisive.sd >= 0.5 && <div className="tz-hl"><span>🔥</span><small>{t('Legmegosztóbb')}</small><strong>{name(divisive.idx)}</strong><em>{fmtScore(divisive.min)}–{fmtScore(divisive.max)} {t('pont')}</em></div>}
            {g.twins && <div className="tz-hl"><span>👯</span><small>{t('Ízlés-ikrek')}</small><strong>{g.twins.a} & {g.twins.b}</strong><em>{pct(g.twins.r)} {t('egyezés')}</em></div>}
            {g.opposites && g.opposites.r < 0.3 && <div className="tz-hl"><span>⚡</span><small>{t('Ellentétes ízlés')}</small><strong>{g.opposites.a} & {g.opposites.b}</strong><em>{pct(g.opposites.r)} {t('egyezés')}</em></div>}
          </div>

          <section className="card">
            <h2>🏆 {t('Közös tier list')}</h2>
            <div className="tz-tiers">
              {TIERS.map((tier) => {
                const list = rows.filter((r) => r.tier === tier);
                return (
                  <div key={tier} className={`tz-tier tier-${tier}`}>
                    <div className="tz-tier-label">{tier}</div>
                    <div className="tz-tier-cards">
                      {list.length === 0 && <span className="muted small">—</span>}
                      {list.map((r) => (
                        <div key={r.idx} className="tz-tier-card">
                          <div className="tz-real big">{name(r.idx)}</div>
                          <div className="tz-tier-meta">
                            {showNames ? <SampleName tz={tz} i={r.idx} /> : <span className="muted">{r.firsts > 0 ? `🥇 × ${r.firsts}` : ''}</span>}
                            <span className="tz-score">{fmtScore(r.avg)}{R > 1 && <small className="muted"> ±{fmtScore(r.sd)}</small>}</span>
                          </div>
                          {r.topTags.length > 0 && <div className="tz-note">{r.topTags.map((x) => <span key={x.tag} className="tz-tag">{tagLabel(x.tag)}{x.n > 1 ? ` ×${x.n}` : ''}</span>)}</div>}
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="card">
            <h2>🔢 {t('Közös ranglista')}</h2>
            <div className="tz-table-wrap">
              <table className="tz-table">
                <thead>
                  <tr>
                    <th>{t('Hely')}</th><th>{t('Sör')}</th>{showNames && <th>{t('Kódnév')}</th>}
                    <th className="num-col">{t('Átlag')}</th><th className="num-col">{t('Szórás')}</th><th className="num-col">{t('Min–max')}</th>
                    <th className="num-col">{t('Átl. hely')}</th><th className="num-col">🥇</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.idx}>
                      <td>{r.place}.</td>
                      <td><strong>{name(r.idx)}</strong></td>
                      {showNames && <td className="nowrap">{code(r.idx)}</td>}
                      <td className="num-col"><span className={`tz-pill tier-${r.tier}`}>{r.tier}</span> {fmtScore(r.avg)}</td>
                      <td className="num-col">{fmtScore(r.sd)}</td>
                      <td className="num-col">{fmtScore(r.min)}–{fmtScore(r.max)}</td>
                      <td className="num-col">{r.avgRank.toLocaleString(locale(), { maximumFractionDigits: 1 })}</td>
                      <td className="num-col">{r.firsts || ''}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="card">
            <h2>🧮 {t('Ki mit adott?')}</h2>
            <div className="tz-table-wrap">
              <table className="tz-table tz-matrix">
                <thead>
                  <tr>
                    <th>{t('Sör')}</th>
                    {all.map((r, k) => <th key={k} className="num-col">{r.name}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={row.idx}>
                      <td className="nowrap"><strong>{name(row.idx)}</strong></td>
                      {all.map((r, k) => {
                        const s = r.score[row.idx];
                        return (
                          <td key={k} className="num-col" title={tagsOf(r.tags[row.idx]).map(tagLabel).join(', ')}>
                            <span className="tz-heat" style={{ '--h': s / 10 } as React.CSSProperties}>{r.rank[row.idx] === 1 ? '🥇 ' : ''}{fmtScore(s)}</span>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                  {R > 1 && (
                    <tr className="tz-agree">
                      <td>{t('Egyezés a többiekkel')}</td>
                      {all.map((_, k) => {
                        const a = g.agreement[k]?.r ?? null;
                        return <td key={k} className="num-col">{a === null ? '—' : pct(a)}</td>;
                      })}
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <p className="muted small">{t('A táblázatban mindenki saját pontjai láthatók. A közös átlaghoz a pontokat személyenként a saját átlagukhoz igazítjuk – az 1. minta mindenkinél 5,0-s bázis, így nem torzít.')}</p>
            <p className="muted small">{t('Az egyezés azt mutatja, mennyire hasonlít valakinek a pontozása a többiek átlagához (100% = teljesen, 0% = semmi köze, negatív = épp fordítva).')}</p>
          </section>
        </>
      )}
    </div>
  );
}

// ---------- Fő oldal ----------

export default function Tasting({ path, onHome }: { path: string; onHome: () => void }) {
  useTheme();
  const [saved, setSaved] = useState<Saved | null>(loadSaved);
  const [joinError, setJoinError] = useState(false);
  const [modal, setModal] = useState<null | 'share' | 'key'>(null);
  const [view, setView] = useState<'own' | 'group'>('own');
  const [lang, setLangState] = useState<Lang>(getLang());
  const [langMenu, setLangMenu] = useState(false);
  const changeLang = (l: Lang) => {
    setLang(l);
    setLangState(l);
    setLangMenu(false);
  };
  useEffect(() => {
    if (!langMenu) return;
    const close = () => setLangMenu(false);
    window.addEventListener('click', close);
    return () => window.removeEventListener('click', close);
  }, [langMenu]);
  const [menu, setMenu] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const handled = useRef('');

  useEffect(() => {
    document.title = `${t('Vakteszt sörkóstoló')} – ${brand().name}`;
  }, [lang]);
  useEffect(() => storeSaved(saved), [saved]);
  useEffect(() => {
    if (!toast) return;
    const tm = setTimeout(() => setToast(null), 2400);
    return () => clearTimeout(tm);
  }, [toast]);
  useEffect(() => {
    if (!menu) return;
    const close = () => setMenu(false);
    window.addEventListener('click', close);
    return () => window.removeEventListener('click', close);
  }, [menu]);

  // meghívó link: #/kostolo/j/<adat>[/<kód>]
  useEffect(() => {
    if (handled.current === path) return;
    if (path.startsWith('r/')) {
      handled.current = path;
      history.replaceState(null, '', '#/kostolo');
      const d = decodeResult(path.slice(2).split('/')[0]);
      const cur = loadSaved();
      if (!d) {
        setToast(t('Ez az eredménylink hibás vagy csonka.'));
        return;
      }
      if (!cur || cur.tasting.role !== 'host' || cur.tasting.id !== d.tastingId || d.result.rank.length !== sampleCount(cur.tasting)) {
        setToast(t('Ezt az eredménylinket a kóstoló szervezőjének kell megnyitnia, azon az eszközön, ahol a kóstolót létrehozta.'));
        return;
      }
      const { list, replaced } = addResult(cur.results ?? [], d.result);
      setSaved({ ...cur, results: list });
      setView('group');
      setToast(replaced ? t('{name} eredménye frissítve ✓', { name: d.result.name }) : t('{name} eredménye hozzáadva ✓', { name: d.result.name }));
      return;
    }
    if (!path.startsWith('j/')) return;
    handled.current = path;
    const [, payload, rawCode] = path.split('/');
    history.replaceState(null, '', '#/kostolo');
    const tz = payload ? decodeTasting(payload) : null;
    if (!tz) {
      setJoinError(true);
      return;
    }
    const code = rawCode ? normCode(decodeURIComponent(rawCode)) : undefined;
    const cur = loadSaved();
    if (cur && cur.tasting.id === tz.id) {
      if (code && cur.tasting.role === 'guest' && !cur.tasting.code) setSaved({ ...cur, tasting: { ...cur.tasting, code } });
      setToast(t('Folytatod: {title}', { title: cur.tasting.title }));
      return;
    }
    if (cur && hasProgress(cur) && !confirm(t('Már folyamatban van egy kóstoló („{title}”). Lecseréled erre a meghívásra? A mostani állásod elvész.', { title: cur.tasting.title }))) return;
    setJoinError(false);
    setSaved({ tasting: { ...tz, code }, progress: newProgress('intro'), history: [], revealed: false });
  }, [path]);

  const push = (fn: (p: Progress) => Progress) =>
    setSaved((s) => (s ? { ...s, history: [...s.history.slice(-80), s.progress], progress: fn(s.progress) } : s));
  const undo = () =>
    setSaved((s) => (s && s.history.length ? { ...s, progress: s.history[s.history.length - 1], history: s.history.slice(0, -1), revealed: false } : s));

  const start = async (title: string, beers: string[]) => {
    try {
      const tz = await createTasting(title, beers);
      setSaved({ tasting: tz, progress: newProgress('note'), history: [], revealed: false });
      setModal('share');
    } catch {
      setToast(t('A titkosítás nem érhető el ebben a böngészőben (HTTPS kell).'));
    }
  };

  const reveal = async (code: string) => {
    if (!saved) return false;
    const tz = saved.tasting;
    if (tz.role === 'host' && tz.beers) {
      setSaved({ ...saved, revealed: true });
      return true;
    }
    const beers = await decryptBeers(tz, code);
    if (!beers) return false;
    setSaved({ ...saved, tasting: { ...tz, beers, code: normCode(code) }, revealed: true });
    return true;
  };

  const restartOwn = () => {
    if (!saved || !confirm(t('Újrakezded a saját értékelésedet? A jegyzeteid és a rangsorod törlődik (a kóstoló és a nevek maradnak).'))) return;
    setSaved({ ...saved, progress: newProgress('note'), history: [], revealed: false });
    setMenu(false);
  };
  const newTasting = () => {
    if (saved && !confirm(t('Új kóstolót kezdesz? A mostani kóstoló és az eredményeid törlődnek erről az eszközről.'))) return;
    setSaved(null);
    setMenu(false);
    setModal(null);
    setView('own');
  };
  const openKey = () => {
    if (confirm(t('Figyelem: a puska megmutatja a valódi sörneveket! Ha te is kóstolsz, ez elrontja a vaktesztet. Megnézed?'))) setModal('key');
  };

  const tz = saved?.tasting;
  const p = saved?.progress;
  const n = tz ? sampleCount(tz) : 0;
  const done = !!(p && tz && isDone(p, n));
  const host = tz?.role === 'host';
  const hot = p && !done ? [p.cur, ...(p.phase === 'compare' ? [opponentOf(p)!] : [])] : [];

  return (
    <div className="tz-page" key={lang}>
      <div className="screen-only">
        <header className="topbar tz-top">
          <button className="brand" onClick={onHome} title={t('Vissza a kezdőoldalra')} aria-label={t('Vissza a kezdőoldalra')}>
            <div className="brand-mark">🍻</div>
            <div>
              <h1>{tz ? tz.title : t('Vakteszt sörkóstoló')}</h1>
              <small>{tz ? (host ? t('Szervező · {n} minta', { n }) : t('Kóstoló · {n} minta', { n })) : `${brand().name} · ${t('vak rangsorolás')}`}</small>
            </div>
          </button>
          <div className="top-actions">
            {tz && (<>
              {host && <button className="btn recipes-btn" onClick={() => setModal('share')}>🔗 {t('Meghívás')}</button>}
              {host && (
                <button className={`btn ${view === 'group' ? 'primary' : ''}`} onClick={() => setView(view === 'group' ? 'own' : 'group')}>
                  {view === 'group' ? `↶ ${t('Saját kóstolás')}` : `👥 ${t('Közös eredmény')}`} {view !== 'group' && <span className="count">{(saved?.results?.length ?? 0) + (done ? 1 : 0)}</span>}
                </button>
              )}
              {host && <button className="btn" onClick={openKey}>🕵️ {t('Szervezői puska & címkék')}</button>}
              <div className="menu" onClick={(e) => e.stopPropagation()}>
                <button className="btn" onClick={() => setMenu(!menu)} aria-haspopup="menu" aria-expanded={menu}>⟲ {t('Új kóstoló / Reset')}</button>
                {menu && (
                  <div className="menu-pop" role="menu">
                    <button onClick={restartOwn}>↺ {t('Saját értékelés újrakezdése')}</button>
                    <button onClick={newTasting}>🗑 {t('Új kóstoló')}</button>
                  </div>
                )}
              </div>
            </>)}
            <div className="menu" onClick={(e) => e.stopPropagation()}>
              <button className="btn lang-btn" onClick={() => setLangMenu(!langMenu)} aria-haspopup="menu" aria-expanded={langMenu} aria-label={t('Nyelv')} title={t('Nyelv')}>
                🌐 {lang.toUpperCase()}
              </button>
              {langMenu && (
                <div className="menu-pop" role="menu" style={{ minWidth: 170 }}>
                  {LANGS.map((l) => (
                    <button key={l.id} role="menuitemradio" aria-checked={lang === l.id} className={lang === l.id ? 'menu-on' : ''} onClick={() => changeLang(l.id)}>
                      {l.flag} {l.label} {lang === l.id && '✓'}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </header>

        {joinError && (
          <div className="alert tz-alert">
            {t('Ez a meghívó link hibás vagy csonka. Kérd el újra a szervezőtől – a teljes linket másolja ki.')}
          </div>
        )}

        {!saved || !tz || !p ? (
          <Setup onStart={start} />
        ) : host && view === 'group' ? (
          <GroupView saved={saved} onChange={setSaved} toast={setToast} />
        ) : p.phase === 'intro' ? (
          <section className="card tz-step tz-intro">
            <div className="tz-done-icon" aria-hidden>🍻</div>
            <h2>{t('Meghívtak: {title}', { title: tz.title })}</h2>
            <p>{t('{n} mintát fogsz kóstolni vakon. Minden mintánál felírhatsz egy íz-emlékeztetőt, aztán pár kérdéssel elhelyezed a korábbiak között. A végén a szervező bemondja a kódot, és kiderül, mi mi volt.', { n })}</p>
            <div className="tz-labels compact">
              {Array.from({ length: n }, (_, i) => (
                <div key={i} className="tz-label-card"><span className="tz-emoji">{animalOf(tz, i).emoji}</span><strong>#{i + 1}</strong><span>{animalOf(tz, i).name}</span></div>
              ))}
            </div>
            <button className="btn primary big-btn" onClick={() => setSaved({ ...saved, progress: { ...p, phase: 'note' } })}>{t('Kezdjük! →')}</button>
          </section>
        ) : saved.revealed ? (
          <>
            <Reveal tz={tz} p={p} />
            {!host && <SendResult tz={tz} p={p} toast={setToast} />}
          </>
        ) : (
          <>
            <div className="tz-progress" aria-label={t('Haladás')}>
              <div style={{ width: `${(p.cur / n) * 100}%` }} />
            </div>
            <div className="tz-grid">
              <div className="tz-main">
                {done ? (
                  <>
                    <DoneStep tz={tz} onReveal={reveal} />
                    {!host && <SendResult tz={tz} p={p} toast={setToast} />}
                  </>
                ) : p.phase === 'note' ? (
                  <NoteStep key={`n${p.cur}`} tz={tz} p={p} onNext={(note) => push((x) => finishNote(setNote(x, note)))} />
                ) : (
                  <CompareStep tz={tz} p={p} onAnswer={(v) => push((x) => answer(x, v))} />
                )}
                <div className="tz-under">
                  <button className="btn ghost" disabled={saved.history.length === 0} onClick={undo}>↶ {t('Visszalépés')}</button>
                  <span className="muted small">{t('{k}/{n} minta elhelyezve', { k: p.groups.flat().length, n })}</span>
                </div>
              </div>
              <LiveRanking tz={tz} p={p} revealed={false} hot={hot} />
            </div>
          </>
        )}

        {saved?.revealed && view === 'own' && (
          <div className="tz-under center">
            <button className="btn" onClick={() => setSaved({ ...saved, revealed: false })}>↶ {t('Vissza a vak rangsorhoz')}</button>
            <button className="btn" onClick={newTasting}>🍻 {t('Új kóstoló')}</button>
          </div>
        )}

        {modal === 'share' && tz && host && <ShareModal tz={tz} onClose={() => setModal(null)} toast={setToast} />}
        {modal === 'key' && tz && host && <KeyModal tz={tz} onClose={() => setModal(null)} toast={setToast} />}
        {toast && <div className="tz-toast" role="status">{toast}</div>}
      </div>

      {tz && host && (
        <div className="print-only tz-print">
          <h1>{tz.title}</h1>
          <div className="tz-print-labels">
            {Array.from({ length: n }, (_, i) => (
              <div key={i} className="tz-print-label">
                <span className="tz-emoji">{animalOf(tz, i).emoji}</span>
                <strong>#{i + 1}</strong>
                <span>{animalOf(tz, i).name}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
