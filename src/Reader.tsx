import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import type { Issue, Lesson, Look, Magazine, Settings, Summary } from './api.ts';
import { Answer, Art, Btn, Cover, Fab, go, LENGTHS, minutes, Pick, Progress, readHash, TEMPLATES, TextSize, titleOf, TURNS, vars } from './parts.tsx';

type Page = { k: 'story' | 'section' | 'check' | 'all' | 'end'; l: number; s: number };
/** Bites, and magazines that don't split lessons, are one long page. Otherwise every story, section and quick check is a page. */
const paginate = (x: Issue, look: Settings): Page[] => x.length === 'bites' || !look.split ? [{ k: 'all', l: 0, s: 0 }, { k: 'end', l: -1, s: 0 }]
  : [...x.lessons.flatMap((l, i): Page[] => [{ k: 'story', l: i, s: 0 }, ...l.sections.map((_, s): Page => ({ k: 'section', l: i, s })), ...(l.question ? [{ k: 'check', l: i, s: 0 } as Page] : [])]), { k: 'end', l: -1, s: 0 }];

const Paras = ({ text }: { text: string }) => <>{text.split(/\n{2,}/).map((t, i) => <p key={i}>{t}</p>)}</>;
const Extras = ({ l }: { l: Lesson }) => <>{l.quote && <p className="quote">{l.quote}</p>}{l.code && <pre className="code">{l.code}</pre>}
  {l.takeaways.length > 0 && <ol className="keys">{l.takeaways.map((t, i) => <li key={i}>{t}</li>)}</ol>}</>;

function Bite({ l, i }: { l: Lesson; i: number }) {
  const [open, set] = useState(false), kind = l.kind === 'lesson' ? 'fact' : l.kind;
  return <div className={`bite k-${kind} n${i % 3}`}><span className="eye">{kind} · {l.topic}</span>
    {kind === 'quote' ? <><b className="big">“{l.quote}”</b><p>{l.title}</p></> : kind === 'question' ? <><b>{l.question}</b>{open ? <p aria-live="polite">{l.answer}</p> : <button onClick={() => set(true)}>Tap for the answer</button>}</>
      : <><b>{l.title}</b>{l.body && <p>{l.body}</p>}{l.code && <code>{l.code}</code>}</>}</div>;
}
function Bites({ x, look, name }: { x: Issue; look: Settings; name: string }) {
  const [topic, setTopic] = useState(''), topics = [...new Set(x.lessons.map(l => l.topic))], shown = x.lessons.filter(l => !topic || l.topic === topic);
  return <div className="txt top"><p className="eye">{name} · Issue {x.number} · Bites</p><h1>{titleOf(x)}</h1>
    {topics.length > 1 && <div className="chips round">{['', ...topics].map(t => <button key={t} aria-pressed={t === topic} onClick={() => setTopic(t)}>{t || 'All'}</button>)}</div>}
    <div className="bites">{shown.map((l, i) => <Bite key={x.lessons.indexOf(l)} l={l} i={i} />)}<Art x={x} look={look} /></div></div>;
}

export type EndProps = { next?: { x: Summary; m: Magazine }; feel: string | null; feedback: string; onFeedback: (feel: string, text: string) => void };
function End({ x, next, feel, feedback, onFeedback }: EndProps & { x: Issue }) {
  const [text, setText] = useState(feedback);
  return <div className="scr txt top"><p className="eye">Complete</p><h1>You finished issue {x.number}</h1>
    <Pick label="How did it feel?" value={feel ?? undefined} options={[['easy', 'Too easy'], ['right', 'Just right'], ['hard', 'Too hard']]} onPick={f => onFeedback(f, text)} />
    <label className="lab">Feedback (optional)<textarea maxLength={1000} placeholder="What worked or felt off?" value={text} onChange={e => setText(e.target.value)} onBlur={() => { if (feel && text !== feedback) onFeedback(feel, text); }} /></label>
    {!feel && text && <p className="meta">Pick how it felt to send this to Claude.</p>}
    {next ? <><p className="eye dim">Up next · {next.m.name} {next.x.number}</p><button className="plainbtn" onClick={() => go(readHash(next.x))} aria-label={`Read ${titleOf(next.x)}`}><Cover x={next.x} m={next.m} /></button><Btn className="pill" onClick={() => go(readHash(next.x))}>Read next →</Btn></>
      : <div className="caught"><b>All caught up</b><span className="meta">Your next issue appears here once Claude publishes it.</span></div>}
    <div className="pair"><Btn two onClick={() => go('today')}>Today</Btn><Btn two onClick={() => go('issues')}>All issues</Btn></div></div>;
}

