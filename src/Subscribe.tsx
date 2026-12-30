import { useState, type FormEvent } from 'react';
import type { Group, Lib, Magazine, Settings, Usual } from './api.ts';
import { Art, Btn, Check, Cover, defaults, Fab, fontFor, go, home, LENGTHS, LEVELS, plural, sampleLook, TEMPLATES, TextSize, TURNS, useLib, VOICES } from './parts.tsx';
import { How, KINDS, Ladder, nameOf, Options, type Kind } from './Choices.tsx';
import { Pic } from './pics.tsx';
import { Glyph } from './glyphs.tsx';
import { Reader, sampleIssue } from './Reader.tsx';
import { DayPick, daysText, Info, TimePick } from './Setup.tsx';
import { NextUp, Upcoming } from './Plan.tsx';
import { FourQuestions } from './Magazines.tsx';
import { taste, TurnDemo } from './samples.tsx';
import { useTokens } from './Writer.tsx';
import { Style } from './Studio.tsx';
import { schedule } from './Topics.tsx';

/** Ready-made magazines. `must` is what makes the magazine what it is, so it stays even with the usual settings. */
type Ready = { id: string; name: string; line: string; pic: string; days: number[]; inks: number; topics: [string, string, number][]; must?: Partial<Usual>; own: Partial<Usual>; starter?: boolean };
export const READY: Ready[] = [
  // The starter kit. Each one is set up differently on purpose, to show what can be changed.
  { id: 'science-shorts', name: 'Science Shorts', line: 'How everyday things work', pic: 'science', days: [1, 3, 5], inks: 3, topics: [['Science', 'Explain something people see or use every day', 2]], own: { template: 'journal', voice: 'eli5', turn: 'curl' }, starter: true },
  { id: 'history-bites', name: 'History Bites', line: 'True stories from the past', pic: 'history', days: [2, 6], inks: 5, topics: [['History', 'A true story about one person, place or event', 1]], own: { template: 'broadsheet', voice: 'storyteller', turn: 'hinge' }, starter: true },
  { id: 'good-habits', name: 'Good Habits', line: 'Tiny ideas for focus, money and rest', pic: 'street', days: [0, 1, 2, 3, 4, 5, 6], inks: 1, topics: [['Habits', 'One small, practical habit for daily life', 1], ['Focus', 'One simple way to concentrate better', 1], ['Money', 'One plain idea about everyday money', 1]], must: { length: 'bites' }, own: { template: 'cards', voice: 'mentor', turn: 'flipboard' }, starter: true },
  { id: 'deep-end', name: 'Deep End', line: 'One computing idea, explained in depth', pic: 'read', days: [0], inks: 1, topics: [['Computer science', 'Take one idea and explain it fully, from the problem it solves to how it works', 1]], must: { length: 'long' }, own: { template: 'night', voice: 'mentor' } },
  { id: 'web-security-weekly', name: 'Web Security Weekly', line: 'Staying safe online, explained simply', pic: 'security', days: [1], inks: 0, topics: [['Web security', 'Practical ways to stay safe online and build safer websites', 3]], own: { template: 'manual', voice: 'mentor' } },
  { id: 'word-a-day', name: 'Word a Day', line: 'One word, one minute', pic: 'languages', days: [0, 1, 2, 3, 4, 5, 6], inks: 2, topics: [['Words', 'One useful or surprising word, what it means and where it came from', 1]], must: { length: 'bites' }, own: { template: 'cards', voice: 'tutor' } },
  { id: 'agent-notes', name: 'Agent Notes', line: 'Building with AI agents, step by step', pic: 'agents', days: [1, 3, 5], inks: 4, topics: [['AI agents', 'Practical lessons for someone building agents', 2]], own: { template: 'poster', voice: 'tutor' } },
];
const styled = (t: string) => ({ template: t, font: fontFor(t), cover: sampleLook(t).cover });

