import { useRef, useState } from 'react';
import type { Magazine, Settings } from './api.ts';
import { Art, Btn, Check, Cover, defaults, Fab, fontFor, go, inks, LAYOUTS, LENGTHS, Pick, plural, sampleLook, TEMPLATES, TextSize, TURNS, useLib, VOICES } from './parts.tsx';
import { PageThumb, Pic } from './pics.tsx';
import { Reader, sampleIssue } from './Reader.tsx';
import { Face } from './Subscribe.tsx';
import { DayPick, daysText, Info, TIMES } from './Setup.tsx';

const nameOf = (list: readonly (readonly [string, string, ...unknown[]])[], v: string) => list.find(o => o[0] === v)?.[1] ?? v;
const demo = (length = 'short') => ({ ...sampleIssue(length), number: 12 });

export function Magazines() {
  const { lib } = useLib(), on = lib.magazines.filter(m => m.active), off = lib.magazines.filter(m => !m.active);
  const row = (m: Magazine) => <button key={m.id} className="set pic1" onClick={() => go(`magazine/${m.id}`)}><Face m={m} /><span><b>{m.name}</b><small>{m.active ? `${daysText(m.settings.days)} · ${m.settings.categories.filter(c => c.count).map(c => c.name).join(', ') || 'No topics yet'}` : 'Subscribe again at any time'}</small></span><span aria-hidden="true">→</span></button>;
  return <><div className="view editor titled"><h1>My magazines</h1><p className="meta">{on.length ? `You subscribe to ${on.length}.` : 'You have no magazines right now.'}</p><div className="rows">{on.map(row)}</div>
    <Btn className="pill wide" onClick={() => go('add')}>+ Add a magazine</Btn>
    {lib.magazines.length > 1 && <Btn two className="pill wide" onClick={() => go('usual')}>My usual settings</Btn>}
    {off.length > 0 && <><div className="head"><h2>Unsubscribed</h2></div><div className="rows">{off.map(row)}</div></>}</div>
    <Fab at="l" label="Back to Studio" onClick={() => go('studio')}>←</Fab></>;
}

export function Templates() {
  const { act, lib } = useLib(), { turn, voice, textSize, level, language } = lib.usual, [sample, setSample] = useState('');
  const use = async (template: string) => {
    const ok = await act('POST', '/magazines', { name: `New ${nameOf(TEMPLATES, template)}`, settings: { ...sampleLook(template), turn, voice, textSize, level, language } });
    if (ok) go('customise/newest/Content/m');
  };
  const look = sample ? sampleLook(sample) : null;
  return <><div className="view editor"><p className="eye">{TEMPLATES.length} templates</p><h1>Choose a template</h1>
    {TEMPLATES.map(([t, name, about]) => { const s = sampleLook(t), x = { ...demo(s.length), inks: s.inks }; return <section className="tpl" key={t}><div><Cover x={x} m={{ name: 'Sample', settings: s }} look={s} /><div className={`mini-page t-${t} f-${s.font}`}><Art x={x} look={s} lesson={1} /><b>{x.lessons[0]!.title}</b><p>{x.lessons[0]!.body}</p></div></div>
      <h2>{name}</h2><p className="meta">{about}</p><div className="two2"><button onClick={() => setSample(t)}>See a sample</button><button className="red" onClick={() => use(t)}>Use this</button></div></section>; })}</div>
    <Fab at="l" label="Back" onClick={() => go('add')}>←</Fab>
    {look && <Reader x={{ ...demo(look.length), inks: look.inks }} look={look} name="Sample" onRead={() => {}} onClose={() => setSample('')} sample={<Btn className="pill" onClick={() => use(sample)}>Use this template →</Btn>} />}</>;
}

