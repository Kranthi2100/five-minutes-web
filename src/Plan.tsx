import { useRef, useState, type FormEvent } from 'react';
import type { Lib, Magazine, Plan as PlanRow, PlanLesson } from './api.ts';
import { addDays, Btn, Fab, go, home, longDay, Pick, plural, useLib } from './parts.tsx';
import { Choose } from './Choices.tsx';
import { Glyph } from './glyphs.tsx';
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

const dayName = (lib: Lib, date: string) => date === lib.today ? 'Today' : date === addDays(lib.today, 1) ? 'Tomorrow' : longDay(date);
const timesOf = (m: Magazine, s: Slot) => [...new Set(s.data.lessons.map(l => timeOf(m, m.settings.categories.find(c => c.name.toLowerCase() === l.category.toLowerCase()))))].sort().join(' and ');
/** A day nobody has touched: it only repeats its topics, so it can go back to following them. */
const plain = (d: PlanRow['data']) => !d.length && !d.template && d.lessons.every(l => !l.title && !l.notes && !l.voice && !l.layout);
const useSkip = () => { const { act } = useLib(); return {
  skip: (s: Slot) => act(s.id ? 'PUT' : 'POST', s.id ? `/plan/${s.id}` : '/plan', { magazine: s.magazine, date: s.date, ...s.data, skipped: true }),
  bringBack: (s: Slot) => plain(s.data) ? act('DELETE', `/plan/${s.id}`) : act('PUT', `/plan/${s.id}`, { magazine: s.magazine, date: s.date, ...s.data, skipped: false }),
}; };
const openDay = (s: Slot) => go(s.id ? `plan/${s.id}` : `plan/new/${s.magazine}/${s.date}`);

/** The very next issue of a magazine: when it comes, what is in it, whether it is written, and what you can do about it. */
export function NextUp({ m }: { m: Magazine }) {
  const { lib } = useLib(), { skip } = useSkip(), [busy, setBusy] = useState(false);
  const ready = lib.arriving.filter(a => a.magazine === m.id).sort((a, b) => a.arrives.localeCompare(b.arrives))[0], s = upcoming(lib).find(x => x.magazine === m.id && x.status !== 'skipped');
  if (ready) return <section className="nextup"><span className="eye">Next issue</span><h2>{dayName(lib, ready.date)} at {new Date(ready.arrives).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: lib.timezone })}</h2><ul><li><Glyph name="issue" /><span><b>{ready.title}</b><small>Already written. It opens at that time.</small></span></li></ul></section>;
  if (!s) return <section className="nextup"><span className="eye">Next issue</span><h2>Nothing is scheduled</h2><p className="meta">Add a topic and choose its days. Your AI does the rest.</p><Btn className="pill wide" onClick={() => go(`topic/${m.id}/new`)}>+ Add a topic</Btn></section>;
  const named = s.data.lessons.filter(l => l.title), open = Map.groupBy(s.data.lessons.filter(l => !l.title), l => l.category);
  return <section className="nextup"><span className="eye">Next issue</span><h2>{dayName(lib, s.date)} at {timesOf(m, s)}</h2>
    <ul>{named.map((l, i) => <li key={i}><Glyph name="lesson" /><span><b>{l.title}</b><small>{l.category}{s.byOwner ? '' : '. Suggested by your AI'}</small></span></li>)}
      {[...open].map(([c, l]) => <li key={c}><Glyph name="topics" /><span><b>{plural(l.length, 'lesson')} on {c}</b><small>Your AI picks {l.length === 1 ? 'the subject' : 'the subjects'}</small></span></li>)}</ul>
    <p className="meta">Not written yet. You can still change it.</p>
    <div className="two2"><button className="red" onClick={() => openDay(s)}>{open.size ? 'Choose subjects' : 'Change it'}</button><button disabled={busy} onClick={async () => { setBusy(true); await skip(s); setBusy(false); }}>Skip this one</button></div></section>;
}