export const GROUPS = [['style', 'Style'], ['turn', 'Page turn'], ['length', 'Lesson length'], ['voice', 'Voice'], ['textSize', 'Text size'], ['level', 'Level'], ['language', 'Language']] as const satisfies readonly (readonly [Group, string])[];
const KEYS: Record<Group, (keyof Usual)[]> = { style: ['template', 'font', 'cover'], turn: ['turn'], length: ['length'], voice: ['voice'], textSize: ['textSize'], level: ['level'], language: ['language'] };
const label = (list: readonly (readonly [string, string, ...unknown[]])[], v: string) => list.find(o => o[0] === v)?.[1] ?? v;
const valueOf = (s: Usual, g: Group) => g === 'style' ? label(TEMPLATES, s.template) : g === 'turn' ? label(TURNS, s.turn) : g === 'length' ? label(LENGTHS, s.length) : g === 'voice' ? label(VOICES, s.voice) : g === 'textSize' ? `${s.textSize} px` : g === 'level' ? label(LEVELS, s.level) : s.language;
export const differs = (s: Usual, u: Usual, g: Group) => KEYS[g].some(k => s[k] !== u[k]);
/** What Default means for a magazine: the usual settings, or the app's own when there is only one magazine. */
export const baseOf = (lib: Lib): Usual => lib.magazines.length > 1 ? { ...defaults, ...lib.usual } : defaults;
const changesIn = (m: Magazine, u: Usual) => GROUPS.filter(([g]) => differs(m.settings, u, g)).length;
const pickOf = (s: Usual): Usual => Object.fromEntries(Object.values(KEYS).flat().map(k => [k, s[k]])) as Usual;
const inWords = (s: Usual) => `${label(TEMPLATES, s.template)} style, ${s.length === 'bites' ? 'bite-sized' : s.length} lessons, “${label(VOICES, s.voice)}” voice`;

const build = (r: Ready, usual: Usual, first: Magazine, mine: boolean, days = r.days, time = first.settings.time): Settings => ({
  ...defaults, ...usual, ...(!mine && { ...r.own, ...styled(r.own.template!) }), ...r.must, inks: r.inks, days, time, recap: false,
  categories: r.topics.map(([name, goal, count]) => ({ name, goal, count })),
});

export function Add() {
  const { lib, act } = useLib(), [busy, setBusy] = useState(''), [naming, setNaming] = useState(false);
  const make = async (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); const name = String(new FormData(e.currentTarget).get('name')).trim(); if (name && await act('POST', '/magazines', { name, settings: { ...defaults, ...lib.usual } })) go('topic/newest/new'); else setNaming(false); };
  const quick = async (r: Ready) => { setBusy(r.id); await act('POST', '/magazines', { name: r.name, catalog: r.id, settings: build(r, lib.usual, lib.magazines[0]!, true) }); setBusy(''); };
  return <><div className="view editor titled"><h1>Add a magazine</h1><p className="meta">Your AI writes each one for you, on its own days.</p>
    {READY.some(r => r.starter && !lib.magazines.some(m => m.catalog === r.id)) && <StarterCard />}
    <div className="shop">{READY.map(r => { const m = lib.magazines.find(x => x.catalog === r.id && x.active); return <section key={r.id}><button className="see" onClick={() => go(m ? `magazine/${m.id}` : `subscribe/${r.id}`)}><Pic name={r.pic} /><b>{r.name}</b><small>{r.line}</small></button>
      {m ? <button className="sub on" onClick={() => go(`magazine/${m.id}`)}>✓ Subscribed<span className="sr"> to {r.name}</span></button> : <button className="sub" disabled={!!busy} onClick={() => quick(r)}>{busy === r.id ? 'Adding' : 'Subscribe'}<span className="sr"> to {r.name}</span></button>}</section>; })}</div>
    <button className="line1" onClick={() => setNaming(true)}><span><b>Make your own</b><small>Pick any topics you like</small></span><span aria-hidden="true">+</span></button></div>
    <Fab at="l" label="Back to Studio" onClick={() => go('studio')}>←</Fab>
    {naming && <dialog ref={d => { if (d && !d.open) d.showModal(); }} onClose={() => setNaming(false)}><form onSubmit={make}><h2>Name your magazine</h2><p>Next, you add its first topic. It starts with your usual style.</p><label className="lab">Name<input type="text" name="name" required maxLength={40} autoComplete="off" placeholder="Kitchen Notes" /></label><Btn type="submit">Create</Btn><Btn two onClick={() => setNaming(false)}>Cancel</Btn></form></dialog>}</>;
}