function Sheet({ x, look, onLook, onWhole, onAsk, onClose }: { x: Issue; look: Settings; onLook: (l: Look) => void; onWhole: () => void; onAsk: (length: string) => void; onClose: () => void }) {
  const box = useRef<HTMLDialogElement>(null), [want, setWant] = useState(x.length);
  useEffect(() => { box.current?.showModal(); }, []);
  return <dialog className="sheet" ref={box} onClose={onClose} onClick={e => { if (e.target === box.current) box.current?.close(); }}><div>
    <div className="bar"><span><h2>Reading settings</h2><span className="eye">This issue only</span></span><button className="x" aria-label="Close" onClick={() => box.current?.close()}>✕</button></div>
    <Pick label="Length" value={want} options={LENGTHS} onPick={setWant} />
    {want !== x.length && <p className="meta">A different length has to be written again. <button className="link in" onClick={() => { onAsk(want); box.current?.close(); }}>Ask Claude for a {want} version</button></p>}
    <Pick label="Page turn animation" value={look.turn} options={TURNS} onPick={turn => onLook({ turn })} />
    <TextSize value={look.textSize} set={textSize => onLook({ textSize })} />
    <Pick label="Template" value={look.template} options={TEMPLATES} onPick={template => onLook({ template })} />
    <button className="link red mid" onClick={() => { onWhole(); box.current?.close(); }}>Apply to the whole magazine</button></div></dialog>;
}

type Turn = { dir: 1 | -1; to: number };
const calm = matchMedia('(prefers-reduced-motion: reduce)');
type Props = { x: Issue; look: Settings; name: string; start?: number; onRead: (lessons: number[]) => void; onClose: () => void; end?: EndProps; settings?: Omit<Parameters<typeof Sheet>[0], 'x' | 'look' | 'onClose'>; sample?: ReactNode };

