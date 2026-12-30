import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import type { Issue, Lesson, Look, Magazine, Settings, Summary } from './api.ts';
import { blockClass, blockTag, find, paginate, type Block, type Size } from './fit.ts';
import { Answer, Art, Btn, Cover, go, minutes, Pick, readHash, TEMPLATES, TextSize, titleOf, TURNS, vars } from './parts.tsx';
import { Pic } from './pics.tsx';

const Paras = ({ text }: { text: string }) => <>{text.split(/\n{2,}/).map((t, i) => <p key={i}>{t}</p>)}</>;
const Extras = ({ l }: { l: Lesson }) => <>{l.quote && <p className="quote">{l.quote}</p>}{l.code && <pre className="code">{l.code}</pre>}
  {l.takeaways.length > 0 && <ol className="keys">{l.takeaways.map((t, i) => <li key={i}>{t}</li>)}</ol>}</>;
const Flow = ({ blocks }: { blocks: Block[] }) => <>{blocks.map((b, i) => { const T = blockTag(b); return <T key={i} className={blockClass(b)} data-n={b.n}>{b.t}</T>; })}</>;

/** The answer is behind a card that turns over. */
function Card({ l }: { l: Lesson }) {
  const [open, set] = useState(false);
  return <div className={`flip ${open ? 'open' : ''}`}><div className="flipin"><p aria-live="polite">{open && l.answer}</p><button onClick={() => set(true)} tabIndex={open ? -1 : 0} aria-hidden={open}>Tap to turn over</button></div></div>;
}
function Bite({ l }: { l: Lesson }) {
  const kind = l.kind === 'lesson' ? 'fact' : l.kind;
  return <><p className="eye">{l.topic !== 'Start here' && `${kind} · `}{l.topic}</p>{kind === 'quote' ? <><p className="big">“{l.quote}”</p><p>{l.title}</p></> : kind === 'question' ? <><h1>{l.question}</h1><Card l={l} /></>
    : <><h1>{l.title}</h1>{l.body && <Paras text={l.body} />}{l.code && <pre className="code">{l.code}</pre>}</>}</>;
}

export type EndProps = { nexts: { x: Summary; m: Magazine }[]; feel: string | null; feedback: string; onFeedback: (feel: string, text: string) => void };
function End({ x, nexts, feel, feedback, onFeedback, onClose }: EndProps & { x: Issue; onClose: () => void }) {
  const [text, setText] = useState(feedback), [note, setNote] = useState(!!feedback);
  return <div className="scr k-end"><Pic name="read" /><h1>{nexts.length ? `You finished issue ${x.number}` : 'Done for today'}</h1>
    <Pick label="How was it?" value={feel ?? undefined} options={[['easy', 'Too easy'], ['right', 'Just right'], ['hard', 'Too hard']]} onPick={f => onFeedback(f, text)} />
    {feel && (note ? <label className="lab">Note for your AI<textarea maxLength={1000} placeholder="What worked or felt off?" value={text} onChange={e => setText(e.target.value)} onBlur={() => { if (text !== feedback) onFeedback(feel, text); }} /></label>
      : <button className="link mid" onClick={() => setNote(true)}>Add a note for your AI</button>)}
    {nexts.length ? <><p className="lab next">Read next</p>
      {nexts.map(({ x: n, m }, i) => <button key={n.id} className="upnext" onClick={() => go(readHash(n))}><Cover x={n} m={m} /><span><small>{m.name} No. {n.number}{i === 0 ? ' · swipe on' : ''}</small><b>{titleOf(n)}</b><i>{minutes(n)} min</i></span></button>)}</>
      : <p className="meta">You are all caught up. New issues appear on Today.</p>}
    <Btn className="pill wide" onClick={onClose}>Go to Today</Btn></div>;
}

