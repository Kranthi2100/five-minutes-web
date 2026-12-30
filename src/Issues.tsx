import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Summary } from './api.ts';
import { useTokens } from './Writer.tsx';
import { addDays, Art, AskCta, Btn, Cover, Fab, go, home, Icon, isRead, longDay, lookOf, minutes, monthName, plural, readHash, readLabel, shortDay, status, stripDay, titleOf, sampleLook, useLib, vars } from './parts.tsx';
import { Install } from './Install.tsx';
import { Pic } from './pics.tsx';
import { Reader, sampleIssue } from './Reader.tsx';
import { schedule, daysOf } from './Topics.tsx';
import { hasMade, kitLeft, StarterCard } from './Subscribe.tsx';

const SAMPLE = sampleIssue('short');

/** Pull the list down past the top to fetch again, the way phone apps do. */
function usePull(box: React.RefObject<HTMLDivElement | null>, reload: () => unknown) {
  const [y, setY] = useState(0), [busy, setBusy] = useState(false), live = useRef({ from: -1, y: 0 }).current, SPAN = 80;
  const stop = () => { live.from = -1; live.y = 0; setY(0); };
  const on = {
    onTouchStart: (e: React.TouchEvent) => { live.from = e.touches.length === 1 && (box.current?.scrollTop ?? 1) <= 0 && !busy ? e.touches[0]!.clientY : -1; },
    onTouchMove: (e: React.TouchEvent) => {
      if (live.from < 0) return;
      const d = e.touches[0]!.clientY - live.from;
      if (d <= 0) { stop(); return; }
      live.y = Math.min(SPAN * 1.5, d * .5);
      setY(live.y);
    },
    onTouchEnd: async () => {
      const far = live.y >= SPAN;
      stop();
      if (!far || busy) return;
      setBusy(true);
      try { await reload(); } finally { setBusy(false); }
    },
    onTouchCancel: stop,
  };
  const shown = busy ? SPAN : y;
  const mark = <div className={`pull ${busy ? 'spin' : ''}`} style={{ height: `${shown}px`, opacity: shown ? 1 : 0 }} aria-hidden={!busy}>
    <Icon name="refresh" />{busy && <span role="status" className="sr">Checking for new issues</span>}</div>;
  return { on, mark };
}
const Empty = () => { const { lib } = useLib(); return <div className="empty"><Pic name="issue" className="framed" /><h2>No issues yet</h2><p>Every issue your AI writes is kept here, so you can read it again or search it.</p><Btn onClick={() => go('today')}>See what’s left to set up</Btn>
  <AskCta lib={lib} title="Ask your AI for a magazine" about="It writes the first issue for you" /></div>; };

/** Shown while the app's own AI writes, or when it could not. */
function Writing({ big }: { big?: boolean }) {
  const { lib, pen } = useLib(), d = lib.ai.due[0], what = d ? d.topics.slice(0, 2).join(' and ') : 'next';
  if (pen.err) return <section className="writing stop" role="alert"><h2>Your issue is not written yet</h2><p>{pen.err}</p><div className="two2"><button className="red" onClick={pen.retry}>Try again</button><button onClick={() => go('writer')}>AI writer</button></div></section>;
  if (!pen.busy) return null;
  return big ? <section className="writing" role="status"><div className="draw" aria-hidden="true"><em />{[88, 64, 92, 76, 50].map((w, i) => <i key={i} style={{ width: `${w}%`, animationDelay: `${i * .22}s` }} />)}</div><h1>Writing your {what} issue</h1><p>This takes about a minute. You can look around while you wait.</p></section>
    : <p className="note penning" role="status"><b>Writing your {what} issue</b><span aria-hidden="true"><i /><i /><i /></span></p>;
}