export function Reader({ x, look, name, start = 0, onRead, onClose, end, settings, sample }: Props) {
  const pages = useMemo(() => paginate(x, look), [x, look.split]), last = pages.length - 1;
  const [p, setP] = useState(() => Math.max(0, pages.findIndex(g => g.l === start))), [turning, setTurning] = useState<Turn | null>(null), [controls, setControls] = useState(false), [hint, setHint] = useState(false), [sheet, setSheet] = useState(false);
  const book = useRef<HTMLDivElement>(null), flap = useRef<HTMLDivElement>(null), cast = useRef<HTMLDivElement>(null), lift = useRef<HTMLDivElement>(null), under = useRef<HTMLDivElement>(null);
  const live = useRef({ p, at: 0, turn: null as Turn | null, busy: false, dragged: false, frame: 0, mode: look.turn, drag: null as null | { x: number; y: number; t: number; id: number } }).current;
  live.p = p;
  if (!live.turn) live.mode = look.turn;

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
    let edge = w * (1 - k);
    if (live.mode === 'hinge') { L.transformOrigin = '0 50%'; L.transform = `perspective(1500px) rotateY(${-90 * k}deg)`; edge = w * Math.cos(k * Math.PI / 2); }
    else if (live.mode === 'stack') { L.transform = `translateX(${-112 * k}%) rotate(${-7 * k}deg)`; if (under.current) under.current.style.transform = `scale(${.93 + .07 * k})`; }
    else L.transform = `translateX(${-100 * k}%)`;
    C.transform = `translateX(${edge}px)`;
    C.opacity = live.mode === 'stack' ? '0' : String(Math.min(1, k * 6) * (1 - k * .7));
  }, []);

  const begin = useCallback((dir: 1 | -1) => {
    const to = live.p + dir;
    if (to < 0 || to > last) return false;
    live.turn = { dir, to };
    flushSync(() => { setControls(false); setTurning(live.turn); });
    fold(dir > 0 ? 0 : 1);
    return true;
  }, [last]);

  const settle = useCallback((ok: boolean) => {
    const t = live.turn!, from = live.at, to = (t.dir > 0) === ok ? 1 : 0, ms = calm.matches ? 0 : 160 + 420 * Math.abs(to - from), t0 = performance.now();
    live.busy = true;
    const step = (now: number) => {
      const k = ms ? Math.min(1, Math.max(0, (now - t0) / ms)) : 1;
      fold(from + (to - from) * (1 - (1 - k) ** 3));
      if (k < 1) { live.frame = requestAnimationFrame(step); return; }
      for (const el of [lift.current, under.current]) if (el) Object.assign(el.style, { clipPath: '', transform: '', transformOrigin: '', opacity: '' });
      live.turn = null; live.busy = false;
      flushSync(() => { setTurning(null); if (ok) setP(t.to); });
      const was = pages[t.to - 1];
      if (ok && t.dir > 0 && was && pages[t.to]!.l !== was.l) onRead(was.k === 'all' ? x.lessons.map((_, i) => i) : [was.l]);
    };
    live.frame = requestAnimationFrame(step);
  }, [onRead, pages]);

  const turn = useCallback((dir: 1 | -1) => { if (!live.turn && !live.busy && begin(dir)) { setHint(false); settle(true); } }, [begin, settle]);

  useEffect(() => () => cancelAnimationFrame(live.frame), []);
  useEffect(() => {
    let seen = true;
    try { seen = !!localStorage.getItem('hint'); localStorage.setItem('hint', '1'); } catch { /* private mode */ }
    if (seen) return;
    setHint(true);
    const id = setTimeout(() => setHint(false), 4000);
    return () => clearTimeout(id);
  }, []);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (document.querySelector('dialog[open]') || (e.target as Element).closest?.('textarea,input')) return;
      if (e.key === 'ArrowRight') turn(1); if (e.key === 'ArrowLeft') turn(-1); if (e.key === 'Escape') onClose();
    };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, [turn, onClose]);

  const move = (e: React.PointerEvent) => {
    const d = live.drag;
    if (!d || e.pointerId !== d.id) return;
    const mx = e.clientX - d.x, my = e.clientY - d.y;
    if (!live.turn) {
      if (Math.abs(my) > 12 && Math.abs(my) > Math.abs(mx)) { live.drag = null; return; }
      if (Math.abs(mx) < 9) return;
      live.dragged = true;
      if (!begin(mx < 0 ? 1 : -1)) { live.drag = null; return; }
      book.current!.setPointerCapture(e.pointerId); setHint(false);
    }
    const t = live.turn!, k = Math.min(1, Math.max(0, -mx * t.dir / book.current!.clientWidth));
    fold(t.dir > 0 ? k : 1 - k);
  };
  const up = (e: React.PointerEvent) => {
    const d = live.drag, t = live.turn;
    if (!d || e.pointerId !== d.id) return;
    live.drag = null;
    if (!t || live.busy) return;
    const k = t.dir > 0 ? live.at : 1 - live.at, speed = k * book.current!.clientWidth / Math.max(1, e.timeStamp - d.t);
    settle(e.type === 'pointerup' && (k > .3 || (k > .06 && speed > .45)));
  };

  const page = (n: number) => {
    const g = pages[n]!, l = x.lessons[g.l]!;
    if (g.k === 'end') return end ? <End x={x} {...end} /> : <div className="scr txt top"><h1>That’s the sample</h1>{sample}</div>;
    const after = pages[n + 1]!, nextL = x.lessons[after.l];
    const body = g.k === 'all' ? (x.length === 'bites' ? <Bites x={x} look={look} name={name} /> : x.lessons.map((o, i) => <section key={i}><Art x={x} look={look} lesson={i} /><div className="txt"><p className="eye">{o.topic} · {o.minutes} min</p><h1>{o.title}</h1><Paras text={o.body} /><Extras l={o} />
        {o.sections.map((s, j) => <div key={j}><h2>{s.heading}</h2><Paras text={s.body} />{s.quote && <p className="quote">{s.quote}</p>}</div>)}{o.question && <><h2>{o.question}</h2><Answer l={o} /></>}</div></section>))
      : g.k === 'story' ? <><Art x={x} look={look} lesson={g.l} /><div className="txt first"><p className="eye">{l.topic} · {l.minutes} min</p><h1>{l.title}</h1><Paras text={l.body} /><Extras l={l} /></div></>
      : g.k === 'section' ? <div className="txt top"><p className="eye dim">{l.title}</p><h2 className="sec">{l.sections[g.s]!.heading}</h2><Paras text={l.sections[g.s]!.body} />{l.sections[g.s]!.quote && <p className="quote">{l.sections[g.s]!.quote}</p>}</div>
      : <div className="txt top"><p className="eye">Quick check</p><h1>{l.question}</h1><Answer l={l} />{nextL && <button className="next" onClick={() => turn(1)}><Art x={x} look={look} lesson={after.l} /><span><small>Next lesson</small><b>{nextL.title}</b></span><span aria-hidden="true">→</span></button>}</div>;
    return <><div className="scr">{body}</div><div className="folio"><span>Page {n + 1} of {last}</span><span>{minutes(x)} min</span></div><button className="corner" aria-label="Turn the page" onClick={() => turn(1)} /></>;
  };

  const shown = turning ? [p, turning.to] : [p], lifted = turning && (turning.dir > 0 ? p : turning.to), g = pages[p]!;
  const cls = `page t-${look.template} f-${look.font}`;
  return <div className={`reader ${controls || sample ? 'ctl' : ''}`} style={{ ...vars(look.inks), '--size': `${look.textSize}px` } as CSSProperties}>
    <div className="rtop"><Fab at="l" label="Close" onClick={onClose}>{sample ? '←' : '✕'}</Fab>
      {!sample && <div className="prog">{g.k === 'end' ? 'Finished' : `Page ${p + 1} of ${last}`}<Progress of={last} on={j => j <= p} /></div>}
      {sample ? <span className="fab r w eye">Sample</span> : settings && <Fab at="r" label="Reading settings" onClick={() => setSheet(true)}>Aa</Fab>}
      {!sample && p > 0 && <Fab at="l low" label="Previous page" onClick={() => turn(-1)}>←</Fab>}</div>
    <div className="book" ref={book} onPointerDown={e => { live.dragged = false; if (!live.busy && !live.drag && e.isPrimary && !(e.target as Element).closest('textarea')) live.drag = { x: e.clientX, y: e.clientY, t: e.timeStamp, id: e.pointerId }; }}
      onPointerMove={move} onPointerUp={up} onPointerCancel={up} onDragStart={e => e.preventDefault()}
      onClickCapture={e => { if (live.dragged) { live.dragged = false; if (e.detail) e.stopPropagation(); } }}
      onClick={e => { if (!(e.target as Element).closest('button,label')) setControls(v => !v); }}>
      {shown.map(n => <div key={n} className={cls} ref={n === lifted ? lift : under} inert={turning !== null && n !== p} style={{ zIndex: n === lifted ? 2 : 0 }}>{page(n)}</div>)}
      {turning && <><div className="cast" ref={cast} />
        {live.mode === 'curl' && <div className="flap" ref={flap} inert><div className="edge" /><div className={cls}><div className="ghost">{page(lifted!)}</div><div className="sh" /></div></div>}
        {live.mode === 'flipboard' && <div className="flap" ref={flap} inert><div className={`${cls} lowhalf`}>{page(lifted!)}</div><div className={`${cls} tophalf`}>{page(turning.dir > 0 ? turning.to : p)}</div></div>}</>}
    </div>
    {hint && !sample && <div className="hint">Swipe to turn, tap for controls</div>}
    {sample && g.k !== 'end' && <div className="dock">{sample}</div>}
    {sheet && settings && <Sheet x={x} look={look} {...settings} onClose={() => setSheet(false)} />}
  </div>;
}

