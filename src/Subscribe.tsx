import { useState, type FormEvent } from 'react';
import type { Group, Magazine, Settings, Usual } from './api.ts';
import { Art, Btn, Check, defaults, Fab, fontFor, go, home, LENGTHS, Pick, plural, sampleLook, TEMPLATES, TextSize, TURNS, useLib, VOICES } from './parts.tsx';
import { Pic } from './pics.tsx';
import { Glyph, type GlyphName } from './glyphs.tsx';
import { Reader, sampleIssue } from './Reader.tsx';
import { DayPick, daysText, TimePick } from './Setup.tsx';
import { Upcoming } from './Plan.tsx';
import { Style } from './Studio.tsx';
import { schedule } from './Topics.tsx';

/** Ready-made magazines. `must` is what makes the magazine what it is, so it stays even with the usual settings. */
type Ready = { id: string; name: string; line: string; pic: string; days: number[]; inks: number; topics: [string, string, number][]; must?: Partial<Usual>; own: Partial<Usual> };
export const READY: Ready[] = [
  { id: 'deep-end', name: 'Deep End', line: 'One computing idea, explained in depth', pic: 'read', days: [0], inks: 1, topics: [['Computer science', 'Take one idea and explain it fully, from the problem it solves to how it works', 1]], must: { length: 'long' }, own: { template: 'night', voice: 'mentor' } },
  { id: 'web-security-weekly', name: 'Web Security Weekly', line: 'Staying safe online, explained simply', pic: 'security', days: [1], inks: 0, topics: [['Web security', 'Practical ways to stay safe online and build safer websites', 3]], own: { template: 'manual', voice: 'mentor' } },
  { id: 'word-a-day', name: 'Word a Day', line: 'One word, one minute', pic: 'languages', days: [0, 1, 2, 3, 4, 5, 6], inks: 2, topics: [['Words', 'One useful or surprising word, what it means and where it came from', 1]], must: { length: 'bites' }, own: { template: 'cards', voice: 'tutor' } },
  { id: 'history-bites', name: 'History Bites', line: 'Short stories from the past', pic: 'history', days: [2, 5], inks: 5, topics: [['History', 'A true story about one person, place or event', 2]], own: { template: 'broadsheet', voice: 'storyteller' } },
  { id: 'science-shorts', name: 'Science Shorts', line: 'How things work, without the maths', pic: 'science', days: [3, 6], inks: 3, topics: [['Science', 'Explain something people see or use every day', 2]], own: { template: 'journal', voice: 'eli5' } },
  { id: 'agent-notes', name: 'Agent Notes', line: 'Building with AI agents, step by step', pic: 'agents', days: [1, 3, 5], inks: 4, topics: [['AI agents', 'Practical lessons for someone building agents', 2]], own: { template: 'poster', voice: 'tutor' } },
];
const styled = (t: string) => ({ template: t, font: fontFor(t), cover: sampleLook(t).cover });

export const GROUPS = [['style', 'Style'], ['turn', 'Page turn'], ['length', 'Lesson length'], ['voice', 'Voice'], ['textSize', 'Text size'], ['level', 'Level'], ['language', 'Language']] as const satisfies readonly (readonly [Group, string])[];
const KEYS: Record<Group, (keyof Usual)[]> = { style: ['template', 'font', 'cover'], turn: ['turn'], length: ['length'], voice: ['voice'], textSize: ['textSize'], level: ['level'], language: ['language'] };
const label = (list: readonly (readonly [string, string, ...unknown[]])[], v: string) => list.find(o => o[0] === v)?.[1] ?? v;
const LEVELS = [['beginner', 'Beginner'], ['intermediate', 'Intermediate'], ['advanced', 'Advanced']] as const;
const valueOf = (s: Usual, g: Group) => g === 'style' ? label(TEMPLATES, s.template) : g === 'turn' ? label(TURNS, s.turn) : g === 'length' ? label(LENGTHS, s.length) : g === 'voice' ? label(VOICES, s.voice) : g === 'textSize' ? `${s.textSize} px` : g === 'level' ? label(LEVELS, s.level) : s.language;
export const differs = (s: Usual, u: Usual, g: Group) => KEYS[g].some(k => s[k] !== u[k]);
const changesIn = (m: Magazine, u: Usual) => GROUPS.filter(([g]) => differs(m.settings, u, g)).length;
const pickOf = (s: Usual): Usual => Object.fromEntries(Object.values(KEYS).flat().map(k => [k, s[k]])) as Usual;
const inWords = (s: Usual) => `${label(TEMPLATES, s.template)} style, ${s.length === 'bites' ? 'bite-sized' : s.length} lessons, ${label(VOICES, s.voice)} voice`;