function Sheet({ look, name, many, changed, onTry, onDrop, onSave, onClose }: { look: Settings; name: string; many: boolean; changed: boolean; onTry: (l: Look) => void; onDrop: () => void; onSave: (all: boolean) => Promise<boolean>; onClose: () => void }) {
  const box = useRef<HTMLDialogElement>(null), [all, setAll] = useState(false), [busy, setBusy] = useState(false);
  useEffect(() => { box.current?.showModal(); }, []);
  return <dialog className="sheet" ref={box} onClose={() => { onDrop(); onClose(); }} onClick={e => { if (e.target === box.current) box.current?.close(); }}><div>
    <div className="bar"><h2>Reading settings</h2><button className="x" aria-label="Close" onClick={() => box.current?.close()}>✕</button></div>
    {many && <Pick label="Use this for" cols={2} value={all ? 1 : 0} options={[[0, `Only ${name}`], [1, 'All my magazines']]} onPick={v => setAll(v === 1)} />}
    <Pick label="Page turn" value={look.turn} options={TURNS} onPick={turn => onTry({ turn })} />
    <TextSize value={look.textSize} set={textSize => onTry({ textSize })} />
    <Pick label="Style" value={look.template} options={TEMPLATES} onPick={template => onTry({ template })} />
    <Btn className="pill wide keep" disabled={!changed || busy} onClick={async () => { setBusy(true); const ok = await onSave(all); setBusy(false); if (ok) box.current?.close(); }}>{changed ? 'Save' : 'Nothing changed'}</Btn></div></dialog>;
}

type Turn = { dir: 1 | -1; to: number };
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const measure = (n = 0): Size => { const a = document.querySelector<HTMLElement>('.app'); return { w: a?.clientWidth ?? innerWidth, h: a?.clientHeight ?? innerHeight, n }; };
type Props = { x: Issue; look: Settings; name: string; start?: number; onRead: (lessons: number[]) => void; onClose: () => void; end?: EndProps; settings?: Omit<Parameters<typeof Sheet>[0], 'look' | 'onClose'>; sample?: ReactNode };

