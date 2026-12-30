import { useRef, useState, type FormEvent } from 'react';
import type { Lib, Magazine, Plan as PlanRow, PlanLesson } from './api.ts';
import { addDays, Btn, Fab, go, home, LAYOUTS, LENGTHS, longDay, Pick, plural, TEMPLATES, useLib, VOICES } from './parts.tsx';
import { Pic } from './pics.tsx';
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

/** What gets written next: everything together, or one magazine opened from its settings. */
export function Plan({ m: only }: { m?: Magazine }) {
  const { lib, mag, act } = useLib(), [ask, setAsk] = useState(''), [more, setMore] = useState(6), [help, setHelp] = useState(() => { try { return !localStorage.getItem('plan-help'); } catch { return true; } }), field = useRef<HTMLInputElement>(null), box = useRef<HTMLDialogElement>(null);
  const g = lib.goal, day = g ? Math.max(1, Math.round((Date.parse(lib.today) - Date.parse(g.start)) / 86_400_000) + 1) : 0, slots = upcoming(lib).filter(s => !only || s.magazine === only.id), ready = lib.arriving.filter(a => !only || a.magazine === only.id);
  const save = (goal: Lib['goal']) => act('PUT', '/profile', { timezone: lib.timezone, goal });
  const submitGoal = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    if (await save({ title: String(f.get('title')), days: Number(f.get('days')), start: g?.start ?? lib.today, paused: g?.paused ?? false })) box.current?.close();
  };
  const at = (s: Slot, name: string) => { const m = mag(s.magazine); return timeOf(m, m.settings.categories.find(c => c.name.toLowerCase() === name.toLowerCase())); };
  const skip = (s: Slot, skipped: boolean) => act(s.id ? 'PUT' : 'POST', s.id ? `/plan/${s.id}` : '/plan', { magazine: s.magazine, date: s.date, ...s.data, skipped });
  const list = <>
    {ready.map(a => <section className="slot" key={a.id}><div className="bar low"><span className="eye">{longDay(a.date)}</span><span className="tag">Ready, arrives {new Date(a.arrives).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: lib.timezone })}</span></div><b>{a.title}</b>{!only && <p className="meta">{mag(a.magazine).name}</p>}</section>)}
    {!slots.length && <p className="meta">Nothing is scheduled. <button className="link in" onClick={() => go(only ? `topics/${only.id}` : 'studio')}>Choose topics and days</button>.</p>}
    {slots.slice(0, more).map((s, i) => <section className={`slot ${s.status}`} key={s.id ?? `${s.magazine}${s.date}${i}`}><div className="bar low"><span className="eye">{longDay(s.date)}</span><span className={`tag ${s.byOwner ? 'you' : ''}`}>{s.status === 'open' ? 'Your AI will choose' : s.byOwner ? 'You planned this' : 'Your AI suggested this'}</span></div>{!only && lib.magazines.length > 1 && <p className="meta">{mag(s.magazine).name}</p>}
      {s.status === 'open' ? [...new Set(s.data.lessons.map(l => l.category))].map(c => <p className="when" key={c}><span>{at(s, c)}</span><b>{c}</b><small>{plural(s.data.lessons.filter(l => l.category === c).length, 'lesson')}</small></p>)
        : <ol>{s.data.lessons.map((l, j) => <li key={j}><small>{at(s, l.category)} </small>{l.title || `${l.category}, your AI chooses`}</li>)}</ol>}
      {s.status === 'skipped' ? <div className="two2"><span className="meta">Skipped</span><button onClick={() => skip(s, false)}>Bring back</button></div>
        : <div className="two2"><button onClick={() => go(s.id ? `plan/${s.id}` : `plan/new/${s.magazine}/${s.date}`)}>Edit</button><button onClick={() => skip(s, true)}>Skip</button></div>}</section>)}
    {slots.length > more && <button className="link" onClick={() => setMore(more + 10)}>Show more</button>}</>;
  if (only) return <><div className="view editor titled"><h1>Coming next</h1><p className="meta">{only.name}. What your AI will write for this magazine.</p>
    <Btn two className="pill wide" onClick={() => go(`new/${only.id}`)}>+ Plan an issue</Btn>{list}</div><Fab at="l" label="Back to magazine settings" onClick={() => go(`magazine/${only.id}`)}>←</Fab></>;
  return <div className="view"><button className="link" onClick={() => go('studio')}>← Studio</button><div className="bar"><h1>All upcoming issues</h1><button className="mini red" onClick={() => go('new')}>+ New issue</button></div>
    {help && <div className="help"><Pic name="plan" /><p>This is what your AI will write next. Edit a day, skip it, or ask for something new.</p><button aria-label="Close this tip" onClick={() => { setHelp(false); try { localStorage.setItem('plan-help', '1'); } catch { /* private mode */ } }}>✕</button></div>}
    {g ? <section className="goal"><div className="bar"><span><span className="eye">{g.paused ? 'Paused goal' : 'Active goal'}</span><h2>{g.title}</h2></span><button className="mini" onClick={() => save({ ...g, paused: !g.paused })}>{g.paused ? 'Resume' : 'Pause'}</button></div>
      <div className="bar low"><span className="eye dim">Day {Math.min(day, g.days)} of {g.days}</span><span className="eye dim">{Math.min(100, Math.round(day / g.days * 100))}%</span></div><progress max={g.days} value={Math.min(day, g.days)} aria-label="Goal progress" />
      {g.paused && <p className="meta">Your AI writes nothing while your goal is paused.</p>}<button className="link" onClick={() => box.current?.showModal()}>Edit goal</button></section>
      : <button className="note" onClick={() => box.current?.showModal()}><b>Set a goal</b><span>Your AI writes towards it →</span></button>}
    <form onSubmit={async e => { e.preventDefault(); if (ask.trim() && await act('POST', '/requests', { text: ask })) setAsk(''); }}><label className="lab" htmlFor="ask">Ask your AI once<small>For a subject that keeps coming back, add a topic in Studio.</small></label>
      <div className="ask"><input id="ask" ref={field} type="text" maxLength={500} placeholder="Swap tomorrow, or ask for one lesson…" value={ask} onChange={e => setAsk(e.target.value)} /><button>Ask</button></div>
      <div className="eg">{['Explain JWT expiry', 'Swap tomorrow for history', 'Make lessons easier'].map(t => <button type="button" key={t} onClick={() => { setAsk(t); field.current?.focus(); }}>{t}</button>)}</div><p className="meta">Your AI answers on its next run.</p></form>
    {lib.requests.map(r => <div className="req" key={r.id}><span><b>{r.text}</b><small>{r.done ? r.reply : 'Asked once. Waiting for your AI’s next run'}</small>{!r.done && r.text.length <= 60 && <button className="link" onClick={() => go(`topic/${(lib.magazines.find(m => m.active) ?? lib.magazines[0]!).id}/new/${encodeURIComponent(r.text)}`)}>Make it a regular topic</button>}</span><button className="mini" aria-label={`Remove request: ${r.text}`} onClick={() => act('DELETE', `/requests/${r.id}`)}>✕</button></div>)}
    <div className="head"><h2>Upcoming</h2></div>
    {list}
    <dialog ref={box}><form onSubmit={submitGoal}><h2>Your goal</h2><label className="lab">Goal<input type="text" name="title" required maxLength={80} defaultValue={g?.title} placeholder="AI Agents in 90 days" /></label>
      <label className="lab">Number of days<input type="number" name="days" required min={1} max={1000} defaultValue={g?.days ?? 90} /></label><Btn type="submit">Save goal</Btn>
      {g ? <Btn two onClick={async () => { if (await save(null)) box.current?.close(); }}>Remove goal</Btn> : <Btn two onClick={() => box.current?.close()}>Cancel</Btn>}</form></dialog></div>;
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
  return <><div className="view editor"><p className="eye">{fresh ? 'Your AI writes it on its next run' : `${longDay(day)} · ${mag(m).name}`}</p><h1>{fresh ? 'New issue' : 'Edit planned issue'}</h1>
    {fresh && <Pick label="Magazine" value={m} options={lib.magazines.map(x => [x.id, x.name] as const)} onPick={v => { setM(v); setLength(mag(v).settings.length); setTemplate(mag(v).settings.template); }} />}
    <label className="lab">Date<input type="date" required min={lib.today} value={day} onChange={e => e.target.value && setDay(e.target.value)} /></label>
    <div className="lab">Lessons<span className="eye dim">{plural(new Set(lessons.map(l => l.category).filter(Boolean)).size, 'topic')}</span></div>
    <datalist id="cats">{[...new Set(lib.magazines.flatMap(x => x.settings.categories.map(c => c.name)))].map(c => <option key={c} value={c} />)}</datalist>
    {lessons.map((l, i) => <section className="les" key={i}><div className="bar low"><span className="eye">Lesson {String(i + 1).padStart(2, '0')}</span>{lessons.length > 1 && <button className="mini" aria-label={`Remove lesson ${i + 1}`} onClick={() => setLessons(lessons.filter((_, j) => j !== i))}>✕</button>}</div>
      <label className="lab">Topic<input type="text" list="cats" maxLength={60} aria-invalid={tried && !l.category.trim()} value={l.category} onChange={e => edit(i, { category: e.target.value })} /></label>
      <label className="lab">Lesson title<input type="text" maxLength={120} placeholder="Leave empty and your AI chooses" value={l.title} onChange={e => edit(i, { title: e.target.value })} /></label>
      <details><summary>Voice, layout and notes</summary><Pick label="Voice" value={l.voice ?? mag(m).settings.voice} options={VOICES} onPick={voice => edit(i, { voice })} />
        <Pick label="Lesson layout" value={l.layout ?? mag(m).settings.layout} options={LAYOUTS} onPick={layout => edit(i, { layout })} />
        <label className="lab">Notes for this lesson<textarea maxLength={1000} placeholder="Include an example in TypeScript…" value={l.notes} onChange={e => edit(i, { notes: e.target.value })} /></label></details></section>)}
    {lessons.length < 12 && <button className="add" onClick={() => setLessons([...lessons, { title: '', category: '', notes: '' }])}>+ Add a lesson</button>}
    <Pick label="Length" value={length} options={LENGTHS} onPick={setLength} /><Pick label="Template" value={template} options={TEMPLATES} onPick={setTemplate} />
    {tried && missing && <p role="alert" className="error">Give every lesson a topic.</p>}</div>
    <Fab at="l" label="Back" onClick={() => go(home.plan)}>{fresh ? '✕' : '←'}</Fab><div className="dock mid"><Btn onClick={save}>{fresh ? 'Add to plan' : 'Save'}</Btn></div></>;
}
