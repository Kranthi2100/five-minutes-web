import { useEffect, useMemo, useRef, useState } from 'react';
import type { Summary } from './api.ts';
import { useTokens } from './Writer.tsx';
import { Art, Btn, Cover, Fab, go, Icon, isRead, lookOf, minutes, monthName, plural, readHash, readLabel, shortDay, status, titleOf, sampleLook, useLib, vars } from './parts.tsx';
import { Install } from './Install.tsx';
import { Pic } from './pics.tsx';
import { Reader, sampleIssue } from './Reader.tsx';
import { schedule, daysOf } from './Topics.tsx';
import { kitLeft, StarterCard } from './Subscribe.tsx';

const SAMPLE = sampleIssue('short');
const Empty = () => <div className="empty"><Pic name="issue" className="framed" /><h2>No issues yet</h2><p>Every issue your AI writes is kept here, so you can read it again or search it.</p><Btn onClick={() => go('today')}>See what’s left to set up</Btn></div>;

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
/** One gentle next step for someone new. Nothing arrives without a writer, so that comes first once topics are chosen. */
function Nudge() {
  const { lib } = useLib(), { list, seen } = useTokens(), own = lib.magazines.find(m => m.active && !m.catalog);
  const [text, to] = own && !own.settings.categories.length && lib.issues.length < 6 ? ['Next: choose your own topics', 'setup/1'] : !(lib.ai.on && lib.ai.writer === 'app') && list && !seen ? ['Connect your AI to get new issues', 'writer'] : [];
  return text ? <button className="note" onClick={() => go(to!)}><b>{text}</b><span aria-hidden="true">→</span></button> : null;
}
const open = (x: Summary) => go(`issue/${x.id}`);

/** Today is the cover itself. Several issues on one day sit side by side. */
export function Today() {
  const { lib, mag, pen } = useLib(), out = lib.issues.filter(x => !x.draft), drafts = lib.issues.filter(x => x.draft), day = out.filter(x => x.date === out[0]!.date), [at, setAt] = useState(0);
  const review = drafts[0] && <button className="note" onClick={() => open(drafts[0]!)}><b>{plural(drafts.length, 'draft')} to review</b><span aria-hidden="true">→</span></button>;
  if (!out.length) return <div className="view"><div className="bar"><h1>Five Minutes</h1><button className="link" onClick={() => go('guide')}>Guide</button></div>{review || <Start />}<Install /></div>;
  const many = day.length > 1;
  return <div className={`today ${many ? 'many' : ''}`}>{review}<Writing />{!review && !pen.busy && !pen.err && <Nudge />}{many && <p className="count"><b>{day[0]!.date === lib.today ? 'Today' : shortDay(day[0]!.date)}, {Math.min(at + 1, day.length)} of {day.length}</b><span className="dots" aria-hidden="true">{day.map((x, i) => <i key={x.id} className={i === at ? 'on' : ''} />)}</span></p>}
    <div className="covers" onScroll={e => { const r = e.currentTarget; setAt(Math.round(r.scrollLeft / (r.firstElementChild as HTMLElement).offsetWidth)); }}>{day.map(x => { const m = mag(x.magazine), look = lookOf(x, m); return <section key={x.id} className={`big t-${look.template} f-${look.font}`} style={vars(look.inks)}>
      <div className="bighead"><b>{m.name}</b><span>{!many && x.date !== lib.today && `${shortDay(x.date)} · `}No. {x.number}<button className="gear" aria-label={`${m.name} settings`} onClick={() => go(`magazine/${m.id}`)}><Icon name="gear" /></button></span></div><button className="bigart" tabIndex={-1} aria-hidden="true" onClick={() => go(readHash(x))}><Art x={x} look={look} /></button>
      <div className="bigfoot"><h1>{titleOf(x)}</h1><button className="link" onClick={() => open(x)}>{plural(x.lessons.length, 'lesson')}, {minutes(x)} min</button><Btn className="pill wide" onClick={() => go(readHash(x))}>{isRead(x) ? 'Read again' : x.lessons.some(o => o.read) ? 'Continue' : 'Read'}</Btn></div></section>; })}</div><Install /></div>;
}