/** Today before the first issue: what is done, what is left, and what to expect. */
function Start() {
  const { lib, pen, reload } = useLib(), { list, seen: used, err } = useTokens(15000), app = lib.ai.on && lib.ai.writer === 'app', seen = app || used, soon = lib.arriving[0], [sample, setSample] = useState(false);
  // Shows the first issue as soon as it lands, without leaving the screen.
  useEffect(() => { reload(); const t = setInterval(() => { if (!document.hidden) reload(); }, 15000); return () => clearInterval(t); }, [reload]);
  const m = lib.magazines.find(x => x.active && x.settings.categories.some(c => c.count && daysOf(x, c).length)) ?? lib.magazines.find(x => x.active) ?? lib.magazines[0]!, s = m.settings, look = sampleLook('poster');
  const topics = s.categories.some(c => c.count), days = m.active && (topics ? s.categories.some(c => c.count && daysOf(m, c).length) : !!s.days.length), left = [topics, days, !!seen].filter(x => !x).length;
  const rows = [[topics, 'Topics chosen', 'Choose your topics', 'Choose', 'setup/1'], [days, `Schedule set. ${schedule(m)}`, m.active ? 'Set a schedule' : 'Subscribe to a magazine', m.active ? 'Set' : 'Choose', m.active ? 'setup/4' : 'studio'], [!!seen, app ? 'Five Minutes AI is ready to write' : 'Your AI is connected', list?.length ? 'Waiting for your AI’s first run' : 'Connect your AI', list?.length ? 'Check' : 'Connect', 'writer']] as const;
  const first = rows.findIndex(([ok]) => !ok);
  if (pen.busy || pen.err) return <Writing big />;
  return <><Pic name="typewriter" className="wide" /><h1>{left ? `${['', 'One step', 'Two steps', 'Three steps'][left]} left` : 'Your first issue is on its way'}</h1>
    <p>{topics && days && !seen ? 'Connect your AI and your first issue appears here after it runs.' : left ? 'Finish these and your AI can write your first issue.' : soon ? `${soon.title} is written. It opens on ${shortDay(soon.date)} at ${new Date(soon.arrives).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: lib.timezone })}.` : app ? 'It is written when you open the app on your next publishing day.' : 'It appears here after your AI’s next run on a publishing day.'}</p>
    <ul className="todo">{rows.map(([ok, done, todo, label, to], i) => <li key={to}><span className={`tick ${ok ? 'on' : ''}`} aria-hidden="true">{ok && '✓'}</span><b>{ok ? done : todo}<span className="sr">{ok ? ', done' : ', not done'}</span></b>{!ok && <button className={`mini ${i === first ? 'red' : ''}`} onClick={() => go(to)}>{label}</button>}</li>)}</ul>
    {err && <p role="alert" className="error">{err}</p>}
    {kitLeft(lib) && <StarterCard />}
    <button className="taste" onClick={() => setSample(true)}><Art x={{ art: 0 }} look={{ ...look, inks: 1 }} /><span><b>Read a sample issue</b><span className="meta">See what you will get</span></span><span aria-hidden="true">→</span></button>
    {sample && <Reader x={SAMPLE} look={look} name="Sample" onRead={() => {}} onClose={() => setSample(false)} sample={<Btn className="pill" onClick={() => setSample(false)}>Close the sample</Btn>} />}</>;
}
/** Nothing new arrives without a writer. */
function Nudge() {
  const { lib } = useLib(), { list, seen } = useTokens();
  const [text, to] = !(lib.ai.on && lib.ai.writer === 'app') && list && !seen ? ['Connect your AI to get new issues', 'writer'] : [];
  return text ? <button className="note" onClick={() => go(to!)}><b>{text}</b><span aria-hidden="true">→</span></button> : null;
}
const open = (x: Summary) => go(`issue/${x.id}`);

const calm = matchMedia('(prefers-reduced-motion: reduce)'), smooth = () => calm.matches ? 'auto' as const : 'smooth' as const;
/** Where the reader left Today, so closing an issue does not lose the place. */
const kept = { top: 0, left: 0, more: 0 };
export const startToday = () => { kept.top = kept.left = 0; };