/** The days after that. Every row opens its day. A skipped day says so, and can come back. */
export function Upcoming({ m: only, first }: { m?: Magazine; first: number }) {
  const { lib, mag } = useLib(), { bringBack } = useSkip(), [more, setMore] = useState(first);
  const slots = upcoming(lib).filter(s => !only || s.magazine === only.id), ready = lib.arriving.filter(a => !only || a.magazine === only.id);
  // The magazine's page already shows the next issue in full above this list.
  const top = only ? ready.length ? undefined : slots.find(s => s.status !== 'skipped') : undefined, rest = slots.filter(s => s !== top), written = only ? ready.slice(1) : ready;
  if (!rest.length && !written.length) return only ? null : <p className="meta">Nothing is scheduled. <button className="link in" onClick={() => go('studio')}>Choose a magazine</button> and add a topic.</p>;
  const where = (id: string) => !only && lib.magazines.length > 1 ? ` · ${mag(id).name}` : '';
  return <>{only && <div className="head"><h2>After that</h2></div>}<div className="rows days1">
    {written.map(a => <div className="set" key={a.id}><span><b>{dayName(lib, a.date)}{where(a.magazine)}</b><small>{a.title}</small></span><i>Written</i></div>)}
    {rest.slice(0, more).map((s, i) => { const key = s.id ?? `${s.magazine}${s.date}${i}`, day = dayName(lib, s.date), names = [...new Set(s.data.lessons.map(l => l.title || l.category))].join(', ');
      return s.status === 'skipped' ? <div className="set off" key={key}><span><b>{day}{where(s.magazine)}</b><small>Skipped. Nothing arrives this day</small></span><button className="mini" aria-label={`Bring back ${day}`} onClick={() => bringBack(s)}>Bring back</button></div>
        : <button className="set" key={key} onClick={() => openDay(s)}><span><b>{day}{where(s.magazine)}</b><small>{names} · {plural(s.data.lessons.length, 'lesson')}</small></span>{s.status === 'planned' && <i>{s.byOwner ? 'Your plan' : 'Suggested'}</i>}<span aria-hidden="true">→</span></button>; })}</div>
    {rest.length > more && <button className="link" onClick={() => setMore(more + 10)}>Show {Math.min(10, rest.length - more)} more days</button>}</>;
}

/** Everything that gets written next, across all magazines. */
export const Plan = () => <><div className="view titled"><h1>All upcoming issues</h1><p className="meta">None of these are written yet, unless it says so. Tap a day to choose its lessons or skip it.</p>
  <Upcoming first={8} /><Btn two className="wide" onClick={() => go('new')}>+ Add an extra issue</Btn></div><Fab at="l" label="Back to Studio" onClick={() => go('studio')}>←</Fab></>;

/** What everything is written towards. */
export function Goal() {
  const { lib, act } = useLib(), box = useRef<HTMLDialogElement>(null);
  const g = lib.goal, day = g ? Math.max(1, Math.round((Date.parse(lib.today) - Date.parse(g.start)) / 86_400_000) + 1) : 0;
  const save = (goal: Lib['goal']) => act('PUT', '/profile', { timezone: lib.timezone, goal });
  const submitGoal = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    if (await save({ title: String(f.get('title')), days: Number(f.get('days')), start: g?.start ?? lib.today, paused: g?.paused ?? false })) box.current?.close();
  };
  return <>{g ? <section className="goal"><div className="bar"><span><span className="eye">{g.paused ? 'Paused goal' : 'Active goal'}</span><h2>{g.title}</h2></span><button className="mini" onClick={() => save({ ...g, paused: !g.paused })}>{g.paused ? 'Resume' : 'Pause'}</button></div>
      <div className="bar low"><span className="eye dim">Day {Math.min(day, g.days)} of {g.days}</span><span className="eye dim">{Math.min(100, Math.round(day / g.days * 100))}%</span></div><progress max={g.days} value={Math.min(day, g.days)} aria-label="Goal progress" />
      {g.paused && <p className="meta">Your AI writes nothing while your goal is paused.</p>}<button className="link" onClick={() => box.current?.showModal()}>Edit goal</button></section>
      : <button className="line1" onClick={() => box.current?.showModal()}><span><b>Set a goal</b><small>Optional. Every issue works towards it</small></span><span aria-hidden="true">+</span></button>}
    <dialog ref={box}><form onSubmit={submitGoal}><h2>Your goal</h2><label className="lab">Goal<input type="text" name="title" required maxLength={80} defaultValue={g?.title} placeholder="AI Agents in 90 days" /></label>
      <label className="lab">Number of days<input type="number" name="days" required min={1} max={1000} defaultValue={g?.days ?? 90} /></label><Btn type="submit">Save goal</Btn>
      {g ? <Btn two onClick={async () => { if (await save(null)) box.current?.close(); }}>Remove goal</Btn> : <Btn two onClick={() => box.current?.close()}>Cancel</Btn>}</form></dialog></>;
}

