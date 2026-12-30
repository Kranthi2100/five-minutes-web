import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import type { Magazine, Settings } from './api.ts';
import { ChooseWriter, Connect } from './Writer.tsx';
import { Btn, Cover, Fab, fontFor, go, inks, Pick, plural, sampleLook, TEMPLATES, useLib } from './parts.tsx';
import { KINDS, Options } from './Choices.tsx';
import { StarterCard } from './Subscribe.tsx';
import { Glyph } from './glyphs.tsx';
import { Pic } from './pics.tsx';
import { sampleIssue } from './Reader.tsx';

export const DAYS = [[1, 'Mon'], [2, 'Tue'], [3, 'Wed'], [4, 'Thu'], [5, 'Fri'], [6, 'Sat'], [0, 'Sun']] as const;
export const daysText = (d: number[]) => d.length === 7 ? 'Every day' : d.length === 0 ? 'No days' : d.join() === '1,2,3,4,5' ? 'Mon to Fri' : d.join() === '0,6' ? 'Weekends' : DAYS.filter(([n]) => d.includes(n)).map(([, t]) => t).join(', ');
export const TimePick = ({ time, set, zone }: { time: string; set: (t: string) => void; zone: string }) => <label className="lab">Time<small>Any time you like. {zone.replaceAll('_', ' ')}</small><input type="time" required value={time} onChange={e => set(e.target.value)} /></label>;
export const DayPick = ({ days, set }: { days: number[]; set: (d: number[]) => void }) => <div className="days">{DAYS.map(([n, t]) => <button type="button" key={n} aria-pressed={days.includes(n)} onClick={() => set(days.includes(n) ? days.filter(d => d !== n) : [...days, n].sort())}>{t}</button>)}</div>;
export const Info = ({ children }: { children: ReactNode }) => <p className="info"><span aria-hidden="true">i</span><span>{children}</span></p>;

/** The three-step loop, shown before an account exists. */
export const HowItWorks = ({ onBack, onNext, next }: { onBack: () => void; onNext: () => void; next: string }) => <><div className="view editor titled"><h1>How it works</h1>
  <ol className="loop">{([['choose', 'You choose', 'Pick topics, a look and publishing days.'], ['write', 'Your AI writes', 'Your AI reads your choices and sends a new issue.'], ['read', 'You read', 'Say what was too easy or too hard. The next issue uses it.']] as const).map(([p, t, about], i) => <li key={p}><Pic name={p} /><div><h2>{i + 1} {t}</h2><p>{about}</p></div></li>)}</ol>
  <p className="again"><span aria-hidden="true">↻</span> Then it starts again with your next issue.</p></div>
  <Fab at="l" label="Back" onClick={onBack}>←</Fab><div className="dock mid"><Btn onClick={onNext}>{next}</Btn></div></>;

const TOPICS = [['AI Agents', 'writer'], ['Web Security', 'security'], ['Science', 'science'], ['History', 'history'], ['Languages', 'language']] as const;
const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/** Shares the lessons out between topics as evenly as possible. */
export const shareOut = (total: number, names: number) => Array.from({ length: names }, (_, i) => Math.floor(total / names) + (i < total % names ? 1 : 0));