/** The newest day: one big cover for each issue. Swipe, or use the arrows. */
function Hero({ day }: { day: Summary[] }) {
  const { lib, mag } = useLib(), [at, setAt] = useState(0), rail = useRef<HTMLDivElement>(null), many = day.length > 1, date = day[0]!.date, soon = lib.arriving.find(a => a.date === lib.today);
  const step = () => { const [a, b] = [...rail.current!.children] as HTMLElement[]; return b ? b.offsetLeft - a!.offsetLeft : 1; };
  const move = (n: number) => rail.current!.scrollTo({ left: n * step(), behavior: smooth() });
  // A new issue goes in front, so show it. Otherwise return to where the reader was.
  const newest = useRef(day[0]!.id);
  useLayoutEffect(() => { if (newest.current !== day[0]!.id) { newest.current = day[0]!.id; kept.left = 0; } rail.current!.scrollLeft = kept.left; }, [day[0]!.id]);
  return <section className="day first" data-date={date}><div className="dayhead"><h2>{dayName(date, lib.today)}</h2>{many && <><span>{at + 1} of {day.length}</span><button aria-label="Previous issue" disabled={!at} onClick={() => move(at - 1)}>←</button><button aria-label="Next issue" disabled={at >= day.length - 1} onClick={() => move(at + 1)}>→</button></>}</div>
    {date !== lib.today && <p className="meta">{soon ? `Today’s issue opens at ${new Date(soon.arrives).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: lib.timezone })}.` : 'No new issue yet today.'}</p>}
    <div className={`covers ${many ? 'many' : ''}`} ref={rail} onScroll={e => { const r = e.currentTarget; kept.left = r.scrollLeft; setAt(Math.min(day.length - 1, r.scrollLeft + r.clientWidth >= r.scrollWidth - 4 ? day.length - 1 : Math.round(r.scrollLeft / step()))); }}>{day.map(x => { const m = mag(x.magazine), look = lookOf(x, m); return <section key={x.id} className={`big t-${look.template} f-${look.font}`} style={vars(look.inks)}>
      <div className="bighead"><b>{m.name}</b><span>No. {x.number}<button className="edit" aria-label={`Edit ${m.name}`} onClick={() => go(`magazine/${m.id}`)}><Icon name="gear" />Edit</button></span></div><button className="bigart" tabIndex={-1} aria-hidden="true" onClick={() => go(readHash(x))}><Art x={x} look={look} /></button>
      <div className="bigfoot"><h1>{titleOf(x)}</h1><button className="link" onClick={() => open(x)}>{plural(x.lessons.length, 'lesson')}, {minutes(x)} min</button><Btn className="pill wide" onClick={() => go(readHash(x))}>{isRead(x) ? 'Read again' : x.lessons.some(o => o.read) ? 'Continue' : 'Read'}</Btn></div></section>; })}</div></section>;
}
const dayName = (d: string, today: string) => d === today ? 'Today' : d === addDays(today, -1) ? 'Yesterday' : longDay(d);

/** A small cover with its date and whether it was read. */
const Tile = ({ x, to, date }: { x: Summary; to: string; date?: boolean }) => { const { mag } = useLib(); return <button className={`tile ${isRead(x) ? 'done' : ''}`} onClick={() => go(to)} aria-label={`${titleOf(x)}, ${mag(x.magazine).name}, ${status(x)}`}><Cover x={x} m={mag(x.magazine)} /><small>{date && `${shortDay(x.date)} · `}{isRead(x) ? '✓ Read' : x.draft || x.lessons.some(l => l.read) ? status(x) : `${minutes(x)} min`}</small></button>; };