/** The way in for someone who does not know what to choose yet. */
export const StarterCard = () => <button className="starter" onClick={() => go('starter')}><span className="fan" aria-hidden="true">{READY.filter(r => r.starter).map(r => <Art key={r.id} x={{ art: r.inks }} look={{ inks: r.inks, artStyle: 'risograph' }} />)}</span><span><b>Try the starter kit</b><small>3 ready magazines on science, history and good habits</small></span><span aria-hidden="true">→</span></button>;
const lookFor = (r: Ready): Settings => ({ ...defaults, ...r.own, ...styled(r.own.template!), ...r.must, inks: r.inks });
const StarterCover = ({ r }: { r: Ready }) => { const look = lookFor(r); return <Cover x={{ ...taste(r.id, look.length), number: 1, inks: r.inks, art: r.inks }} m={{ name: r.name, settings: look }} look={look} />; };

export function Starter() {
  const { lib, act } = useLib(), { seen } = useTokens(), kit = READY.filter(r => r.starter), has = (r: Ready) => lib.magazines.some(m => m.catalog === r.id && m.active);
  const [on, setOn] = useState(kit.filter(r => !has(r)).map(r => r.id)), [busy, setBusy] = useState(false), [sample, setSample] = useState<Ready>();
  const add = async () => {
    setBusy(true);
    let ok = true;
    for (const r of kit) if (ok && on.includes(r.id) && !has(r)) ok = await act('POST', '/magazines', { name: r.name, catalog: r.id, settings: build(r, lib.usual, lib.magazines[0]!, false) });
    // The empty magazine every library starts with has done its job once there are real ones.
    const empty = lib.magazines.find(m => m.active && !m.catalog && !m.settings.categories.length && !lib.issues.some(i => i.magazine === m.id));
    if (ok && on.length && empty) await act('PUT', `/magazines/${empty.id}`, { name: empty.name, active: false, settings: empty.settings });
    setBusy(false); if (ok) go(seen ? 'studio' : 'setup/5');
  };
  const n = on.filter(id => !has(kit.find(r => r.id === id)!)).length, left = kit.some(r => !has(r));
  return <><div className="view editor titled"><h1>Starter kit</h1><p className="meta">Three ready magazines. Each is set up differently, so you can see what you can change. Keep the ones you like.</p>
    <div className="kit">{kit.map(r => { const look = lookFor(r), mine = has(r); return <section key={r.id}><button className="kcov" aria-label={`Read a sample of ${r.name}`} onClick={() => setSample(r)}><StarterCover r={r} /></button><div><h2>{r.name}</h2><p>{r.line}</p>
      <ul>{([['schedule', daysText(r.days)], ['voice', nameOf('voice', look.voice)], ['style', `${nameOf('template', look.template)} style`], ['turn', `${nameOf('turn', look.turn)} page turn`]] as const).map(([g, t]) => <li key={g}><Glyph name={g} />{t}</li>)}</ul>
      <button className="link" onClick={() => setSample(r)}>Read a sample</button></div>{mine ? <p className="meta">✓ You have this one</p> : <Check label="Include this one" on={on.includes(r.id)} set={v => setOn(v ? [...on, r.id] : on.filter(x => x !== r.id))} />}</section>; })}</div>
    <Info>{n > 0 && `That is about ${kit.filter(r => on.includes(r.id) && !has(r)).reduce((t, r) => t + r.days.length * r.topics.reduce((k, x) => k + x[2], 0), 0)} short lessons a week for your AI to write. `}More magazines use more of your AI. You can stop any of them at any time.</Info></div>
    <Fab at="l" label="Back" onClick={() => history.back()}>←</Fab>
    <div className="dock mid">{left ? <Btn disabled={busy || !n} onClick={add}>{busy ? 'Adding' : n ? `Add ${plural(n, 'magazine')}` : 'Choose at least one'}</Btn> : <Btn onClick={() => go('studio')}>Open Studio</Btn>}</div>
    {sample && <Reader x={{ ...taste(sample.id, lookFor(sample).length), inks: sample.inks }} look={{ ...lookFor(sample), split: true }} name={sample.name} onRead={() => {}} onClose={() => setSample(undefined)} sample={<Btn className="pill" onClick={() => setSample(undefined)}>Close the sample</Btn>} />}</>;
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
    {sample && <Reader x={{ ...taste(r.id, s.length), inks: s.inks }} look={{ ...s, split: true }} name={r.name} onRead={() => {}} onClose={() => setSample(false)} sample={<Btn className="pill" onClick={() => setSample(false)}>Close the sample</Btn>} />}</>;
}