function Topics({ s, save, busy }: { s: Settings; save: (x: Partial<Settings>) => void; busy: boolean }) {
  const on = s.categories.filter(c => c.count), [picked, setPicked] = useState(on.map(c => c.name)), [own, setOwn] = useState<string[]>(s.categories.map(c => c.name).filter(n => !TOPICS.some(([t]) => same(t, n))));
  const [want, setWant] = useState(on.reduce((n, c) => n + c.count, 0) || 3), [adding, setAdding] = useState(false), [touched, setTouched] = useState(false);
  const most = Math.min(12, Math.max(1, picked.length) * 6), total = Math.min(most, Math.max(want, picked.length)), full = picked.length > 11;
  const has = (n: string) => picked.some(p => same(p, n));
  const flip = (n: string) => { if (!has(n) && full) return; setPicked(has(n) ? picked.filter(p => !same(p, n)) : [...picked, n]); setTouched(true); };
  const add = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault(); const f = e.currentTarget, n = String(new FormData(f).get('topic')).trim();
    if (!n) return;
    const known = [...TOPICS.map(([t]) => t as string), ...own].find(t => same(t, n)) ?? n;
    if (known === n && !own.includes(n) && !TOPICS.some(([t]) => t === n)) setOwn([...own, n]);
    if (!has(known)) flip(known);
    setAdding(false);
  };
  const next = () => {
    if (!touched) return save({});
    const counts = shareOut(total, picked.length), old = (n: string) => s.categories.find(c => same(c.name, n));
    save({ categories: [...picked.map((name, i) => ({ goal: '', ...old(name), name, count: counts[i]! })), ...s.categories.filter(c => !c.count && !has(c.name))].slice(0, 12) });
  };
  return <><h1>What do you want to learn?</h1><p>Each topic becomes a section of your magazine.</p>
    <div className="tiles gl">{TOPICS.map(([t, p]) => <button key={t} aria-pressed={has(t)} onClick={() => flip(t)}><Glyph name={p} /><b>{t}</b></button>)}
      {own.map(t => <button key={t} aria-pressed={has(t)} onClick={() => flip(t)}><Glyph name="lesson" /><b>{t}</b></button>)}
      {!adding && !full && <button className="own" onClick={() => setAdding(true)}><span aria-hidden="true">+</span><b>Your own</b></button>}</div>
    {adding && <form onSubmit={add}><label className="lab" htmlFor="own">Your topic</label><div className="ask"><input id="own" name="topic" type="text" maxLength={60} autoFocus placeholder="Cooking, SQL, architecture…" /><button>Add</button></div></form>}
    <div className="step"><div><b>Lessons in each issue</b><span><button aria-label="Fewer lessons" disabled={total <= Math.max(1, picked.length)} onClick={() => { setWant(total - 1); setTouched(true); }}>−</button><output>{total}</output><button aria-label="More lessons" disabled={total >= most} onClick={() => { setWant(total + 1); setTouched(true); }}>+</button></span></div>
      <p className="meta">{s.length === 'short' ? `About 2 minutes each, so ${total * 2} minutes to read.` : `${plural(total, 'lesson')}, shared between your topics.`}</p></div>
    <div className="dock mid"><Btn disabled={!picked.length || busy} onClick={next}>{picked.length ? 'Next' : 'Choose a topic'}</Btn></div></>;
}