function Stand({ list }: { list: Summary[] }) {
  const { mag } = useLib(), [at, setAt] = useState(0), x = list[Math.min(at, list.length - 1)]!, near = list.slice(0, 60);
  return <div className="stand">
    <div className="rail" onScroll={e => { const r = e.currentTarget, w = (r.firstElementChild as HTMLElement).offsetWidth; setAt(Math.round(r.scrollLeft / w)); }}>
      {near.map((o, i) => <button key={o.id} className={i === at ? 'on' : i < at ? 'gone' : ''} aria-label={i === at ? `Open ${titleOf(o)}` : `Show ${titleOf(o)}`} onClick={e => i === at ? open(o) : e.currentTarget.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' })}><Cover x={o} m={mag(o.magazine)} /></button>)}</div>
    <p className="meta">{mag(x.magazine).name} · {shortDay(x.date)} · {status(x)}{x.saved && ' · Saved'}</p></div>;
}

function Wall({ list }: { list: Summary[] }) {
  const { lib, mag } = useLib(), [q, setQ] = useState(''), [topic, setTopic] = useState('');
  const topics = useMemo(() => [...new Set(list.flatMap(x => x.lessons.map(l => l.topic)))].slice(0, 12), [list]), s = q.trim().toLowerCase();
  const found = list.filter(x => (!topic || x.lessons.some(l => l.topic === topic)) && (!s || `${x.number} ${shortDay(x.date)} ${monthName(x.date)} ${mag(x.magazine).name} ${x.title} ${x.lessons.map(l => `${l.title} ${l.topic}`).join(' ')}`.toLowerCase().includes(s)));
  const [first, ...rest] = found;
  return <><input type="search" aria-label="Search issues" placeholder="Search issues, magazines or topics" value={q} onChange={e => setQ(e.target.value)} />
    <div className="chips">{['', ...topics].map(t => <button key={t} aria-pressed={t === topic} onClick={() => setTopic(t)}>{t || 'All'}</button>)}</div>
    {first ? <><button className="feature" onClick={() => open(first)}><Cover x={first} m={mag(first.magazine)} /><span><span className="eye">{first.date === lib.today ? 'Today' : shortDay(first.date)} · {minutes(first)} min</span>{first.lessons.slice(0, 5).map((l, i) => <span key={i} className="line">{l.title}</span>)}<b>{first.draft ? 'Review draft' : 'Open issue'} →</b></span></button>
      <div className="grid">{rest.map(x => <button key={x.id} onClick={() => open(x)} aria-label={`Open ${titleOf(x)}`}><Cover x={x} m={mag(x.magazine)} /><span className="meta">{shortDay(x.date)} · {status(x)}</span></button>)}</div></>
      : <p className="none">No issues match. Try another word or topic.</p>}</>;
}

const FILTERS = [['all', 'All'], ['unread', 'Unread'], ['saved', 'Saved']] as const;
export function Library() {
  const { lib } = useLib(), [f, setF] = useState<typeof FILTERS[number][0]>('all'), [search, setSearch] = useState(false);
  if (!lib.issues.length) return <div className="view"><div className="bar"><h1>Library</h1></div><Empty /></div>;
  const list = lib.issues.filter(x => f === 'saved' ? x.saved : f === 'unread' ? !isRead(x) : true);
  return <div className={search ? 'view' : 'shelf'}><div className="bar"><h1>{search ? 'All issues' : 'Library'}</h1><button className="mini" onClick={() => setSearch(!search)}>{search ? 'Close' : 'See all'}</button></div>
    {search ? <Wall list={lib.issues} /> : <>{list.length ? <Stand key={f} list={list} /> : <p className="none">{f === 'saved' ? 'Nothing saved yet. Open an issue and tap Save.' : 'You have read everything.'}</p>}
      <div className="chips">{FILTERS.map(([v, t]) => <button key={v} aria-pressed={v === f} onClick={() => setF(v)}>{t}</button>)}</div></>}</div>;
}

export function Detail({ x }: { x: Summary }) {
  const { lib, mag, act } = useLib(), m = mag(x.magazine), look = lookOf(x, m), same = lib.issues.filter(i => i.magazine === x.magazine), i = same.indexOf(x), older = same[i + 1], newer = same[i - 1], box = useRef<HTMLDialogElement>(null);
  return <><div className="view flush"><div className="hero"><Art x={x} look={look} /></div><div className="pad" style={vars(look.inks)}><p className="eye">{m.name} · No. {x.number} · {shortDay(x.date)}</p><h1 className="t32">{titleOf(x)}</h1>
    {x.draft && <p className="note"><b>Draft</b> Read it through, then publish or delete it.</p>}
    <div className="rows">{x.lessons.map((l, j) => <button key={j} className="row" onClick={() => go(`read/${x.id}/${j}`)}><span className={`dot ${l.read ? 'read' : ''}`}>{l.read && '✓'}</span><span><b>{l.title}</b><span className="meta">{l.topic} · {l.minutes} min</span></span><span aria-hidden="true">→</span></button>)}</div>
    <div className="bar">{older ? <button className="link" onClick={() => open(older)}>← No. {older.number}</button> : <span className="meta">First issue</span>}{newer ? <button className="link" onClick={() => open(newer)}>No. {newer.number} →</button> : <span className="meta">Newest issue</span>}</div>
    <button className="line1" onClick={() => go(`magazine/${m.id}`)}><span><b>Magazine settings</b><small>{m.name}</small></span><Icon name="gear" /></button>
    <button className="link red" onClick={() => box.current?.showModal()}>Delete issue</button></div></div>
    <Fab at="l" label="Library" onClick={() => go('library')}>←</Fab><Fab at="r w" label={x.saved ? 'Remove from saved' : 'Save issue'} aria-pressed={x.saved} onClick={() => act('PUT', `/issues/${x.id}/saved`, { saved: !x.saved })}>{x.saved ? 'Saved ✓' : 'Save'}</Fab>
    <div className="dock">{x.draft && <Btn onClick={() => act('POST', `/issues/${x.id}/publish`)}>Publish</Btn>}<Btn two={x.draft} onClick={() => go(readHash(x))}>{x.draft ? 'Preview' : `${readLabel(x)} →`}</Btn></div>
    <dialog ref={box}><h2>Delete No. {x.number}?</h2><p>Its lessons and reading progress are removed for good.</p>
      <Btn onClick={async () => { if (await act('DELETE', `/issues/${x.id}`)) go('library'); }}>Delete issue</Btn><Btn two onClick={() => box.current?.close()}>Keep it</Btn></dialog></>;
}