const build = (r: Ready, usual: Usual, first: Magazine, mine: boolean, days = r.days, time = first.settings.time): Settings => ({
  ...defaults, ...usual, ...(!mine && { ...r.own, ...styled(r.own.template!) }), ...r.must, inks: r.inks, days, time, recap: false,
  categories: r.topics.map(([name, goal, count]) => ({ name, goal, count })),
});

export function Add() {
  const { lib, act } = useLib(), [busy, setBusy] = useState(''), [naming, setNaming] = useState(false);
  const make = async (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); const name = String(new FormData(e.currentTarget).get('name')).trim(); if (name && await act('POST', '/magazines', { name, settings: { ...defaults, ...lib.usual } })) go('topic/newest/new'); else setNaming(false); };
  const quick = async (r: Ready) => { setBusy(r.id); await act('POST', '/magazines', { name: r.name, catalog: r.id, settings: build(r, lib.usual, lib.magazines[0]!, true) }); setBusy(''); };
  return <><div className="view editor titled"><h1>Add a magazine</h1><p className="meta">Your AI writes each one for you, on its own days.</p>
    <div className="shop">{READY.map(r => { const m = lib.magazines.find(x => x.catalog === r.id && x.active); return <section key={r.id}><button className="see" onClick={() => go(m ? `magazine/${m.id}` : `subscribe/${r.id}`)}><Pic name={r.pic} /><b>{r.name}</b><small>{r.line}</small></button>
      {m ? <button className="sub on" onClick={() => go(`magazine/${m.id}`)}>✓ Subscribed<span className="sr"> to {r.name}</span></button> : <button className="sub" disabled={!!busy} onClick={() => quick(r)}>{busy === r.id ? 'Adding' : 'Subscribe'}<span className="sr"> to {r.name}</span></button>}</section>; })}</div>
    <button className="line1" onClick={() => setNaming(true)}><span><b>Make your own</b><small>Pick any topics you like</small></span><span aria-hidden="true">+</span></button></div>
    <Fab at="l" label="Back to Studio" onClick={() => go('studio')}>←</Fab>
    {naming && <dialog ref={d => { if (d && !d.open) d.showModal(); }} onClose={() => setNaming(false)}><form onSubmit={make}><h2>Name your magazine</h2><p>Next, you add its first topic. It starts with your usual style.</p><label className="lab">Name<input type="text" name="name" required maxLength={40} autoComplete="off" placeholder="Kitchen Notes" /></label><Btn type="submit">Create</Btn><Btn two onClick={() => setNaming(false)}>Cancel</Btn></form></dialog>}</>;
}

export function Subscribe({ id }: { id: string }) {
  const r = READY.find(x => x.id === id), { lib, act } = useLib(), old = lib.magazines.find(m => m.catalog === id), first = lib.magazines[0]!;
  const [mine, setMine] = useState(true), [days, setDays] = useState(r?.days ?? []), [time, setTime] = useState(first.settings.time), [open, setOpen] = useState(false), [sample, setSample] = useState(false), [busy, setBusy] = useState(false);
  if (!r) return <div className="view"><h1>Not found</h1><Btn onClick={() => go('add')}>See all magazines</Btn></div>;
  const s = old ? old.settings : build(r, lib.usual, first, mine, days, time);
  const join = async () => { setBusy(true); const ok = await act('POST', '/magazines', { name: r.name, catalog: r.id, settings: s }); setBusy(false); if (ok) go('add'); };
  return <><div className="view flush"><Pic name={r.pic} className="tall" /><div className="pad"><h1>{r.name}</h1><p className="meta">{r.line}</p>
    {old ? <p className="note">{old.active ? 'You are subscribed.' : 'You had this before. Your settings and issues are still here.'}</p>
      : <><div className="rows"><Check label="Use my usual settings" note={inWords(s)} on={mine} set={setMine} />
        <button className="set" aria-expanded={open} onClick={() => setOpen(!open)}><b>Arrives</b><span>{daysText(days)}, {time}</span></button></div>
        {open && <><div className="lab">Days</div><DayPick days={days} set={setDays} /><TimePick time={time} set={setTime} zone={lib.timezone} /></>}</>}
    <button className="link mid" onClick={() => setSample(true)}>See a sample</button></div></div>
    <Fab at="l" label="Back" onClick={() => go('add')}>←</Fab>
    <div className="dock">{old?.active ? <Btn onClick={() => go(`magazine/${old.id}`)}>Open settings</Btn> : <Btn disabled={busy || (!old && (!days.length || !time))} onClick={join}>{old ? 'Subscribe again' : days.length ? 'Subscribe' : 'Choose a day'}</Btn>}</div>
    {sample && <Reader x={{ ...sampleIssue(s.length), inks: s.inks }} look={{ ...s, split: true }} name={r.name} onRead={() => {}} onClose={() => setSample(false)} sample={<Btn className="pill" onClick={() => setSample(false)}>Close the sample</Btn>} />}</>;
}