function LookStep({ s, m, save, busy }: { s: Settings; m: Magazine; save: (x: Partial<Settings>) => void; busy: boolean }) {
  const start = Math.max(0, TEMPLATES.findIndex(([t]) => t === s.template)), [at, setAt] = useState(start), [ink, setInk] = useState(s.inks), rail = useRef<HTMLDivElement>(null);
  const names = s.categories.filter(c => c.count).map(c => c.name), blank = sampleIssue('short');
  useEffect(() => { const r = rail.current; if (r) r.scrollLeft = start * (r.firstElementChild as HTMLElement).offsetWidth; }, []);
  const [t, name, about] = TEMPLATES[at]!;
  return <><h1>Choose how it looks</h1><p className="meta">Swipe to see all {TEMPLATES.length}.</p>
    <div className="looks"><div className="rail" ref={rail} onScroll={e => { const r = e.currentTarget, w = (r.firstElementChild as HTMLElement).offsetWidth; setAt(Math.min(TEMPLATES.length - 1, Math.max(0, Math.round(r.scrollLeft / w)))); }}>
      {TEMPLATES.map(([v, n], i) => { const look = { ...sampleLook(v), inks: ink }, x = { ...blank, number: 1, inks: ink, title: names.slice(0, 2).join(' and '), lessons: names.map(topic => ({ ...blank.lessons[0]!, topic, title: topic })) }; return <button key={v} className={i === at ? 'on' : ''} aria-label={`Show ${n}`} aria-pressed={i === at} onClick={e => e.currentTarget.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' })}><Cover x={x} m={{ name: m.name, settings: look }} look={look} /></button>; })}</div></div>
    <div className="dots" aria-hidden="true">{TEMPLATES.map(([v], i) => <i key={v} className={i === at ? 'on' : ''} />)}</div>
    <div className="mid" aria-live="polite"><h2>{name}</h2><p className="meta">{about}</p></div>
    <Pick label="Colour pair" cols={6} value={ink} onPick={setInk} options={[0, 1, 2, 3, 4, 5].map(n => [n, <span className="swatch" key={n}><i style={{ background: inks(n)[0] }} /><i style={{ background: inks(n)[1] }} /><span className="sr">Pair {n + 1}</span></span>] as const)} />
    <p className="meta">You can change this later in Studio.</p>
    <div className="dock mid"><Btn disabled={busy} onClick={() => save({ inks: ink, ...(t !== s.template && { template: t, font: fontFor(t), cover: sampleLook(t).cover }) })}>Next</Btn></div></>;
}

function When({ s, save, busy, zone, app }: { app: boolean; s: Settings; save: (x: Partial<Settings>) => void; busy: boolean; zone: string }) {
  const [days, setDays] = useState(s.days), [time, setTime] = useState(s.time);
  return <><h1>When should it arrive?</h1><div className="lab">Days</div><DayPick days={days} set={setDays} />
    <TimePick time={time} set={setTime} zone={zone} /><p className="meta">Each topic can have its own days and time later, in Studio.</p>
    <Info>{app ? 'The day’s issues are written when you open the app that day. Each one then appears at its time.' : 'Your AI has to run before this time. The next step shows you how.'}</Info>
    <div className="dock mid"><Btn disabled={busy || !days.length || !time} onClick={() => save({ days, time })}>{days.length ? 'Next' : 'Choose a day'}</Btn></div></>;
}

function VoiceStep({ s, save, busy }: { s: Settings; save: (x: Partial<Settings>) => void; busy: boolean }) {
  const [voice, setVoice] = useState(s.voice);
  return <><h1>{KINDS.voice.ask}</h1><p>Here is one lesson told five ways. Tap to compare.</p><Options kind="voice" value={voice} s={s} onPick={setVoice} />
    <p className="meta">Level, length and language are in Studio, whenever you want them.</p>
    <div className="dock mid"><Btn disabled={busy} onClick={() => save({ voice })}>Next</Btn></div></>;
}

export function Setup({ step }: { step: number }) {
  const { lib, act } = useLib(), m = lib.magazines.find(x => x.active) ?? lib.magazines[0]!, s = m.settings, [busy, setBusy] = useState(false);
  const save = async (x: Partial<Settings>) => {
    setBusy(true);
    const ok = await act('PUT', `/magazines/${m.id}`, { name: m.name, active: m.active, settings: { ...s, ...x } });
    setBusy(false); if (ok) go(`setup/${step + 1}`);
  };
  return <><div className={`view setup ${step === 1 ? 'one' : ''}`} key={step}><div className="steps"><div className="seg" aria-hidden="true">{[1, 2, 3, 4, 5].map(n => <i key={n} className={n <= step ? 'on' : ''} />)}</div><span className="eye">Step {step} of 5</span></div>
    {step === 4 && <Pic name="street" className="wide" />}{step === 5 && <Pic name="key" className="wide" />}
    {step === 1 && !lib.magazines.some(x => x.catalog) && <StarterCard />}{step === 1 ? <Topics s={s} save={save} busy={busy} /> : step === 2 ? <LookStep s={s} m={m} save={save} busy={busy} /> : step === 3 ? <VoiceStep s={s} save={save} busy={busy} /> : step === 4 ? <When s={s} save={save} busy={busy} zone={lib.timezone} app={lib.ai.on} /> : lib.ai.on ? <><h1>Who writes your issues?</h1><p>You can change this at any time in Studio.</p><ChooseWriter /></> : <><Connect onSeen={() => go('writer')} /><button className="link mid" onClick={() => go('today')}>I will do this later</button></>}
    {step === 1 && <button className="link mid" onClick={() => go('today')}>Set up later</button>}</div>
    {step > 1 && <Fab at="l" label="Back" onClick={() => go(`setup/${step - 1}`)}>←</Fab>}</>;
}