/** Settings shared by every magazine. */
export function UsualSettings() {
  const { lib } = useLib(), u = lib.usual, on = lib.magazines.filter(m => m.active);
  return <><div className="view editor titled"><h1>My usual settings</h1><p className="meta">Used by every magazine that follows them. Change one here and it changes there too.</p>
    <How title="How settings work"><Ladder /><p>Default is what the app starts with. A magazine marked “Own settings” does not follow these.</p></How>
    {([['How they are written', ['voice', 'length', 'level', 'language']], ['How they look', ['style', 'turn', 'textSize']]] as const).map(([head, list]) => <div key={head}><div className="head"><h2>{head}</h2></div><div className="rows">{GROUPS.filter(([g]) => (list as readonly Group[]).includes(g)).map(([g, t]) => <button className="set pic1" key={g} onClick={() => go(`usual/${g}`)}><Glyph name={g} /><span><b>{t}</b><small>{valueOf(u, g)}</small></span>{differs(u, defaults, g) ? <i className="own">Changed</i> : <i>Default</i>}<span aria-hidden="true">→</span></button>)}</div></div>)}
    <div className="head"><h2>Your magazines</h2></div><div className="minis">{on.map(m => { const n = changesIn(m, u); return <button key={m.id} onClick={() => go(`magazine/${m.id}`)}><Face m={m} /><b>{m.name}</b><small className={n || !m.settings.follow ? 'own' : ''}>{!m.settings.follow ? 'Own settings' : n ? plural(n, 'change') : 'Default'}</small></button>; })}</div></div>
    <Fab at="l" label="Back to Studio" onClick={() => go('studio')}>←</Fab></>;
}
/** A magazine's picture: printed artwork in its own colours. */
export const Face = ({ m }: { m: Magazine }) => <Art x={{ art: parseInt(m.id.slice(0, 4), 16) % 6 }} look={m.settings} />;

