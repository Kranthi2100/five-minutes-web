import { useState } from 'react';
import type { Lib, Magazine, Topic } from './api.ts';
import { Btn, Fab, go, Pick, plural, useLib, weekday } from './parts.tsx';
import { ownWriting, TopicWriting } from './Choices.tsx';
import { DayPick, daysText, Info, TimePick } from './Setup.tsx';

export const daysOf = (m: Magazine, c: Topic) => c.days ?? m.settings.days;
export const timeOf = (m: Magazine, c?: Topic) => c?.time ?? m.settings.time;
/** Topics due on a date, grouped by the time they arrive. */
export const topicsOn = (m: Magazine, date: string) => m.settings.categories.filter(c => c.count && daysOf(m, c).includes(weekday(date))).sort((a, b) => timeOf(m, a).localeCompare(timeOf(m, b)));
/** The earliest time anything arrives, which is when your AI has to be done. */
export const firstTime = (list: Magazine[]) => list.filter(m => m.active).flatMap(m => m.settings.categories.filter(c => c.count && daysOf(m, c).length).map(c => timeOf(m, c))).sort()[0];
export const schedule = (m: Magazine) => {
  const all = [...new Set(m.settings.categories.filter(c => c.count).map(c => `${daysText(daysOf(m, c))}, ${timeOf(m, c)}`))];
  return all.length > 1 ? 'Each topic has its own time' : all[0] ?? `${daysText(m.settings.days)}, ${m.settings.time}`;
};
/** Topics an issue of today already covers, whether it is out or still waiting for its time. */
export const covered = (lib: Lib, m: Magazine) => new Set([...lib.issues.filter(i => i.magazine === m.id && i.date === lib.today).flatMap(i => [...i.covers, ...i.lessons.map(l => l.topic.toLowerCase())]), ...lib.arriving.filter(i => i.magazine === m.id && i.date === lib.today).flatMap(i => i.covers)]);

export function Topics({ m }: { m: Magazine }) {
  const { lib } = useLib(), app = lib.ai.on && lib.ai.writer === 'app', list = m.settings.categories, first = firstTime(lib.magazines), done = covered(lib, m), now = topicsOn(m, lib.today).filter(c => !done.has(c.name.toLowerCase()));
  return <><div className="view editor titled"><h1>Topics</h1><p className="meta">{m.name}. Each topic can have its own days, time, voice and level.</p>
    <div className="rows">{list.map((c, i) => <button className="set" key={c.name} onClick={() => go(`topic/${m.id}/${i}`)}><span><b>{c.name}</b><small>{!c.count ? 'Paused' : `${daysText(daysOf(m, c))}${daysOf(m, c).length ? `, ${timeOf(m, c)}` : ''} · ${plural(c.count, 'lesson')}`}</small></span>{Object.keys(ownWriting(c, m.settings)).length > 0 && <i className="own">Changed</i>}<span aria-hidden="true">→</span></button>)}</div>
    {!list.length && <p>Add your first topic, so your AI knows what to write about.</p>}
    {list.length < 12 && <Btn className="pill wide" onClick={() => go(`topic/${m.id}/new`)}>+ New topic</Btn>}
    {now.length > 0 && m.active && <Info>{now.map(c => c.name).join(', ')} {now.length === 1 ? 'is' : 'are'} due today. {app ? <>Open Today and your AI writes {now.length === 1 ? 'it' : 'them'}.</> : <>Your AI writes {now.length === 1 ? 'it' : 'them'} on its next run. To get {now.length === 1 ? 'it' : 'them'} sooner, ask your AI to run now.</>}</Info>}
    {first && !app && <p className="meta">Your AI can write the whole day in one run before {first}. Each issue then appears at its own time.</p>}</div>
    <Fab at="l" label="Back" onClick={() => go(`magazine/${m.id}`)}>←</Fab></>;
}

/** The days and time of a whole magazine. */
export function Schedule({ m }: { m: Magazine }) {
  const { lib, act } = useLib(), s = m.settings, [days, setDays] = useState(s.days), [time, setTime] = useState(s.time), [busy, setBusy] = useState(false), own = s.categories.filter(c => c.count && (c.days || c.time)), back = `magazine/${m.id}`;
  const save = async () => { setBusy(true); const ok = await act('PUT', `/magazines/${m.id}`, { name: m.name, active: m.active, settings: { ...s, days, time } }); setBusy(false); if (ok) go(back); };
  return <><div className="view editor titled"><h1>Schedule</h1><p className="meta">When {m.name} arrives.</p>
    <div className="lab">Days</div><DayPick days={days} set={setDays} /><TimePick time={time} set={setTime} zone={lib.timezone} />
    {own.length > 0 && <><div className="head"><h2>Topics with their own time</h2></div><div className="rows">{own.map(c => <button className="set" key={c.name} onClick={() => go(`topic/${m.id}/${s.categories.indexOf(c)}`)}><span><b>{c.name}</b><small>{daysText(daysOf(m, c))}, {timeOf(m, c)}</small></span><span aria-hidden="true">→</span></button>)}</div></>}
    <Info>{lib.ai.on && lib.ai.writer === 'app' ? 'The day’s issues are written when you open the app that day. Each one then appears at its time.' : 'Your AI writes only when it runs. Set it to run every day, before your earliest time.'}</Info></div>
    <Fab at="l" label="Back" onClick={() => go(back)}>←</Fab><div className="dock"><Btn disabled={busy || !days.length || !time || (days.join() === s.days.join() && time === s.time)} onClick={save}>{days.length ? 'Save' : 'Choose a day'}</Btn></div></>;
}