/** One-time requests to your own AI. The app's own AI has a chat instead. */
export function Ask() {
  const { lib, act } = useLib(), [ask, setAsk] = useState(''), field = useRef<HTMLInputElement>(null);
  return <><div className="view titled"><h1>Ask your AI</h1><p className="meta">For one lesson or one change. It answers on its next run.</p>
    <form onSubmit={async e => { e.preventDefault(); if (ask.trim() && await act('POST', '/requests', { text: ask })) setAsk(''); }}><label className="sr" htmlFor="ask">Your request</label>
      <div className="ask first"><input id="ask" ref={field} type="text" maxLength={500} placeholder="Ask for one lesson…" value={ask} onChange={e => setAsk(e.target.value)} /><button>Ask</button></div>
      <div className="eg">{['Explain JWT expiry', 'Swap tomorrow for history', 'Make lessons easier'].map(t => <button type="button" key={t} onClick={() => { setAsk(t); field.current?.focus(); }}>{t}</button>)}</div></form>
    {lib.requests.length > 0 && <div className="rows">{lib.requests.map(r => <div className="req" key={r.id}><span><b>{r.text}</b><small>{r.done ? r.reply : 'Asked once. Waiting for your own AI'}</small>{!r.done && r.text.length <= 60 && <button className="link" onClick={() => go(`topic/${(lib.magazines.find(m => m.active) ?? lib.magazines[0]!).id}/new/${encodeURIComponent(r.text)}`)}>Make it a regular topic</button>}</span><button className="mini" aria-label={`Remove request: ${r.text}`} onClick={() => act('DELETE', `/requests/${r.id}`)}>✕</button></div>)}</div>}
    <div className="head"><h2>Goal</h2></div>
    <Goal /></div><Fab at="l" label="Back to Studio" onClick={() => go('studio')}>←</Fab></>;
}

