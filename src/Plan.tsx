import { useRef, useState, type FormEvent } from 'react';
import type { Lib, Magazine, Plan as PlanRow, PlanLesson } from './api.ts';
import { addDays, Btn, Fab, go, home, LENGTHS, longDay, Pick, plural, useLib } from './parts.tsx';
import { covered, timeOf, topicsOn } from './Topics.tsx';

type Slot = { id: string | null; magazine: string; date: string; status: 'planned' | 'skipped' | 'open'; byOwner?: boolean; data: PlanRow['data'] };
const lessonsOf = (m: Magazine, date: string, but = new Set<string>()): PlanLesson[] => topicsOn(m, date).filter(c => !but.has(c.name.toLowerCase())).flatMap(c => Array.from({ length: c.count }, () => ({ title: '', category: c.name, notes: '' })));

/** Everything already planned, plus the next week of publishing days nobody has planned yet. */
export function upcoming(lib: Lib): Slot[] {
  const rows: Slot[] = lib.plans.filter(p => p.status === 'planned' || p.date >= lib.today);
  const open = lib.magazines.filter(m => m.active).flatMap(m => [0, 1, 2, 3, 4, 5, 6, 7].map(n => addDays(lib.today, n))
    .filter(date => !lib.plans.some(p => p.magazine === m.id && p.date === date))
    .map((date): Slot => ({ id: null, magazine: m.id, date, status: 'open', data: { lessons: lessonsOf(m, date, date === lib.today ? covered(lib, m) : undefined) } })).filter(s => s.data.lessons.length));
  return [...rows, ...open].sort((a, b) => a.date.localeCompare(b.date));
}

/** The days your AI writes next, for one magazine or for all of them. Shows a few at first. */
export function Upcoming({ m: only, first }: { m?: Magazine; first: number }) {
  const { lib, mag, act } = useLib(), [more, setMore] = useState(first);
  const slots = upcoming(lib).filter(s => !only || s.magazine === only.id), ready = lib.arriving.filter(a => !only || a.magazine === only.id);
  const at = (s: Slot, name: string) => { const m = mag(s.magazine); return timeOf(m, m.settings.categories.find(c => c.name.toLowerCase() === name.toLowerCase())); };
  const skip = (s: Slot, skipped: boolean) => act(s.id ? 'PUT' : 'POST', s.id ? `/plan/${s.id}` : '/plan', { magazine: s.magazine, date: s.date, ...s.data, skipped });
  /** One line for each day: tap it to edit, or skip it. */
  const line = (s: Slot) => {
    const times = [...new Set(s.data.lessons.map(l => at(s, l.category)))].sort().join(', '), names = [...new Set(s.data.lessons.map(l => l.title || l.category))].join(', ');
    return { names, about: [times, plural(s.data.lessons.length, 'lesson'), s.status === 'skipped' ? 'Skipped' : s.status === 'open' ? '' : s.byOwner ? 'Planned by you' : 'Suggested by your AI'].filter(Boolean).join(' · ') };
  };
  const title = (date: string, id: string) => <span className="eye">{longDay(date)}{!only && lib.magazines.length > 1 && ` · ${mag(id).name}`}</span>;
  if (!slots.length && !ready.length) return <p className="meta">Nothing is scheduled. <button className="link in" onClick={() => go(only ? `topics/${only.id}` : 'studio')}>Choose topics and days</button>.</p>;
  return <><div className="rows">
    {ready.map(a => <div className="up" key={a.id}><span>{title(a.date, a.magazine)}<b>{a.title}</b><small>Written. Arrives at {new Date(a.arrives).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: lib.timezone })}</small></span></div>)}
    {slots.slice(0, more).map((s, i) => { const { names, about } = line(s), off = s.status === 'skipped', day = longDay(s.date); return <div className={`up ${off ? 'off' : ''}`} key={s.id ?? `${s.magazine}${s.date}${i}`}>
      <button disabled={off} aria-label={`Edit ${day}, ${names}`} onClick={() => go(s.id ? `plan/${s.id}` : `plan/new/${s.magazine}/${s.date}`)}>{title(s.date, s.magazine)}<b>{names}</b><small>{about}</small></button>
      <button className="mini" aria-label={`${off ? 'Bring back' : 'Skip'} ${day}`} onClick={() => skip(s, !off)}>{off ? 'Bring back' : 'Skip'}</button></div>; })}</div>
    {slots.length > more && <button className="link" onClick={() => setMore(more + 10)}>Show {Math.min(10, slots.length - more)} more</button>}</>;
}