/** Settings shared by every magazine. */
export function UsualSettings() {
  const { lib } = useLib(), u = lib.usual, on = lib.magazines.filter(m => m.active);
  return <><div className="view editor titled"><h1>My usual settings</h1><p className="meta">Used by all your magazines.</p>
    <div className="rows">{GROUPS.map(([g, t]) => <button className="set pic1" key={g} onClick={() => go(`usual/${g}`)}><Glyph name={g} /><span><b>{t}</b><small>{valueOf(u, g)}</small></span><span aria-hidden="true">→</span></button>)}</div>
    <div className="head"><h2>Your magazines</h2></div><div className="minis">{on.map(m => { const n = changesIn(m, u); return <button key={m.id} onClick={() => go(`magazine/${m.id}`)}><Face m={m} /><b>{m.name}</b><small className={n ? 'own' : ''}>{n ? plural(n, 'change') : 'Usual'}</small></button>; })}</div></div>
    <Fab at="l" label="Back to Studio" onClick={() => go('studio')}>←</Fab></>;
}
/** A magazine's picture: printed artwork in its own colours. */
export const Face = ({ m }: { m: Magazine }) => <Art x={{ art: parseInt(m.id.slice(0, 4), 16) % 6 }} look={m.settings} />;

export function OneMagazine({ m }: { m: Magazine }) {
  const { lib, act } = useLib(), s = m.settings, u = lib.usual, n = changesIn(m, u), many = lib.magazines.length > 1, [ask, setAsk] = useState<'' | 'all' | 'stop'>(''), [busy, setBusy] = useState(false);
  const others = lib.magazines.filter(x => x !== m);
  const run = async (f: () => Promise<boolean>) => { setBusy(true); await f(); setBusy(false); setAsk(''); };
  const save = (x: object, active = m.active) => act('PUT', `/magazines/${m.id}`, { name: m.name, active, settings: { ...s, ...x } });
  const topics = s.categories.filter(c => c.count).map(c => c.name).join(', ');
  const tiles = [['topics', 'Topics', topics || 'Choose some', `topics/${m.id}`], ['style', 'Style', valueOf(s, 'style'), `magazine/${m.id}/style`, 'style'], ['schedule', 'Schedule', schedule(m), `magazine/${m.id}/schedule`], ['voice', 'Voice', valueOf(s, 'voice'), `magazine/${m.id}/voice`, 'voice']] as const;
  const mark = (g: Group) => many && differs(s, u, g);
  return <><div className="view editor titled studio"><div className="bar top"><h1>{m.name}</h1><span className="face"><Face m={m} /></span></div>
    {!m.active && <p className="note"><b>You unsubscribed</b> Your AI no longer writes this one. Your past issues are still in the Library.</p>}
    <div className="tiles gl">{tiles.map(([p, t, v, to, g]) => <button key={t} onClick={() => go(to)}><Glyph name={p} /><b>{t}<small>{v}{g && mark(g) ? ' · Changed' : ''}</small></b></button>)}</div>
    <Btn className="pill wide" onClick={() => go(`topic/${m.id}/new`)}>+ New topic</Btn>
    {m.active && <><div className="head"><h2>Coming next</h2><button className="mini" onClick={() => go(`new/${m.id}`)}>+ Plan an issue</button></div><Upcoming m={m} first={2} /></>}
    <div className="head"><h2>Reading</h2></div>
    <div className="rows">{GROUPS.filter(([g]) => g !== 'style' && g !== 'voice').map(([g, t]) => <button className="set" key={g} onClick={() => go(`magazine/${m.id}/${g}`)}><Glyph name={g} /><span><b>{t}</b><small>{valueOf(s, g)}</small></span>{mark(g) && <i className="own">Changed</i>}<span aria-hidden="true">→</span></button>)}
      <button className="set" onClick={() => go(`customise/${m.id}`)}><Glyph name="usual" /><span><b>More options</b><small>Name, cover and what lessons include</small></span><span aria-hidden="true">→</span></button></div>
    {many && n > 0 && <><div className="two2"><button disabled={busy} onClick={() => setAsk('all')}>Use for all magazines</button><button disabled={busy} onClick={() => run(() => save(u))}>Back to usual</button></div></>}
    {m.active ? <button className="link mid" onClick={() => setAsk('stop')}>Unsubscribe</button> : <Btn className="pill wide" disabled={busy} onClick={() => run(() => save({}, true))}>Subscribe again</Btn>}</div>
    <Fab at="l" label="Back" onClick={() => go(home.at)}>←</Fab>
    {ask && <dialog ref={d => { if (d && !d.open) d.showModal(); }} onClose={() => setAsk('')}>{ask === 'all' ? <><h2>Use these for all magazines?</h2><p>{plural(others.length, 'other magazine')} will change to {inWords(s)}, and to the same page turn, text size, level and language. Topics and days stay as they are.</p>
      <Btn disabled={busy} onClick={() => run(() => act('PUT', '/usual', { usual: pickOf(s), everywhere: GROUPS.map(([g]) => g) }))}>Use for all</Btn></>
      : <><h2>Unsubscribe from {m.name}?</h2><p>Your AI stops writing it. Your past issues and settings stay, and you can subscribe again at any time.</p><Btn disabled={busy} onClick={() => run(() => save({}, false))}>Unsubscribe</Btn></>}<Btn two onClick={() => setAsk('')}>Cancel</Btn></dialog>}</>;
}