const blank = { read: false, minutes: 2, quote: '', code: '', takeaways: [], sections: [], kind: 'lesson' as const };
/** Shown by "See a sample" and "Try it". */
export const sampleIssue = (length: string): Issue => ({
  id: 'sample', magazine: '', date: '2026-01-04', number: 12, title: length === 'bites' ? 'Tuesday Bites' : '', length, draft: false, look: {}, feel: null, feedback: '', inks: 0, art: 2,
  lessons: length === 'bites' ? [
    { ...blank, kind: 'fact', topic: 'Science', title: 'Why honey never spoils', body: 'Honey holds very little water and is quite acidic, so bacteria cannot grow in it.', question: '', answer: '' },
    { ...blank, kind: 'question', topic: 'Language', title: 'Queue', body: '', question: 'Why is “queue” said like the letter Q?', answer: 'It came through French, and English kept the spelling but only the first sound.' },
    { ...blank, kind: 'code', topic: 'Shell', title: 'Find what holds port 3000', body: '', code: 'lsof -ti :3000', question: '', answer: '' },
    { ...blank, kind: 'word', topic: 'Language', title: 'Tsundoku', body: 'Buying books and letting them pile up unread.', question: '', answer: '' },
  ] : [
    { ...blank, topic: 'AI Agents', title: 'The discipline of short memory', body: 'Agents often fail not because they reason badly, but because they carry every dead end forward. Pruning old results keeps the working set sharp.\n\nTreat context like a desk rather than an attic. Each new step starts with only the facts that still matter.', quote: 'Treat context like a desk, not an attic.', takeaways: ['Summarise long results into one line.', 'Drop what no longer changes the next step.'], sections: length === 'long' ? [{ heading: 'Keep the working set small', body: 'Before each step, ask whether the previous output still changes the next decision. If it does not, shorten it and move on.', quote: '' }] : [], question: 'What should an agent do with old results?', answer: 'Shorten or drop them once they stop affecting the next step.' },
  ],
});