export function OneMagazine({ m }: { m: Magazine }) {
  const { lib, act } = useLib(), s = m.settings, u = baseOf(lib), n = changesIn(m, u), many = lib.magazines.length > 1, [ask, setAsk] = useState<'' | 'all' | 'stop'>(''), [busy, setBusy] = useState(false);
  const others = lib.magazines.filter(x => x !== m);
  const run = async (f: () => Promise<boolean>) => { setBusy(true); await f(); setBusy(false); setAsk(''); };
  const save = (x: object, active = m.active) => act('PUT', `/magazines/${m.id}`, { name: m.name, active, settings: { ...s, ...x } });
  const topics = s.categories.filter(c => c.count).map(c => c.name).join(', '), { list, seen } = useTokens();
  return <><div className="view editor titled studio"><div className="bar top"><h1>{m.name}</h1><span className="face"><Face m={m} /></span></div>
    {!m.active && <p className="note"><b>You unsubscribed</b> Your AI no longer writes this one. Your past issues are still in the Library.</p>}
    {m.active && <NextUp m={m} />}
    {m.active && !(lib.ai.on && lib.ai.writer === 'app') && list && !seen && <button className="note" onClick={() => go('writer')}><b>Connect your AI first. Nothing is written until you do.</b><span aria-hidden="true">→</span></button>}
    <div className="head"><h2>Make it yours</h2></div><p className="meta">Everything already works. Change only what you want to.</p>
    <FourQuestions m={m} topics={topics} when={schedule(m)} />
    {m.active && <><Upcoming m={m} first={3} /><button className="add" onClick={() => go(`new/${m.id}`)}>+ Add an extra issue</button></>}
    {many && <div className="head"><h2>All your magazines</h2></div>}
    {many && <div className="rows"><Check label="Follow my usual settings" note={!s.follow ? 'Off. This magazine keeps its own settings, whatever you change for the others.' : n ? `${plural(n, 'setting')} changed here ${n === 1 ? 'stays as it is' : 'stay as they are'}. The rest follow.` : 'When you change your usual settings, this magazine changes too.'} on={s.follow} set={follow => { save({ follow }); }} /></div>}
    <How title="How settings work"><Ladder /><p>Style, page turn and text size change at once, for issues you already have too. Length, voice, level and language count from the next issue.</p>{many && <button className="link" onClick={() => go('usual')}>Open my usual settings</button>}</How>
    {n > 0 && <div className="two2">{many && <button disabled={busy} onClick={() => setAsk('all')}>Use for all magazines</button>}<button disabled={busy} onClick={() => run(() => save(pickOf(u)))}>Back to default</button></div>}
    {m.active ? <button className="link mid" onClick={() => setAsk('stop')}>Unsubscribe</button> : <Btn className="pill wide" disabled={busy} onClick={() => run(() => save({}, true))}>Subscribe again</Btn>}</div>
    <Fab at="l" label="Back" onClick={() => go(home.at)}>←</Fab>
    {ask && <dialog ref={d => { if (d && !d.open) d.showModal(); }} onClose={() => setAsk('')}>{ask === 'all' ? <><h2>Use these for all magazines?</h2><p>{plural(others.length, 'other magazine')} will change to {inWords(s)}, and to the same page turn, text size, level and language. Topics and days stay as they are.</p>
      <Btn disabled={busy} onClick={() => run(() => act('PUT', '/usual', { usual: pickOf(s), everywhere: GROUPS.map(([g]) => g) }))}>Use for all</Btn></>
      : <><h2>Unsubscribe from {m.name}?</h2><p>Your AI stops writing it. Your past issues and settings stay, and you can subscribe again at any time.</p><Btn disabled={busy} onClick={() => run(() => save({}, false))}>Unsubscribe</Btn></>}<Btn two onClick={() => setAsk('')}>Cancel</Btn></dialog>}</>;
}