/** Everything that gets written next, across all magazines. */
export const Plan = () => <><div className="view titled"><h1>All upcoming issues</h1><p className="meta">What your AI writes next. Tap a day to change it.</p>
  <Upcoming first={8} /><Btn two className="wide" onClick={() => go('new')}>+ Plan an issue</Btn></div><Fab at="l" label="Back to Studio" onClick={() => go('studio')}>←</Fab></>;

/** One-time requests, and the goal everything is written towards. */
export function Ask() {
  const { lib, act } = useLib(), [ask, setAsk] = useState(''), field = useRef<HTMLInputElement>(null), box = useRef<HTMLDialogElement>(null);
  const g = lib.goal, day = g ? Math.max(1, Math.round((Date.parse(lib.today) - Date.parse(g.start)) / 86_400_000) + 1) : 0;
  const save = (goal: Lib['goal']) => act('PUT', '/profile', { timezone: lib.timezone, goal });
  const submitGoal = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    if (await save({ title: String(f.get('title')), days: Number(f.get('days')), start: g?.start ?? lib.today, paused: g?.paused ?? false })) box.current?.close();
  };
  return <><div className="view titled"><h1>Ask your AI</h1><p className="meta">For one lesson or one change. It answers on its next run.</p>
    <form onSubmit={async e => { e.preventDefault(); if (ask.trim() && await act('POST', '/requests', { text: ask })) setAsk(''); }}><label className="sr" htmlFor="ask">Your request</label>
      <div className="ask first"><input id="ask" ref={field} type="text" maxLength={500} placeholder="Ask for one lesson…" value={ask} onChange={e => setAsk(e.target.value)} /><button>Ask</button></div>
      <div className="eg">{['Explain JWT expiry', 'Swap tomorrow for history', 'Make lessons easier'].map(t => <button type="button" key={t} onClick={() => { setAsk(t); field.current?.focus(); }}>{t}</button>)}</div></form>
    {lib.requests.length > 0 && <div className="rows">{lib.requests.map(r => <div className="req" key={r.id}><span><b>{r.text}</b><small>{r.done ? r.reply : 'Asked once. Waiting for your AI’s next run'}</small>{!r.done && r.text.length <= 60 && <button className="link" onClick={() => go(`topic/${(lib.magazines.find(m => m.active) ?? lib.magazines[0]!).id}/new/${encodeURIComponent(r.text)}`)}>Make it a regular topic</button>}</span><button className="mini" aria-label={`Remove request: ${r.text}`} onClick={() => act('DELETE', `/requests/${r.id}`)}>✕</button></div>)}</div>}
    <div className="head"><h2>Goal</h2></div>
    {g ? <section className="goal"><div className="bar"><span><span className="eye">{g.paused ? 'Paused goal' : 'Active goal'}</span><h2>{g.title}</h2></span><button className="mini" onClick={() => save({ ...g, paused: !g.paused })}>{g.paused ? 'Resume' : 'Pause'}</button></div>
      <div className="bar low"><span className="eye dim">Day {Math.min(day, g.days)} of {g.days}</span><span className="eye dim">{Math.min(100, Math.round(day / g.days * 100))}%</span></div><progress max={g.days} value={Math.min(day, g.days)} aria-label="Goal progress" />
      {g.paused && <p className="meta">Your AI writes nothing while your goal is paused.</p>}<button className="link" onClick={() => box.current?.showModal()}>Edit goal</button></section>
      : <button className="line1" onClick={() => box.current?.showModal()}><span><b>Set a goal</b><small>Optional. Every issue works towards it</small></span><span aria-hidden="true">+</span></button>}
    <dialog ref={box}><form onSubmit={submitGoal}><h2>Your goal</h2><label className="lab">Goal<input type="text" name="title" required maxLength={80} defaultValue={g?.title} placeholder="AI Agents in 90 days" /></label>
      <label className="lab">Number of days<input type="number" name="days" required min={1} max={1000} defaultValue={g?.days ?? 90} /></label><Btn type="submit">Save goal</Btn>
      {g ? <Btn two onClick={async () => { if (await save(null)) box.current?.close(); }}>Remove goal</Btn> : <Btn two onClick={() => box.current?.close()}>Cancel</Btn>}</form></dialog></div><Fab at="l" label="Back to Studio" onClick={() => go('studio')}>←</Fab></>;
}