export function Reader({ x, look, start = 0, onRead, onClose, end, settings, sample }: Props) {
  const [size, setSize] = useState(measure), [spot, setSpot] = useState({ l: start, o: 0 });
  const pages = useMemo(() => paginate(x, look, size), [x, look.split, look.template, look.font, look.textSize, size]), last = pages.length - 1, p = find(pages, spot);
  const [turning, setTurning] = useState<Turn | null>(null), [hint, setHint] = useState(false), [sheet, setSheet] = useState(false);
  const book = useRef<HTMLDivElement>(null), flap = useRef<HTMLDivElement>(null), cast = useRef<HTMLDivElement>(null), lift = useRef<HTMLDivElement>(null), under = useRef<HTMLDivElement>(null);
  const live = useRef({ p, at: 0, turn: null as Turn | null, busy: false, dragged: false, frame: 0, mode: look.turn, up: false, drag: null as null | { x: number; y: number; t: number; id: number } }).current;
  live.p = p;
  if (!live.turn) live.mode = look.turn;

  // Flipboard turns upwards. A page too long for the screen keeps up and down for scrolling, so it turns sideways instead.
  const [up, setUp] = useState(false);
  useLayoutEffect(() => { if (turning) return; const s = under.current?.querySelector('.scr'); live.up = look.turn === 'flipboard' && !!s && s.scrollHeight <= s.clientHeight + 2; setUp(live.up); }, [p, pages, look.turn, turning]);

  // Lay the pages out again when the screen turns or the fonts arrive, but never in the middle of a page turn.
  useEffect(() => {
    let wait = 0;
    const again = (force: boolean) => { clearTimeout(wait); if (live.turn) { wait = window.setTimeout(() => again(force), 300); return; } setSize(s => { const m = measure(s.n + 1); return force || m.w !== s.w || m.h !== s.h ? m : s; }); };
    const watch = new ResizeObserver(() => again(false)), app = document.querySelector('.app');
    if (app) watch.observe(app);
    if (document.fonts.status !== 'loaded') document.fonts.ready.then(() => again(true));
    return () => { clearTimeout(wait); watch.disconnect(); };
  }, []);

  /** Draws the turn at k, where 0 is flat and 1 is fully turned. */
  const fold = useCallback((k: number) => {
    const b = book.current, l = lift.current, c = cast.current, f = flap.current;
    if (!b || !l || !c) return;
    live.at = k;
    const w = b.clientWidth, h = b.clientHeight, L = l.style, C = c.style;
    if (live.mode === 'curl' && f) {
      // The page folds along a slightly tilted line; the lifted part is the page mirrored across it.
      const tilt = w * .13 * Math.sin(Math.PI * k), mid = w * (1 - k), top = mid - tilt, low = mid + tilt;
      const n = Math.hypot(top - low, h), dx = (top - low) / n, dy = -h / n, m = 2 * dx * dx - 1, s = 2 * dx * dy, e = 2 * dy * dy - 1;
      L.clipPath = `polygon(-1px -1px,${top}px -1px,${low}px ${h}px,-1px ${h}px)`;
      f.style.transform = `matrix(${m},${s},${s},${e},${top - m * top},${-s * top})`;
      const back = f.lastElementChild as HTMLElement;
      back.style.clipPath = `polygon(${top}px 0,${w}px 0,${w}px ${h}px,${low}px ${h}px)`;
      (back.lastElementChild as HTMLElement).style.background = `linear-gradient(90deg,#0005 ${mid - tilt}px,#0001 ${mid + w * .09}px,#fff0 ${mid + w * .2}px,#0001 ${w}px)`;
      C.transform = `matrix(1,0,${(low - top) / h},1,${top - 2},0)`;
      C.opacity = String(Math.min(1, k * 6) * (1 - k * .6));
      return;
    }
    if (live.mode === 'flipboard' && f) {
      // The lower half folds up, then the next page's upper half falls into place.
      const [old, fresh] = [...f.children] as HTMLElement[];
      L.clipPath = 'inset(0 0 50% 0)';
      old!.style.visibility = k < .5 ? '' : 'hidden'; fresh!.style.visibility = k < .5 ? 'hidden' : '';
      old!.style.transform = `perspective(1400px) rotateX(${Math.min(1, k * 2) * 90}deg)`;
      fresh!.style.transform = `perspective(1400px) rotateX(${(Math.max(0, k * 2 - 1) - 1) * 90}deg)`;
      C.opacity = '0';
      return;
    }
    if (live.mode === 'fade') { L.opacity = String(1 - k); C.opacity = '0'; return; }
    if (live.mode === 'slide') { L.transform = `translateX(${-100 * k}%)`; if (under.current) under.current.style.transform = `translateX(${100 * (1 - k)}%)`; C.opacity = '0'; return; }
    let edge = w * (1 - k);
    if (live.mode === 'hinge') { L.transformOrigin = '0 50%'; L.transform = `perspective(1500px) rotateY(${-90 * k}deg)`; edge = w * Math.cos(k * Math.PI / 2); }
    else if (live.mode === 'stack') { L.transform = `translateX(${-112 * k}%) rotate(${-7 * k}deg)`; if (under.current) under.current.style.transform = `scale(${.93 + .07 * k})`; }
    C.transform = `translateX(${edge}px)`;
    C.opacity = live.mode === 'stack' ? '0' : String(Math.min(1, k * 6) * (1 - k * .7));
  }, []);

  const begin = useCallback((dir: 1 | -1) => {
    const to = live.p + dir;
    if (to < 0 || to > last) return false;
    live.turn = { dir, to };
    flushSync(() => { setTurning(live.turn); });
    fold(dir > 0 ? 0 : 1);
    return true;
  }, [last]);

  const settle = useCallback((ok: boolean) => {
    const t = live.turn!, from = live.at, to = (t.dir > 0) === ok ? 1 : 0, ms = calm.matches ? 0 : live.mode === 'slide' ? 90 + 190 * Math.abs(to - from) : 160 + 420 * Math.abs(to - from), t0 = performance.now();
    live.busy = true;
    const step = (now: number) => {
      const k = ms ? Math.min(1, Math.max(0, (now - t0) / ms)) : 1;
      fold(from + (to - from) * (1 - (1 - k) ** 3));
      if (k < 1) { live.frame = requestAnimationFrame(step); return; }
      for (const el of [lift.current, under.current]) if (el) Object.assign(el.style, { clipPath: '', transform: '', transformOrigin: '', opacity: '' });
      live.turn = null; live.busy = false;
      flushSync(() => { setTurning(null); if (ok) setSpot({ l: pages[t.to]!.l, o: pages[t.to]!.o }); });
      const was = pages[t.to - 1];
      if (ok && t.dir > 0 && was && pages[t.to]!.l !== was.l) onRead(was.k === 'all' ? x.lessons.map((_, i) => i) : [was.l]);
    };
    live.frame = requestAnimationFrame(step);
  }, [onRead, pages]);

  /** Past the last page is the next issue. */
  const after = end?.nexts[0] && (() => go(readHash(end.nexts[0]!.x))), beyond = useRef(after); beyond.current = after;
  const turn = useCallback((dir: 1 | -1) => { if (dir > 0 && live.p === last && !live.busy && beyond.current) beyond.current(); else if (!live.turn && !live.busy && begin(dir)) { setHint(false); settle(true); } }, [begin, settle, last]);

  useEffect(() => () => cancelAnimationFrame(live.frame), []);
  useEffect(() => {
    let seen = true;
    const key = look.turn === 'flipboard' ? 'hint5up' : 'hint5';
    try { seen = !!localStorage.getItem(key); localStorage.setItem(key, '1'); } catch { /* private mode */ }
    if (seen) return;
    setHint(true);
    const id = setTimeout(() => setHint(false), 4000);
    return () => clearTimeout(id);
  }, []);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (document.querySelector('dialog[open]') || (e.target as Element).closest?.('textarea,input')) return;
      if (e.key === 'ArrowRight' || live.up && e.key === 'ArrowDown') turn(1); if (e.key === 'ArrowLeft' || live.up && e.key === 'ArrowUp') turn(-1); if (e.key === 'Escape') onClose();
    };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, [turn, onClose]);

  /** How far a finger travels for a whole turn. */
  const span = () => live.up ? book.current!.clientHeight * .6 : book.current!.clientWidth;
  const move = (e: React.PointerEvent) => {
    const d = live.drag;
    if (!d || e.pointerId !== d.id) return;
    const dx = e.clientX - d.x, dy = e.clientY - d.y, [mx, my] = live.up ? [dy, dx] : [dx, dy];
    if (!live.turn) {
      if (Math.abs(my) > 12 && Math.abs(my) > Math.abs(mx)) { live.drag = null; return; }
      if (Math.abs(mx) < 9) return;
      live.dragged = true;
      if (mx < 0 && live.p === last) return;
      if (!begin(mx < 0 ? 1 : -1)) { live.drag = null; return; }
      book.current!.setPointerCapture(e.pointerId); setHint(false);
    }
    const t = live.turn!, k = Math.min(1, Math.max(0, -mx * t.dir / span()));
    fold(t.dir > 0 ? k : 1 - k);
  };
  const release = (e: React.PointerEvent) => {
    const d = live.drag, t = live.turn;
    if (!d || e.pointerId !== d.id) return;
    live.drag = null;
    if (!t && live.p === last && e.type === 'pointerup' && (live.up ? d.y - e.clientY : d.x - e.clientX) > 60) { beyond.current?.(); return; }
    if (!t || live.busy) return;
    const k = t.dir > 0 ? live.at : 1 - live.at, speed = k * span() / Math.max(1, e.timeStamp - d.t);
    settle(e.type === 'pointerup' && (k > .3 || (k > .06 && speed > .45)));
  };

  const page = (n: number) => {
    const g = pages[n]!, l = x.lessons[g.l]!;
    if (g.k === 'end') return end ? <End x={x} {...end} onClose={onClose} /> : <div className="scr k-end"><Pic name="read" /><h1>That’s the sample</h1><p>{up ? 'Swipe down' : 'Tap the left side'} to look back through it.</p>{sample}</div>;
    if (g.k === 'all') return <div className="scr k-all">{x.lessons.map((o, i) => <section key={i}><Art x={x} look={look} lesson={i} /><div className="txt"><p className="eye">{o.topic} · {o.minutes} min</p><h1>{o.title}</h1><Paras text={o.body} /><Extras l={o} />
      {o.sections.map((s, j) => <div key={j}><h2>{s.heading}</h2><Paras text={s.body} />{s.quote && <p className="quote">{s.quote}</p>}</div>)}{o.question && <><h2>{o.question}</h2><Answer l={o} /></>}</div></section>)}</div>;
    if (g.k === 'story') return <div className="scr k-story"><Art x={x} look={look} lesson={g.l} /><div><p className="eye">{l.topic} · {l.minutes} min</p><h1>{l.title}</h1>{g.t && <p className="lede">{g.t}</p>}</div></div>;
    if (g.k === 'quote') return <div className={`scr k-quote ${g.t!.length > 150 ? 'q3' : g.t!.length > 80 ? 'q2' : ''}`}><p className="big">“{g.t}”</p><p className="from">{l.title}</p></div>;
    if (g.k === 'check') return <div className="scr k-check"><p className="eye">Quick check</p><h1 className={l.question.length > 110 ? 'small' : ''}>{l.question}</h1><Card l={l} /></div>;
    if (g.k === 'bite') return <div className={`scr k-bite b-${l.kind} n${g.l % 3}`}>{!l.quote && !l.code && <Art x={x} look={look} lesson={g.l} />}<Bite l={l} /></div>;
    return <div className={`scr k-${g.k}`}><div className="flow"><p className="eye dim">{g.k === 'keys' ? 'Remember' : l.title}</p><Flow blocks={g.blocks!} /></div></div>;
  };

  const shown = turning ? [p, turning.to] : [p], lifted = turning && (turning.dir > 0 ? p : turning.to), g = pages[p]!, l = x.lessons[g.l];
  const cls = `page t-${look.template} f-${look.font}`, plain = look.template === 'journal' || look.template === 'manual';
  const light = g.k !== 'all' && (look.template === 'night' || look.template === 'cards' || g.k === 'check' || g.k === 'code' || (g.k === 'quote' && !plain) || (g.k === 'bite' && l?.kind !== 'word'));
  return <div className="reader" style={{ ...vars(look.inks), '--size': `${look.textSize}px` } as CSSProperties}>
    <div className={`rbar ${light ? 'light' : ''}`}><div className="seg" role="progressbar" aria-label="Reading progress" aria-valuemin={1} aria-valuemax={last} aria-valuenow={Math.min(p + 1, last)} aria-valuetext={g.k === 'end' ? 'Finished' : `Page ${p + 1} of ${last}`}>
      {last > 24 ? <i className="line"><b style={{ width: `${Math.min(100, (p + 1) / last * 100)}%` }} /></i> : Array.from({ length: last }, (_, j) => <i key={j} className={j <= p ? 'on' : ''} />)}</div>
      {sample ? <span className="eye">Sample</span> : settings && <button aria-label="Reading settings" onClick={() => setSheet(true)}>Aa</button>}<button aria-label="Close" onClick={onClose}>✕</button></div>
    <div className={`book ${up ? 'upward' : ''}`} ref={book} onPointerDown={e => { live.dragged = false; if (!live.busy && !live.drag && e.isPrimary && !(e.target as Element).closest('textarea')) live.drag = { x: e.clientX, y: e.clientY, t: e.timeStamp, id: e.pointerId }; }}
      onPointerMove={move} onPointerUp={release} onPointerCancel={release} onDragStart={e => e.preventDefault()}
      onClickCapture={e => { if (live.dragged) { live.dragged = false; if (e.detail) e.stopPropagation(); } }}
      onClick={e => { if ((e.target as Element).closest('button,label,textarea')) return; const b = e.currentTarget.getBoundingClientRect(); turn((live.up ? e.clientY - b.top < b.height / 3 : e.clientX - b.left < b.width / 3) ? -1 : 1); }}>
      {shown.map(n => <div key={n} className={cls} ref={n === lifted ? lift : under} inert={turning !== null && n !== p} style={{ zIndex: n === lifted ? 2 : 0 }}>{page(n)}</div>)}
      {turning && <><div className="cast" ref={cast} />
        {live.mode === 'curl' && <div className="flap" ref={flap} inert><div className="edge" /><div className={cls}><div className="ghost">{page(lifted!)}</div><div className="sh" /></div></div>}
        {live.mode === 'flipboard' && <div className="flap" ref={flap} inert><div className={`${cls} lowhalf`}>{page(lifted!)}</div><div className={`${cls} tophalf`}>{page(turning.dir > 0 ? turning.to : p)}</div></div>}</>}
    </div>
    <div className="keysnav">{p > 0 && <button onClick={() => turn(-1)}>Previous page</button>}{p < last && <button onClick={() => turn(1)}>Next page</button>}</div>
    {hint && <div className="hint">{up ? <><span>↑ Swipe up for next</span><span>↓ Down for back</span></> : <><span>← Back</span><span>Tap or swipe</span><span>Next →</span></>}</div>}
    {sheet && settings && <Sheet look={look} {...settings} onClose={() => setSheet(false)} />}
  </div>;
}