const DAYS = 10;
/** Today first, then every earlier day below it. The strip on top shows where you are and jumps to a day. */
export function Today() {
  const { lib, pen, reload } = useLib(), out = lib.issues.filter(x => !x.draft), drafts = lib.issues.filter(x => x.draft), feed = useRef<HTMLDivElement>(null), strip = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState(kept.more), all = [...Map.groupBy(out, x => x.date)], days = all.slice(0, DAYS + more), [now, setNow] = useState('');
  const spots = () => [...feed.current!.querySelectorAll<HTMLElement>('.day')];
  const pull = usePull(feed, reload);
  const follow = () => { const f = feed.current!, list = spots(); kept.top = f.scrollTop; setNow((f.scrollTop + f.clientHeight >= f.scrollHeight - 4 && f.scrollTop > 4 ? list.at(-1) : list.findLast(s => s.offsetTop <= f.scrollTop + 130) ?? list[0])?.dataset.date ?? ''); };
  useLayoutEffect(() => { if (feed.current) { feed.current.scrollTop = kept.top; follow(); } }, []);
  useEffect(() => { const s = strip.current, b = s?.querySelector<HTMLElement>('[aria-current]'); if (s && b) s.scrollTo({ left: b.offsetLeft - (s.clientWidth - b.offsetWidth) / 2, behavior: smooth() }); }, [now]);
  const review = drafts[0] && <button className="note" onClick={() => open(drafts[0]!)}><b>{plural(drafts.length, 'draft')} to review</b><span aria-hidden="true">→</span></button>;
  const made = hasMade(lib), plus = <button className="plus" aria-label="New magazine" onClick={() => go('make')}><Icon name="plus" /></button>;
  if (!days.length) return <div className="view"><div className="bar"><h1>Five Minutes</h1>{plus}</div>{review || <Start />}<Install /></div>;
  const jump = (d: string) => { const s = spots().find(x => x.dataset.date === d); if (s) feed.current!.scrollTo({ top: s === spots()[0] ? 0 : s.offsetTop - strip.current!.offsetHeight, behavior: smooth() }); };
  return <><div className={`feed ${made ? '' : 'new'}`} ref={feed} onScroll={follow} {...pull.on}>{pull.mark}
    {(made || days.length > 1) && <div className="topbar">{days.length > 1 ? <nav className="daybar" ref={strip} aria-label="Days">{days.map(([d]) => <button key={d} aria-current={d === (now || days[0]![0]) ? 'date' : undefined} onClick={() => jump(d)}>{d === lib.today ? 'Today' : d === addDays(lib.today, -1) ? 'Yesterday' : stripDay(d)}</button>)}</nav> : <b>Five Minutes</b>}{made && plus}</div>}
    {review}<Writing />{!review && !pen.busy && !pen.err && <Nudge />}
    <Hero key={days[0]![0]} day={days[0]![1]} />
    {!made && <><button className="bigplus" onClick={() => go('make')}><Icon name="plus" /><span><b>Make your own magazine</b><small>Type anything you want to read about</small></span></button>
      <div className="pad0"><AskCta lib={lib} title="Or ask your AI to build it" about="Describe it and it picks the topics and the days" /></div></>}
    {days.slice(1).map(([d, list]) => <section className="day" key={d} data-date={d}><div className="dayhead"><h2>{dayName(d, lib.today)}</h2><span>{plural(list.length, 'issue')}</span></div><div className="row3">{list.map(x => <Tile key={x.id} x={x} to={readHash(x)} />)}</div></section>)}
    {all.length > days.length ? <button className="add" onClick={() => setMore(kept.more = more + DAYS)}>Show earlier days</button> : days.length > 1 && <button className="link mid" onClick={() => go('library')}>See everything in Library</button>}</div><Install /></>;
}

const FILTERS = [['all', 'All'], ['unread', 'Unread'], ['saved', 'Saved']] as const;
/** One shelf for each magazine. Searching or filtering shows matching covers from all of them. */
export function Library() {
  const { lib, mag } = useLib(), [f, setF] = useState<typeof FILTERS[number][0]>('all'), [q, setQ] = useState(''), s = q.trim().toLowerCase();
  if (!lib.issues.length) return <div className="view"><div className="bar"><h1>Library</h1></div><Empty /></div>;
  const list = lib.issues.filter(x => (f === 'saved' ? x.saved : f === 'unread' ? !isRead(x) : true) && (!s || `${x.number} ${shortDay(x.date)} ${monthName(x.date)} ${mag(x.magazine).name} ${x.title} ${x.lessons.map(l => `${l.title} ${l.topic}`).join(' ')}`.toLowerCase().includes(s)));
  const shelves = [...Map.groupBy(lib.issues, x => x.magazine)], started = lib.issues.filter(x => !x.draft && !isRead(x) && x.lessons.some(l => l.read)).slice(0, 10), plain = !s && f === 'all';
  const wall = <div className="grid">{list.map(x => <Tile key={x.id} x={x} to={`issue/${x.id}`} date />)}</div>;
  return <div className="view lib"><div className="bar"><h1>Library</h1><span className="meta">{plural(lib.issues.length, 'issue')}</span></div>
    <input type="search" aria-label="Search issues" placeholder="Search titles, topics or dates" value={q} onChange={e => setQ(e.target.value)} />
    <div className="chips">{FILTERS.map(([v, t]) => <button key={v} aria-pressed={v === f} onClick={() => setF(v)}>{t}</button>)}</div>
    {!plain ? list.length ? wall : <p className="none">{s ? 'No issues match. Try another word.' : f === 'saved' ? 'Nothing saved yet. Open an issue and tap Save.' : 'You have read everything.'}</p>
      : <>{started.length > 0 && <Row title="Keep reading" list={started} />}
        {shelves.length === 1 ? wall : shelves.map(([id, l]) => <Row key={id} title={mag(id).name} list={l.slice(0, 10)} all={() => go(`library/${id}`)} n={l.length} />)}</>}</div>;
}
const Row = ({ title, list, all, n = 0 }: { title: string; list: Summary[]; all?: () => void; n?: number }) => <section className="day"><div className="dayhead"><h2>{title}</h2>{all && <button className="link" aria-label={`All ${title} issues`} onClick={all}>All {n} →</button>}</div><div className="row3">{list.map(x => <Tile key={x.id} x={x} to={all ? `issue/${x.id}` : readHash(x)} date />)}</div></section>;