/** Edits one coming day, or adds an extra issue. */
export function Editor({ row, magazine, date }: { row?: PlanRow; magazine?: string; date?: string }) {
  const { lib, mag, act } = useLib(), { skip } = useSkip(), fresh = !row && !date;
  const [m, setM] = useState(row?.magazine ?? magazine ?? lib.magazines.find(x => x.active)?.id ?? lib.magazines[0]!.id), [day, setDay] = useState(row?.date ?? date ?? lib.today), [tried, setTried] = useState(false), [busy, setBusy] = useState(false);
  const s = mag(m).settings, topics = s.categories.map(c => c.name), start = row?.data.lessons ?? (date ? lessonsOf(mag(m), date) : []);
  const [lessons, setLessons] = useState<PlanLesson[]>(start.length ? start : [{ title: '', category: topics[0] ?? '', notes: '' }]);
  const [length, setLength] = useState(row?.data.length), [template, setTemplate] = useState(row?.data.template);
  /** What a lesson does unless it is changed here: its topic's way, or else its magazine's. */
  const usual = (name: string) => { const c = s.categories.find(x => x.name.toLowerCase() === name.trim().toLowerCase()); return { voice: c?.voice ?? s.voice, layout: c?.layout ?? s.layout }; };
  const edit = (i: number, x: Partial<PlanLesson>) => setLessons(lessons.map((l, j) => j === i ? { ...l, ...x } : l)), missing = lessons.some(l => !l.category.trim());
  const run = async (f: () => Promise<boolean>) => { setBusy(true); const ok = await f(); setBusy(false); if (ok) go(home.plan); };
  const save = () => {
    setTried(true);
    if (missing) return;
    // Only what differs is kept, so everything else still follows later changes.
    const own = lessons.map(({ voice, layout, ...l }) => { const u = usual(l.category); return { ...l, ...(voice && voice !== u.voice && { voice }), ...(layout && layout !== u.layout && { layout }) }; });
    run(() => act(row ? 'PUT' : 'POST', row ? `/plan/${row.id}` : '/plan', { magazine: m, date: day, lessons: own, ...(length && length !== s.length && { length }), ...(template && template !== s.template && { template }), skipped: false }));
  };
  const slot: Slot = { id: row?.id ?? null, magazine: m, date: row?.date ?? date ?? day, status: 'planned', data: row?.data ?? { lessons: start } };
  return <><div className="view editor titled"><h1>{fresh ? 'Add an extra issue' : dayName(lib, slot.date)}</h1><p className="meta">{fresh ? 'On top of your normal days.' : `${mag(m).name}.`} Your AI writes it when its day comes. Until then you can change everything here.</p>
    {fresh && lib.magazines.length > 1 && <Pick label="Magazine" cols={2} value={m} options={lib.magazines.filter(x => x.active).map(x => [x.id, x.name] as const)} onPick={v => { setM(v); setLength(undefined); setTemplate(undefined); setLessons([{ title: '', category: mag(v).settings.categories[0]?.name ?? '', notes: '' }]); }} />}
    <div className="head"><h2>{plural(lessons.length, 'lesson')}</h2></div>
    {lessons.map((l, i) => { const known = topics.some(t => t === l.category); return <section className="les" key={i}><div className="bar low"><span className="eye">Lesson {i + 1}</span>{lessons.length > 1 && <button className="mini" aria-label={`Remove lesson ${i + 1}`} onClick={() => setLessons(lessons.filter((_, j) => j !== i))}>✕</button>}</div>
      <label className="lab">What should it teach?<small>Leave it empty and your AI picks something new.</small><input type="text" maxLength={120} placeholder="Your AI chooses" value={l.title} onChange={e => edit(i, { title: e.target.value })} /></label>
      <div className="lab">Topic</div>{topics.length > 0 && <div className="chips round">{topics.map(t => <button type="button" key={t} aria-pressed={t === l.category} onClick={() => edit(i, { category: t })}>{t}</button>)}<button type="button" aria-pressed={!known} onClick={() => { if (known) edit(i, { category: '' }); }}>Another</button></div>}
      {!known && <input type="text" aria-label="Topic" maxLength={60} placeholder="Any topic, just for this lesson" aria-invalid={tried && !l.category.trim()} value={l.category} onChange={e => edit(i, { category: e.target.value })} />}
      <details open={!!(l.notes || l.voice || l.layout)}><summary>More for this lesson</summary><div className="rows">{(['voice', 'layout'] as const).map(k => <Choose key={k} kind={k} value={l[k]} base={usual(l.category)[k]} s={s} from="its topic" onPick={v => edit(i, { [k]: v })} />)}</div><label className="lab">Note for your AI<textarea maxLength={1000} placeholder="Include an example from football…" value={l.notes} onChange={e => edit(i, { notes: e.target.value })} /></label></details></section>; })}
    {lessons.length < 12 && <button className="add" onClick={() => setLessons([...lessons, { title: '', category: topics[0] ?? '', notes: '' }])}>+ Add a lesson</button>}
    {tried && missing && <p role="alert" className="error">Give every lesson a topic.</p>}
    <div className="head"><h2>Only for this issue</h2></div><div className="rows"><Choose kind="length" value={length} base={s.length} s={s} from="your magazine" onPick={setLength} /><Choose kind="template" value={template} base={s.template} s={s} from="your magazine" onPick={setTemplate} /></div>
    <label className="lab">Date<input type="date" required min={lib.today} value={day} onChange={e => e.target.value && setDay(e.target.value)} /></label>
    {!fresh && <><div className="two2"><button disabled={busy} onClick={() => run(() => skip(slot))}>Skip this day</button>{row && <button disabled={busy} onClick={() => run(() => act('DELETE', `/plan/${row.id}`))}>Let my AI decide</button>}</div><p className="meta">Skipping means nothing arrives that day. You can bring it back.</p></>}</div>
    <Fab at="l" label="Back" onClick={() => go(home.plan)}>←</Fab><div className="dock mid"><Btn disabled={busy} onClick={save}>{fresh ? 'Add this issue' : 'Save'}</Btn></div></>;
}