const blank = { read: false, minutes: 2, quote: '', code: '', takeaways: [], sections: [], kind: 'lesson' as const };
/** Shown by "See a sample" and "Try it". */
export const sampleIssue = (length: string): Issue => ({
  id: 'sample', magazine: '', date: '2026-01-04', number: 12, title: length === 'bites' ? 'Tuesday Bites' : '', length, draft: false, look: {}, feel: null, feedback: '', saved: false, covers: [], inks: 0, art: 2,
  lessons: length === 'bites' ? [
    { ...blank, kind: 'fact', topic: 'Science', title: 'Why honey never spoils', body: 'Honey holds very little water and is quite acidic, so bacteria cannot grow in it.', question: '', answer: '' },
    { ...blank, kind: 'question', topic: 'Language', title: 'Queue', body: '', question: 'Why is “queue” said like the letter Q?', answer: 'It came through French, and English kept the spelling but only the first sound.' },
    { ...blank, kind: 'code', topic: 'Shell', title: 'Find what holds port 3000', body: '', code: 'lsof -ti :3000', question: '', answer: '' },
    { ...blank, kind: 'word', topic: 'Language', title: 'Tsundoku', body: 'Buying books and letting them pile up unread.', question: '', answer: '' },
  ] : [
    { ...blank, topic: 'AI Agents', title: 'The discipline of short memory', body: 'Agents often fail not because they reason badly, but because they carry every dead end forward. Pruning old results keeps the working set sharp.\n\nTreat context like a desk rather than an attic. Each new step starts with only the facts that still matter.', quote: 'Treat context like a desk, not an attic.', takeaways: ['Summarise long results into one line.', 'Drop what no longer changes the next step.'], sections: length === 'long' ? [{ heading: 'Keep the working set small', body: 'Before each step, ask whether the previous output still changes the next decision. If it does not, shorten it and move on.', quote: '' }] : [], question: 'What should an agent do with old results?', answer: 'Shorten or drop them once they stop affecting the next step.' },
  ],
});
