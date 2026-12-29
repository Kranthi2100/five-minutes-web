import { useEffect, useMemo, useRef, useState } from 'react';
import type { Summary } from './api.ts';
import { useTokens } from './Claude.tsx';
import { Art, Btn, Cover, Fab, go, inks, lookOf, minutes, monthName, plural, Progress, readHash, readLabel, shortDay, status, titleOf, sampleLook, useLib, vars } from './parts.tsx';
import { Install } from './Install.tsx';
import { Pic } from './pics.tsx';
import { Reader, sampleIssue } from './Reader.tsx';
import { daysText } from './Setup.tsx';

const Empty = () => <div className="empty"><Pic name="issue" className="framed" /><h2>No issues yet</h2><p>Every issue Claude writes is kept here, so you can read it again or search it.</p><Btn onClick={() => go('today')}>See what’s left to set up</Btn></div>;

/** Today before the first issue: what is done, what is left, and what to expect. */
function Start() {
  const { lib, reload } = useLib(), { list, seen, err } = useTokens(15000), [sample, setSample] = useState(false);
  // Shows the first issue as soon as it lands, without leaving the screen.
  useEffect(() => { reload(); const t = setInterval(() => { if (!document.hidden) reload(); }, 15000); return () => clearInterval(t); }, [reload]);
  const m = lib.magazines.find(x => x.active && x.settings.categories.some(c => c.count) && x.settings.days.length) ?? lib.magazines.find(x => x.active) ?? lib.magazines[0]!, s = m.settings, look = sampleLook('poster');
  const topics = s.categories.some(c => c.count), days = m.active && !!s.days.length, left = [topics, days, !!seen].filter(x => !x).length;
  const rows = [[topics, 'Topics chosen', 'Choose your topics', 'Choose', 'setup/1'], [days, `Schedule set, ${daysText(s.days)} at ${s.time}`, m.active ? 'Set a schedule' : 'Your magazine is paused', m.active ? 'Set' : 'Open', m.active ? 'setup/3' : 'magazines'], [!!seen, 'Claude is connected', list?.length ? 'Waiting for Claude’s first run' : 'Connect Claude', list?.length ? 'Check' : 'Connect', 'claude']] as const;
  const first = rows.findIndex(([ok]) => !ok);
  return <><Pic name="typewriter" className="wide" /><h1>{left ? `${['', 'One step', 'Two steps', 'Three steps'][left]} left` : 'Your first issue is on its way'}</h1>
    <p>{topics && days && !seen ? 'Connect Claude and your first issue appears here after it runs.' : left ? 'Finish these and Claude can write your first issue.' : 'It appears here after Claude’s next run on a publishing day.'}</p>
    <ul className="todo">{rows.map(([ok, done, todo, label, to], i) => <li key={to}><span className={`tick ${ok ? 'on' : ''}`} aria-hidden="true">{ok && '✓'}</span><b>{ok ? done : todo}<span className="sr">{ok ? ', done' : ', not done'}</span></b>{!ok && <button className={`mini ${i === first ? 'red' : ''}`} onClick={() => go(to)}>{label}</button>}</li>)}</ul>
    {err && <p role="alert" className="error">{err}</p>}
    <button className="taste" onClick={() => setSample(true)}><Art x={{ art: 0 }} look={{ ...look, inks: 1 }} /><span><b>Read a sample issue</b><span className="meta">See what you will get</span></span><span aria-hidden="true">→</span></button>
    {sample && <Reader x={sampleIssue('short')} look={look} name="Sample" onRead={() => {}} onClose={() => setSample(false)} sample={<Btn className="pill" onClick={() => setSample(false)}>Close the sample</Btn>} />}</>;
}
const open = (x: Summary) => go(`issue/${x.id}`);
const views = [['stand', 'Stand'], ['wall', 'Wall'], ['spines', 'Spines']] as const;

export function Today() {
  const { lib, mag } = useLib(), out = lib.issues.filter(x => !x.draft), drafts = lib.issues.filter(x => x.draft), x = out[0];
  return <div className="view"><div className="bar"><h1>Five Minutes</h1><span className="ends">{x && <span className="eye dim">{shortDay(x.date)}</span>}<button className="link" onClick={() => go('guide')}>Guide</button></span></div>
    {drafts[0] && <button className="note" onClick={() => open(drafts[0]!)}><b>{plural(drafts.length, 'draft')} to review</b><span aria-hidden="true">→</span></button>}
    {!x ? !drafts[0] && <Start /> : <><button className="plainbtn" onClick={() => open(x)} aria-label={`Open ${titleOf(x)}`}><Cover x={x} m={mag(x.magazine)} /></button>
      <Progress of={x.lessons.length} on={j => x.lessons[j]!.read} /><Btn onClick={() => go(readHash(x))}>{readLabel(x)}<span aria-hidden="true">→</span></Btn>
      {out.length > 1 && <><div className="head"><h2>Recent</h2><button className="link" onClick={() => go('issues')}>See all</button></div>
        <div className="strip">{out.slice(1, 9).map(o => <button key={o.id} onClick={() => open(o)} aria-label={`Open ${titleOf(o)}`}><Cover x={o} m={mag(o.magazine)} /></button>)}</div></>}</>}<Install /></div>;
}