const TABS = ['Look', 'Reading', 'Content', 'Schedule'] as const;
export function Customise({ m, start, from }: { m: Magazine; start?: string; from?: string }) {
  const { lib, act } = useLib(), [s, setS] = useState(m.settings), [name, setName] = useState(m.name), [tab, setTab] = useState<typeof TABS[number]>(TABS.find(t => t === start) ?? 'Look'), back = from ? `magazine/${m.id}` : start ? `studio/${m.id}` : 'magazines', [dirty, setDirty] = useState(false), [trying, setTrying] = useState(false), [busy, setBusy] = useState(false), box = useRef<HTMLDialogElement>(null);
  const set = (x: Partial<Settings>) => { setS({ ...s, ...x }); setDirty(true); };
  const cat = (i: number, x: Partial<Settings['categories'][0]>) => set({ categories: s.categories.map((c, j) => i === j ? { ...c, ...x } : c) });
  const total = s.categories.reduce((n, c) => n + c.count, 0), latest = lib.issues.find(i => i.magazine === m.id), x = latest ? { ...latest, inks: s.inks } : { ...demo(), inks: s.inks };
  const save = async () => {
    setBusy(true);
    const ok = await act('PUT', `/magazines/${m.id}`, { name: name.trim() || m.name, active: m.active, settings: { ...s, categories: s.categories.filter(c => c.name.trim()) } });
    setBusy(false); if (ok) setDirty(false);
    return ok;
  };
  return <><div className="view flush custom"><div className="cushead"><div className="bar"><span /><span className="right"><span className="eye dim">{name}</span><b>Customise</b></span></div>
    <div className="prev"><Cover x={x} m={{ name, settings: s }} look={s} /><div className={`mini-page t-${s.template} f-${s.font}`}><Art x={x} look={s} lesson={1} /><b>{x.lessons[0]!.title}</b><p>{nameOf(VOICES, s.voice)} · {nameOf(LAYOUTS, s.layout)}</p><span className="eye">{tab === 'Look' ? nameOf(TEMPLATES, s.template) : tab === 'Reading' ? `${s.turn} · ${s.length}` : tab === 'Content' ? plural(total, 'lesson') : `${daysText(s.days)} · ${s.time}`}</span></div></div>
    <div className="tabs" role="tablist">{TABS.map(t => <button key={t} role="tab" aria-selected={t === tab} onClick={() => setTab(t)}>{t}</button>)}</div></div>
    <div className="pad">
      {tab === 'Look' && <><label className="lab">Name<input type="text" maxLength={40} value={name} onChange={e => { setName(e.target.value); setDirty(true); }} /></label>
        <Pick label="Template" hint="The page design of the whole magazine." value={s.template} options={TEMPLATES} onPick={template => set({ template, font: fontFor(template) })} />
        <Pick label="Two-ink colour pair" value={s.inks} options={[0, 1, 2, 3, 4, 5].map(n => [n, <span className="swatch" key={n}><i style={{ background: inks(n)[0] }} /><i style={{ background: inks(n)[1] }} /><span className="sr">Pair {n + 1}</span></span>] as const)} onPick={n => set({ inks: n })} />
        <Pick label="Artwork style" hint="How the pictures are printed." cols={2} value={s.artStyle} options={[['risograph', 'Risograph cut'], ['woodblock', 'Woodblock'], ['line', 'Line diagram'], ['halftone', 'Halftone photo']]} onPick={artStyle => set({ artStyle })} />
        <Pick label="Headline font" cols={1} value={s.font} options={[['grotesk', <span className="f-grotesk">Schibsted Grotesk</span>], ['serif', <span className="f-serif">Editorial Serif</span>], ['mono', <span className="f-mono">Typewriter Mono</span>]]} onPick={font => set({ font })} />
        <Pick label="Cover layout" value={s.cover} options={[['full', 'Full bleed'], ['framed', 'Framed'], ['split', 'Split grid']]} onPick={cover => set({ cover })} />
        <Check label="Cover lines" note="Show lesson titles on the cover" on={s.coverLines} set={coverLines => set({ coverLines })} /><Check label="Large issue number" note="Print an oversized number" on={s.largeNumber} set={largeNumber => set({ largeNumber })} /></>}
      {tab === 'Reading' && <><Pick label="Length" hint="How much there is to read in each lesson." cols={1} value={s.length} options={[['bites', <span className="opt"><b>Bites</b><small>All on one page</small></span>], ['short', <span className="opt"><b>Short</b><small>About 2 min each</small></span>], ['long', <span className="opt"><b>Long</b><small>A full read, several pages</small></span>]]} onPick={length => set({ length })} />
        <Check label="Fit pages to the screen" note="Turn this off to scroll one long page" on={s.split} set={split => set({ split })} />
        <Pick label="Page turn animation" note={<button type="button" className="mini" onClick={() => setTrying(true)}>Try it</button>} value={s.turn} options={TURNS} onPick={turn => set({ turn })} /><TextSize value={s.textSize} set={textSize => set({ textSize })} /></>}
      {tab === 'Content' && <><div className="lab">Categories per issue<span className="eye dim">{plural(total, 'lesson')}</span><small>The number is how many lessons each issue has on that topic.</small></div>
        {!s.categories.length && <p className="meta">Add at least one, so Claude knows what to write about.</p>}
        {s.categories.map((c, i) => <section className="cat" key={i}><div><input type="text" aria-label="Category name" maxLength={60} placeholder="AI Agents" value={c.name} onChange={e => cat(i, { name: e.target.value })} />
          <button aria-label="Fewer" disabled={!c.count} onClick={() => cat(i, { count: c.count - 1 })}>−</button><span>{c.count}</span><button aria-label="More" disabled={c.count > 5 || total > 11} onClick={() => cat(i, { count: c.count + 1 })}>+</button></div>
          <div><input type="text" aria-label="Goal for this category" maxLength={300} placeholder="Goal (optional)" value={c.goal} onChange={e => cat(i, { goal: e.target.value })} /><button aria-label={`Remove ${c.name || 'category'}`} onClick={() => set({ categories: s.categories.filter((_, j) => j !== i) })}>✕</button></div></section>)}
        {s.categories.length < 12 && <button className="add" onClick={() => set({ categories: [...s.categories, { name: '', goal: '', count: total > 11 ? 0 : 1 }] })}>+ Add category</button>}
        <Pick label="Voice" hint="How Claude explains things." cols={1} value={s.voice} options={VOICES.map(([v, t, eg]) => [v, <span className="opt who"><Pic name={`voice-${v}`} /><span><b>{t}</b><small>“{eg}”</small></span></span>] as const)} onPick={voice => set({ voice })} />
        <Pick label="Lesson layout" hint="How each lesson is built." value={s.layout} options={LAYOUTS.map(([v, t]) => [v, <span className="lay"><PageThumb kind={v} />{t}</span>] as const)} onPick={layout => set({ layout })} />
        <Pick label="Level" hint="How much you already know." value={s.level} options={[['beginner', 'Beginner'], ['intermediate', 'Middle'], ['advanced', 'Advanced']]} onPick={level => set({ level })} />
        <div className="lab">Include in lessons</div><Check label="Pull quotes" on={s.quotes} set={quotes => set({ quotes })} /><Check label="Code examples" on={s.code} set={code => set({ code })} /><Check label="Key takeaways" on={s.takeaways} set={takeaways => set({ takeaways })} /><Check label="Quick check" on={s.check} set={check => set({ check })} />
        <label className="lab">Anything else Claude should know<textarea maxLength={1000} placeholder="Use Python examples. Keep the theory light." value={s.notes} onChange={e => set({ notes: e.target.value })} /></label></>}
      {tab === 'Schedule' && <><fieldset><legend className="lab">Publish days</legend><DayPick days={s.days} set={days => set({ days })} /></fieldset>
        <Pick label="Delivery time" note={lib.timezone.replaceAll('_', ' ')} cols={4} value={s.time} options={TIMES} onPick={time => set({ time })} />
        <Info>Claude writes only when it runs. Set it to run every day, shortly before this time.</Info>
        <Check label="Recap every 7th issue" note="Weave recent lessons into a review" on={s.recap} set={recap => set({ recap })} /><Check label="Let me review before publishing" note="Hold new issues as drafts until you approve" on={s.review} set={review => set({ review })} />
        <Pick label="Language" cols={2} value={s.language} options={['English', 'Spanish', 'French', 'German'].map(l => [l, l] as const)} onPick={language => set({ language })} /></>}</div></div>
    <Fab at="l" label="Back" onClick={() => dirty ? box.current?.showModal() : go(back)}>←</Fab>
    {dirty && <div className="dock mid"><Btn disabled={busy} onClick={save}>Save</Btn></div>}
    <dialog ref={box}><h2>Save your changes?</h2><Btn disabled={busy} onClick={async () => { if (await save()) go(back); else box.current?.close(); }}>Save</Btn><Btn two onClick={() => go(back)}>Leave without saving</Btn></dialog>
    {trying && <Reader x={{ ...demo(s.length === 'bites' ? 'short' : s.length), inks: s.inks }} look={{ ...s, split: true }} name={name} onRead={() => {}} onClose={() => setTrying(false)} sample={<Btn className="pill" onClick={() => setTrying(false)}>Back to settings</Btn>} />}</>;
}