/** Edits a planned day, or plans a new issue. */
export function Editor({ row, magazine, date }: { row?: PlanRow; magazine?: string; date?: string }) {
  const { lib, mag, act } = useLib(), fresh = !row && !date;
  const [m, setM] = useState(row?.magazine ?? magazine ?? lib.magazines[0]!.id), [day, setDay] = useState(row?.date ?? date ?? lib.today), [tried, setTried] = useState(false);
  const start = row?.data.lessons ?? (date ? lessonsOf(mag(m), date) : []);
  const [lessons, setLessons] = useState<PlanLesson[]>(start.length ? start : [{ title: '', category: mag(m).settings.categories[0]?.name ?? '', notes: '' }]);
  const [length, setLength] = useState(row?.data.length ?? mag(m).settings.length), [template, setTemplate] = useState(row?.data.template ?? mag(m).settings.template);
  const edit = (i: number, x: Partial<PlanLesson>) => setLessons(lessons.map((l, j) => j === i ? { ...l, ...x } : l)), missing = lessons.some(l => !l.category.trim());
  const save = async () => {
    setTried(true);
    if (!missing && await act(row ? 'PUT' : 'POST', row ? `/plan/${row.id}` : '/plan', { magazine: m, date: day, lessons, length, template, skipped: false })) go(home.plan);
  };
  return <><div className="view editor titled"><h1>{fresh ? 'Plan an issue' : 'Edit planned issue'}</h1><p className="meta">{fresh ? 'Your AI writes it on its next run.' : `${longDay(day)}, ${mag(m).name}`}</p>
    {fresh && <Pick label="Magazine" value={m} options={lib.magazines.map(x => [x.id, x.name] as const)} onPick={v => { setM(v); setLength(mag(v).settings.length); setTemplate(mag(v).settings.template); }} />}
    <label className="lab">Date<input type="date" required min={lib.today} value={day} onChange={e => e.target.value && setDay(e.target.value)} /></label>
    <div className="lab">Lessons<span className="eye dim">{plural(new Set(lessons.map(l => l.category).filter(Boolean)).size, 'topic')}</span></div>
    <datalist id="cats">{[...new Set(lib.magazines.flatMap(x => x.settings.categories.map(c => c.name)))].map(c => <option key={c} value={c} />)}</datalist>
    {lessons.map((l, i) => <section className="les" key={i}><div className="bar low"><span className="eye">Lesson {String(i + 1).padStart(2, '0')}</span>{lessons.length > 1 && <button className="mini" aria-label={`Remove lesson ${i + 1}`} onClick={() => setLessons(lessons.filter((_, j) => j !== i))}>✕</button>}</div>
      <label className="lab">Topic<input type="text" list="cats" maxLength={60} aria-invalid={tried && !l.category.trim()} value={l.category} onChange={e => edit(i, { category: e.target.value })} /></label>
      <label className="lab">Lesson title<input type="text" maxLength={120} placeholder="Leave empty and your AI chooses" value={l.title} onChange={e => edit(i, { title: e.target.value })} /></label>
      <details open={!!l.notes}><summary>Add a note</summary><label className="lab">Notes for this lesson<textarea maxLength={1000} placeholder="Include an example in TypeScript…" value={l.notes} onChange={e => edit(i, { notes: e.target.value })} /></label></details></section>)}
    {lessons.length < 12 && <button className="add" onClick={() => setLessons([...lessons, { title: '', category: '', notes: '' }])}>+ Add a lesson</button>}
    <Pick label="Length" value={length} options={LENGTHS} onPick={setLength} />
    {tried && missing && <p role="alert" className="error">Give every lesson a topic.</p>}</div>
    <Fab at="l" label="Back" onClick={() => go(home.plan)}>←</Fab><div className="dock mid"><Btn onClick={save}>{fresh ? 'Add to plan' : 'Save'}</Btn></div></>;
}