function Stand({ list }: { list: Summary[] }) {
  const { mag } = useLib(), [at, setAt] = useState(0), rail = useRef<HTMLDivElement>(null), x = list[Math.min(at, list.length - 1)]!, look = lookOf(x, mag(x.magazine));
  const near = list.slice(0, 40);
  return <div className="stand" style={{ background: inks(look.inks)[0] }}>
    <div className="rail" ref={rail} onScroll={e => { const r = e.currentTarget, w = (r.firstElementChild as HTMLElement).offsetWidth; setAt(Math.round(r.scrollLeft / w)); }}>
      {near.map((o, i) => <button key={o.id} className={i === at ? 'on' : ''} aria-label={i === at ? `Open ${titleOf(o)}` : `Show ${titleOf(o)}`} onClick={e => i === at ? open(o) : e.currentTarget.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' })}><Cover x={o} m={mag(o.magazine)} /></button>)}</div>
    <p className="eye">{shortDay(x.date)} · {minutes(x)} min · {status(x)}</p><p className="topics">{[...new Set(x.lessons.map(l => l.topic))].join(' · ')}</p>
    <Btn className="pill" onClick={() => go(x.draft ? `issue/${x.id}` : readHash(x))}>{x.draft ? 'Review draft' : readLabel(x)} →</Btn></div>;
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

const SPINES = ['#b80a0a', '#1d4ed8', '#1c1e1f', '#0b5f9e', '#e4e6e9', '#d4301f'];
const Spines = ({ list }: { list: Summary[] }) => { const { mag } = useLib(); return <div className="spines">{list.map((x, i) => { const n = (list.length - i) % SPINES.length; return <button key={x.id} className={n === 4 ? 'pale' : ''} style={{ background: SPINES[n] }} onClick={() => open(x)}><b>{x.number}</b><span>{titleOf(x)}<em>{mag(x.magazine).name}</em></span><small>{shortDay(x.date)}<br />{status(x)}</small></button>; })}</div>; };

export function Issues() {
  const { lib } = useLib(), [view, set] = useState<string>(() => { try { return localStorage.getItem('issues') ?? 'stand'; } catch { return 'stand'; } });
  const pick = (v: string) => { set(v); try { localStorage.setItem('issues', v); } catch { /* private mode */ } };
  if (!lib.issues.length) return <div className="view"><div className="bar"><h1>Issues</h1></div><Empty /></div>;
  const tabs = <div className="tabs3" role="group" aria-label="Layout">{views.map(([v, t]) => <button key={v} aria-pressed={v === view} onClick={() => pick(v)}>{t}</button>)}</div>;
  if (view === 'stand') return <div className="view flush full">{tabs}<Stand list={lib.issues} /></div>;
  return <div className="view"><div className="bar">{tabs}<span className="eye dim">{plural(lib.issues.length, 'issue')}</span></div>{view === 'wall' ? <Wall list={lib.issues} /> : <Spines list={lib.issues} />}</div>;
}

export function Detail({ x }: { x: Summary }) {
  const { lib, mag, act } = useLib(), m = mag(x.magazine), look = lookOf(x, m), same = lib.issues.filter(i => i.magazine === x.magazine), i = same.indexOf(x), older = same[i + 1], newer = same[i - 1], box = useRef<HTMLDialogElement>(null);
  return <><div className="view flush"><div className="hero"><Art x={x} look={look} /></div><div className="pad" style={vars(look.inks)}><p className="eye">{m.name} · No. {x.number} · {shortDay(x.date)}</p><h1 className="t32">{titleOf(x)}</h1>
    {x.draft && <p className="note"><b>Draft</b> Read it through, then publish or delete it.</p>}
    {x.lessons.map((l, j) => <button key={j} className="row" onClick={() => go(`read/${x.id}/${j}`)}><span className={`dot ${l.read ? 'read' : ''}`}>{l.read && '✓'}</span><span><b>{l.title}</b><span className="meta">{l.topic} · {l.minutes} min</span></span><span aria-hidden="true">→</span></button>)}
    <div className="bar">{older ? <button className="link" onClick={() => open(older)}>← No. {older.number}</button> : <span className="meta">First issue</span>}{newer ? <button className="link" onClick={() => open(newer)}>No. {newer.number} →</button> : <span className="meta">Newest issue</span>}</div>
    <button className="link red" onClick={() => box.current?.showModal()}>Delete issue</button></div></div>
    <Fab at="l" label="All issues" onClick={() => go('issues')}>←</Fab>
    <div className="dock">{x.draft && <Btn onClick={() => act('POST', `/issues/${x.id}/publish`)}>Publish</Btn>}<Btn two={x.draft} onClick={() => go(readHash(x))}>{x.draft ? 'Preview' : `${readLabel(x)} →`}</Btn></div>
    <dialog ref={box}><h2>Delete No. {x.number}?</h2><p>Its lessons and reading progress are removed for good.</p>
      <Btn onClick={async () => { if (await act('DELETE', `/issues/${x.id}`)) go('issues'); }}>Delete issue</Btn><Btn two onClick={() => box.current?.close()}>Keep it</Btn></dialog></>;
}