/** One setting, either for every magazine or for just one. The chosen option opens to show what you get. */
export function OneSetting({ g, m }: { g: Group | 'layout'; m?: Magazine }) {
  const { lib, act } = useLib(), start = m ? m.settings : { ...defaults, ...lib.usual }, [s, setS] = useState<Settings>(start), [all, setAll] = useState(false), [trying, setTrying] = useState(false), [busy, setBusy] = useState(false);
  const now = g === 'style' || g === 'turn' || g === 'textSize', back = m ? `magazine/${m.id}/${now ? 'look' : 'writing'}` : 'usual', set = (x: Partial<Settings>) => setS({ ...s, ...x }), shared = g === 'layout' ? undefined : g;
  const own = m || !shared ? [] : lib.magazines.filter(x => x.active && (!x.settings.follow || differs(x.settings, lib.usual, shared)));
  const base: Settings = { ...defaults, ...(m && baseOf(lib)) }, topics = m && (g === 'voice' || g === 'level' || g === 'language' || g === 'layout') ? m.settings.categories.filter(c => c[g] !== undefined && c[g] !== m.settings[g]).map(c => c.name) : [];
  const about = `${m ? `Only for ${m.name}. ` : 'For every magazine that follows your usual settings. '}${now ? 'It changes at once, for issues you already have too.' : 'It counts from the next issue.'}`;
  const save = async (next: Settings) => {
    setBusy(true);
    const ok = m ? await act('PUT', `/magazines/${m.id}`, { name: m.name, active: m.active, settings: next }) : await act('PUT', '/usual', { usual: pickOf(next), everywhere: all && shared ? [shared] : [] });
    setBusy(false); if (ok) go(back);
  };
  const others = own.length > 0 && <div className="rows"><Check label="Change every magazine" note={`${own.map(x => x.name).join(', ')} ${own.length === 1 ? 'has its' : 'have their'} own`} on={all} set={setAll} /></div>;
  if (g === 'style') return <Style s={start} base={base} about={about} back={back} onUse={x => save({ ...s, ...x })} extra={others} />;
  const kind: Kind | undefined = g === 'textSize' ? undefined : g, same = g === 'textSize' ? s.textSize === start.textSize : s[g] === start[g];
  return <><div className="view editor titled"><h1>{kind ? KINDS[kind].title : 'Text size'}</h1><p className="meta">{about}</p>
    {topics.length > 0 && <p className="meta">{topics.join(', ')} {topics.length === 1 ? 'has its' : 'have their'} own, so {topics.length === 1 ? 'it does' : 'they do'} not change.</p>}
    {kind ? <><div className="lab">{KINDS[kind].ask}<small>{kind === 'turn' ? 'Tap one, then Try it with your own thumb.' : 'Tap one to see an example.'}</small></div>{kind === 'turn' ? <div className="turns" role="radiogroup" aria-label={KINDS.turn.ask}>{TURNS.map(([v, t, how]) => <button key={v} role="radio" aria-checked={v === s.turn} aria-label={`${t}. ${how}`} onClick={() => set({ turn: v })}><TurnDemo kind={v} inks={s.inks} /><b>{t}</b>{v === base.turn && <em className="def">Default</em>}</button>)}</div>
      : <Options kind={kind} value={s[kind]} base={base[kind]} s={s} onPick={v => set({ [kind]: v })} />}</>
      : <><TextSize value={s.textSize} set={textSize => set({ textSize })} />{s.textSize === base.textSize ? <p className="about">This is the default size.</p> : <button className="link" onClick={() => set({ textSize: base.textSize })}>Back to default, {base.textSize} px</button>}<p className="trytext" style={{ fontSize: s.textSize }}>Yeast eats the sugar in flour and gives off gas. The dough traps it in tiny pockets, and the bread rises.</p></>}
    {others}</div><Fab at="l" label="Back" onClick={() => go(back)}>←</Fab>
    <div className="dock">{now && <Btn two onClick={() => setTrying(true)}>Try it</Btn>}<Btn disabled={busy || (!all && same)} onClick={() => save(s)}>{!all && same ? 'In use' : 'Use this'}</Btn></div>
    {trying && <Reader x={{ ...sampleIssue('short'), inks: s.inks }} look={{ ...s, split: true }} name="Sample" onRead={() => {}} onClose={() => setTrying(false)} sample={<Btn className="pill" onClick={() => setTrying(false)}>Back to settings</Btn>} />}</>;
}