/** Every issue of one magazine, by month. */
export function OneShelf({ id }: { id: string }) {
  const { lib, mag } = useLib(), m = mag(id), list = lib.issues.filter(x => x.magazine === id);
  return <><div className="view lib titled"><div className="bar top"><h1>{m.name}</h1><button className="gear" aria-label={`${m.name} settings`} onClick={() => go(`magazine/${id}`)}><Icon name="gear" /></button></div>
    {[...Map.groupBy(list, x => monthName(x.date))].map(([month, l]) => <section key={month}><div className="dayhead"><h2>{month}</h2><span>{plural(l.length, 'issue')}</span></div><div className="grid">{l.map(x => <Tile key={x.id} x={x} to={`issue/${x.id}`} date />)}</div></section>)}
    {!list.length && <p className="none">No issues yet.</p>}</div><Fab at="l" label="Back to Library" onClick={() => go('library')}>←</Fab></>;
}

export function Detail({ x }: { x: Summary }) {
  const { lib, mag, act } = useLib(), m = mag(x.magazine), look = lookOf(x, m), same = lib.issues.filter(i => i.magazine === x.magazine), i = same.indexOf(x), older = same[i + 1], newer = same[i - 1], box = useRef<HTMLDialogElement>(null);
  return <><div className="view flush"><div className="hero"><Art x={x} look={look} /></div><div className="pad" style={vars(look.inks)}><p className="eye">{m.name} · No. {x.number} · {shortDay(x.date)}</p><h1 className="t32">{titleOf(x)}</h1>
    {x.draft && <p className="note"><b>Draft</b> Read it through, then publish or delete it.</p>}
    <div className="rows">{x.lessons.map((l, j) => <button key={j} className="row" onClick={() => go(`read/${x.id}/${j}`)}><span className={`dot ${l.read ? 'read' : ''}`}>{l.read && '✓'}</span><span><b>{l.title}</b><span className="meta">{l.topic} · {l.minutes} min</span></span><span aria-hidden="true">→</span></button>)}</div>
    <div className="bar">{older ? <button className="link" onClick={() => open(older)}>← No. {older.number}</button> : <span className="meta">First issue</span>}{newer ? <button className="link" onClick={() => open(newer)}>No. {newer.number} →</button> : <span className="meta">Newest issue</span>}</div>
    <button className="line1" onClick={() => go(`magazine/${m.id}`)}><span><b>Magazine settings</b><small>{m.name}</small></span><Icon name="gear" /></button>
    <button className="link red" onClick={() => box.current?.showModal()}>Delete issue</button></div></div>
    <Fab at="l" label="Back" onClick={() => go(home.list)}>←</Fab><Fab at="r w" label={x.saved ? 'Remove from saved' : 'Save issue'} aria-pressed={x.saved} onClick={() => act('PUT', `/issues/${x.id}/saved`, { saved: !x.saved })}>{x.saved ? 'Saved ✓' : 'Save'}</Fab>
    <div className="dock">{x.draft && <Btn onClick={() => act('POST', `/issues/${x.id}/publish`)}>Publish</Btn>}<Btn two={x.draft} onClick={() => go(readHash(x))}>{x.draft ? 'Preview' : `${readLabel(x)} →`}</Btn></div>
    <dialog ref={box}><h2>Delete No. {x.number}?</h2><p>Its lessons and reading progress are removed for good.</p>
      <Btn onClick={async () => { if (await act('DELETE', `/issues/${x.id}`)) go(home.list); }}>Delete issue</Btn><Btn two onClick={() => box.current?.close()}>Keep it</Btn></dialog></>;
}