export function TopicEdit({ m: start, at, name: given = '' }: { m: Magazine; at: number; name?: string }) {
  const { lib, act } = useLib(), old = start.settings.categories[at], [id, setId] = useState(start.id), m = lib.magazines.find(x => x.id === id) ?? start;
  const [name, setName] = useState(old?.name ?? given), [goal, setGoal] = useState(old?.goal ?? ''), [days, setDays] = useState(old ? daysOf(start, old) : start.settings.days.length ? start.settings.days : [0, 1, 2, 3, 4, 5, 6]), [time, setTime] = useState(timeOf(start, old)), [count, setCount] = useState(old?.count || 1), [busy, setBusy] = useState(false), [ask, setAsk] = useState(false);
  const [own, setOwn] = useState(() => ownWriting(old, start.settings)), [same, setSame] = useState(!Object.keys(own).length);
  const list = m.settings.categories, clean = name.trim(), twin = list.find((c, i) => i !== at && c.name.toLowerCase() === clean.toLowerCase()), on = lib.magazines.filter(x => x.active);
  const put = async (categories: Topic[]) => {
    setBusy(true);
    const ok = await act('PUT', `/magazines/${m.id}`, { name: m.name, active: m.active, settings: { ...m.settings, categories } });
    setBusy(false); return ok;
  };
  const save = async (n = count) => {
    // What equals the magazine's own is not stored, so it keeps following the magazine.
    const c: Topic = { name: clean, goal: goal.trim(), count: n, ...(days.join() !== m.settings.days.join() && { days }), ...(time !== m.settings.time && { time }), ...(!same && ownWriting(own, m.settings)) };
    if (!await put(old ? list.map((x, i) => i === at ? c : x) : [...list, c])) return;
    for (const r of lib.requests) if (!r.done && r.text.trim().toLowerCase() === clean.toLowerCase()) await act('DELETE', `/requests/${r.id}`);
    go(`topics/${m.id}`);
  };
  return <><div className="view editor titled"><h1>{old ? 'Edit topic' : 'New topic'}</h1>
    <label className="lab">Topic<input type="text" maxLength={60} autoFocus={!old && !given} placeholder="Web security, cooking, SQL…" value={name} onChange={e => setName(e.target.value)} /></label>
    {twin && <p className="error" role="alert">{m.name} already has {twin.name}.</p>}
    {!old && on.length > 1 && <Pick label="Magazine" cols={2} value={id} options={on.map(x => [x.id, x.name] as const)} onPick={setId} />}
    <div className="lab">Days</div><DayPick days={days} set={setDays} />
    <TimePick time={time} set={setTime} zone={lib.timezone} />
    <div className="step"><div><b>Lessons each time</b><span><button aria-label="Fewer lessons" disabled={count < 2} onClick={() => setCount(count - 1)}>−</button><output>{count}</output><button aria-label="More lessons" disabled={count > 5} onClick={() => setCount(count + 1)}>+</button></span></div></div>
    <label className="lab">What do you want to get out of it?<textarea maxLength={300} placeholder="Optional. Keep my small website safe." value={goal} onChange={e => setGoal(e.target.value)} /></label>
    <TopicWriting s={m.settings} name={m.name} own={own} set={setOwn} on={same} turn={setSame} />
    {old && <div className="two2"><button disabled={busy} onClick={() => save(old.count ? 0 : count)}>{old.count ? 'Pause topic' : 'Start again'}</button><button disabled={busy} onClick={() => setAsk(true)}>Remove</button></div>}</div>
    <Fab at="l" label="Back" onClick={() => go(`topics/${start.id}`)}>←</Fab>
    <div className="dock"><Btn disabled={busy || !clean || !!twin || !days.length || !time} onClick={() => save()}>{!clean ? 'Name your topic' : !days.length ? 'Choose a day' : old ? 'Save' : 'Add topic'}</Btn></div>
    {ask && <dialog ref={d => { if (d && !d.open) d.showModal(); }} onClose={() => setAsk(false)}><h2>Remove {old!.name}?</h2><p>Your AI stops writing about it. Issues you already have stay.</p><Btn disabled={busy} onClick={async () => { if (await put(list.filter((_, i) => i !== at))) go(`topics/${m.id}`); }}>Remove</Btn><Btn two onClick={() => setAsk(false)}>Cancel</Btn></dialog>}</>;
}