/** One setting, either for every magazine or for just one. */
export function OneSetting({ g, m }: { g: Group; m?: Magazine }) {
  const { lib, act } = useLib(), start = m ? m.settings : { ...defaults, ...lib.usual }, [s, setS] = useState<Settings>(start), [all, setAll] = useState(false), [trying, setTrying] = useState(false), [busy, setBusy] = useState(false);
  const back = m ? `magazine/${m.id}` : 'usual', set = (x: Partial<Settings>) => setS({ ...s, ...x }), own = m ? [] : lib.magazines.filter(x => x.active && differs(x.settings, lib.usual, g));
  const save = async (next: Settings) => {
    setBusy(true);
    const ok = m ? await act('PUT', `/magazines/${m.id}`, { name: m.name, active: m.active, settings: next }) : await act('PUT', '/usual', { usual: pickOf(next), everywhere: all ? [g] : [] });
    setBusy(false); if (ok) go(back);
  };
  const others = own.length > 0 && <div className="rows"><Check label="Change every magazine" note={`${own.map(x => x.name).join(', ')} ${own.length === 1 ? 'has its' : 'have their'} own`} on={all} set={setAll} /></div>;
  if (g === 'style') return <Style s={start} back={back} onUse={x => save({ ...s, ...x })} extra={others} />;
  const title = GROUPS.find(([k]) => k === g)![1];
  return <><div className="view editor titled"><h1>{title}</h1><p className="meta">{m ? `Only for ${m.name}.` : 'For all your magazines.'}</p>
    {g === 'turn' && <Pick label="How pages move" cols={2} value={s.turn} options={TURNS} onPick={turn => set({ turn })} />}
    {g === 'length' && <Pick label="How much to read" hint="Issues you already have stay the same." cols={1} value={s.length} options={[['bites', <span className="opt"><b>Bites</b><small>All on one page</small></span>], ['short', <span className="opt"><b>Short</b><small>About 2 min each</small></span>], ['long', <span className="opt"><b>Long</b><small>A full read, several pages</small></span>]]} onPick={length => set({ length })} />}
    {g === 'voice' && <Pick label="How your AI explains things" cols={1} value={s.voice} options={VOICES.map(([v, t, eg]) => [v, <span className="opt who"><Glyph name={v as GlyphName} /><span><b>{t}</b><small>“{eg}”</small></span></span>] as const)} onPick={voice => set({ voice })} />}
    {g === 'textSize' && <><TextSize value={s.textSize} set={textSize => set({ textSize })} /><p className="trytext" style={{ fontSize: s.textSize }}>Treat context like a desk rather than an attic. Each new step starts with only the facts that still matter.</p></>}
    {g === 'level' && <Pick label="How much you already know" cols={1} value={s.level} options={LEVELS} onPick={level => set({ level })} />}
    {g === 'language' && <Pick label="Lessons are written in" cols={1} value={s.language} options={['English', 'Spanish', 'French', 'German'].map(l => [l, l] as const)} onPick={language => set({ language })} />}
    {others}</div><Fab at="l" label="Back" onClick={() => go(back)}>←</Fab>
    <div className="dock">{(g === 'turn' || g === 'textSize') && <Btn two onClick={() => setTrying(true)}>Try it</Btn>}<Btn disabled={busy || (!all && !differs(s, start, g))} onClick={() => save(s)}>Save</Btn></div>
    {trying && <Reader x={{ ...sampleIssue('short'), inks: s.inks }} look={{ ...s, split: true }} name="Sample" onRead={() => {}} onClose={() => setTrying(false)} sample={<Btn className="pill" onClick={() => setTrying(false)}>Back to settings</Btn>} />}</>;
}
