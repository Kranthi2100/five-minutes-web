import { useRef, useState, type ReactNode } from 'react';
import type { Magazine, Settings } from './api.ts';
import { Art, Check, Cover, defaults, FACTS, Fab, go, inks, Pick, plural, sampleLook, useLib } from './parts.tsx';
import { EXTRAS, KINDS, nameOf, type Kind } from './Choices.tsx';
import { Glyph } from './glyphs.tsx';
import { sampleIssue } from './Reader.tsx';
import { baseOf } from './Subscribe.tsx';
import { ExtrasExample, StylePage, TurnDemo } from './samples.tsx';

/** Saves every tap at once, one after another, so a quick second tap never overtakes the first. */
function useAutosave(m: Magazine) {
  const { act } = useLib(), [now, setNow] = useState({ name: m.name, s: m.settings }), latest = useRef(now), queue = useRef(Promise.resolve());
  const put = (x: Partial<Settings>, name = latest.current.name) => {
    const before = latest.current, next = { name, s: { ...before.s, ...x } };
    latest.current = next; setNow(next);
    queue.current = queue.current.then(async () => { if (!await act('PUT', `/magazines/${m.id}`, { name: next.name, active: m.active, settings: next.s }) && latest.current === next) { latest.current = before; setNow(before); } });
  };
  return { ...now, put };
}
const Tag = ({ changed }: { changed: boolean }) => changed ? <i className="own">Changed</i> : <i>Default</i>;
const Row = ({ m, kind, to = kind, value, changed }: { m: Magazine; kind: Kind; to?: string; value: string; changed: boolean }) => <button className="set" onClick={() => go(`magazine/${m.id}/${to}`)}><Glyph name={KINDS[kind].icon} /><span><b>{KINDS[kind].title}</b><small>{value}</small></span><Tag changed={changed} /><span aria-hidden="true">→</span></button>;
/** A row that shows its choice as a picture. */
const Shown = ({ m, to, title, about, changed, children }: { m: Magazine; to: string; title: string; about: string; changed: boolean; children: ReactNode }) => <button className="set shown" onClick={() => go(`magazine/${m.id}/${to}`)}>{children}<span><b>{title}</b><small>{about}</small></span><Tag changed={changed} /><span aria-hidden="true">→</span></button>;
const Back = ({ m }: { m: Magazine }) => <Fab at="l" label={`Back to ${m.name}`} onClick={() => go(`magazine/${m.id}`)}>←</Fab>;

/** What Default means for the choices only a magazine has. */
const start = { inks: defaults.inks, artStyle: defaults.artStyle, coverLines: true, largeNumber: true, split: true } as const;
const coverOf = (s: Settings, u: Pick<Settings, 'template' | 'cover'>) => u.template === s.template ? u.cover : sampleLook(s.template).cover;
export const writingChanges = (s: Settings, u: Partial<Settings>) => (['voice', 'length', 'level', 'language'] as const).filter(k => s[k] !== u[k]).length + (s.layout === defaults.layout ? 0 : 1) + EXTRAS.filter(([k]) => !s[k]).length;
export const lookChanges = (s: Settings, u: Pick<Settings, 'template' | 'cover' | 'turn' | 'textSize'>) => (['template', 'turn', 'textSize'] as const).filter(k => s[k] !== u[k]).length + (s.cover === coverOf(s, u) ? 0 : 1) + (Object.keys(start) as (keyof typeof start)[]).filter(k => s[k] !== start[k]).length;

/** Everything about the words. */
export function WritingPage({ m }: { m: Magazine }) {
  const { lib } = useLib(), { s, put } = useAutosave(m), u = baseOf(lib), [notes, setNotes] = useState(s.notes);
  return <><div className="view editor titled"><h1>How it is written</h1><p className="meta">Tap a row to see an example of every choice. Changes count from the next issue.</p>
    <div className="rows">{(['voice', 'layout', 'length', 'level', 'language'] as const).map(k => <Row key={k} m={m} kind={k} value={nameOf(k, s[k])} changed={s[k] !== (k === 'layout' ? defaults.layout : u[k])} />)}</div>
    <div className="head"><h2>What lessons include</h2></div><p className="meta">Switch them on and off and watch the example change. Your AI uses each one where it fits.</p>
    <div className="rows">{EXTRAS.map(([k, t, about]) => <Check key={k} base label={t} note={about} on={s[k]} set={v => put({ [k]: v })} />)}</div>
    <div className="peek solo" aria-live="polite"><ExtrasExample s={s} /></div>
    <label className="lab">Anything else your AI should know<small>In your own words. It reads this before every issue.</small><textarea maxLength={1000} placeholder="Use examples from cooking. Keep the theory light." value={notes} onChange={e => setNotes(e.target.value)} onBlur={() => { if (notes !== s.notes) put({ notes }); }} /></label></div><Back m={m} /></>;
}

/** Everything about the page, with the cover changing as you tap. */
export function LookPage({ m }: { m: Magazine }) {
  const { lib } = useLib(), { s, put } = useAutosave(m), u = baseOf(lib), cover = coverOf(s, u), latest = lib.issues.find(i => i.magazine === m.id), x = { ...(latest ?? { ...sampleIssue('short'), number: 12 }), inks: s.inks };
  return <><div className="view flush custom"><div className="cushead"><h1>How it looks</h1>
    <div className="prev"><Cover x={x} m={{ name: m.name, settings: s }} look={s} /><div className={`mini-page t-${s.template} f-${s.font}`}><Art x={x} look={s} lesson={1} /><b>{x.lessons[0]!.title}</b><p>A page inside</p></div></div></div>
    <div className="pad"><p className="about">This is your real cover. It changes as you tap, and every tap is saved.</p>
      <div className="rows"><Shown m={m} to="style" title={nameOf('template', s.template)} about={`Style. ${FACTS[s.template]![0]}`} changed={s.template !== u.template}><StylePage kind={s.template} inks={s.inks} /></Shown><Shown m={m} to="turn" title="Page turn" about={nameOf('turn', s.turn)} changed={s.turn !== u.turn}><TurnDemo kind={s.turn} inks={s.inks} /></Shown>
        <button className="set" onClick={() => go(`magazine/${m.id}/textSize`)}><Glyph name="textSize" /><span><b>Text size</b><small>{s.textSize} px</small></span><Tag changed={s.textSize !== u.textSize} /><span aria-hidden="true">→</span></button></div>
      <Pick label="Colours" hint="Two inks for new covers and artwork. Issues you have keep theirs." base={start.inks} cols={6} value={s.inks} options={[0, 1, 2, 3, 4, 5].map(n => [n, <span className="swatch" key={n}><i style={{ background: inks(n)[0] }} /><i style={{ background: inks(n)[1] }} /><span className="sr">Pair {n + 1}</span></span>] as const)} onPick={n => put({ inks: n })} />
      <Pick label="Artwork" hint="How the drawn pictures look printed." base={start.artStyle as string} cols={2} value={s.artStyle} options={[['risograph', 'Risograph'], ['woodblock', 'Woodblock'], ['line', 'Line drawing'], ['halftone', 'Halftone']]} onPick={artStyle => put({ artStyle })} />
      <Pick label="Cover" hint="Full fills the page. Framed leaves a border. Split keeps words and picture apart." base={cover} value={s.cover} options={[['full', 'Full'], ['framed', 'Framed'], ['split', 'Split']]} onPick={c => put({ cover: c })} />
      <div className="rows"><Check base label="Lesson titles on the cover" note="Lists up to three lessons on the front" on={s.coverLines} set={coverLines => put({ coverLines })} /><Check base label="Large issue number" note="Prints the number big in the corner" on={s.largeNumber} set={largeNumber => put({ largeNumber })} />
        <Check base label="Fit pages to the screen" note="Turn pages without scrolling. Off: one long page" on={s.split} set={split => put({ split })} /></div>
      {lookChanges(s, { ...s, cover }) > 0 && <button className="link" onClick={() => put({ ...start, cover })}>Put colours, artwork and cover back to default</button>}</div></div><Back m={m} /></>;
}

/** The magazine's name, and what happens around each issue. */
export function OtherPage({ m }: { m: Magazine }) {
  const { name, s, put } = useAutosave(m), [draft, setDraft] = useState(name);
  return <><div className="view editor titled"><h1>Name and extras</h1><p className="meta">Changes are saved as you make them.</p>
    <label className="lab">Name<input type="text" maxLength={40} value={draft} onChange={e => setDraft(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); }} onBlur={() => { const n = draft.trim(); if (!n) setDraft(name); else if (n !== name) put({}, n); }} /></label>
    <div className="lab">Around each issue</div><div className="rows"><Check base={false} label="Let me review first" note="New issues wait as drafts until you publish them" on={s.review} set={review => put({ review })} /><Check base label="Recap every 7th issue" note="Goes over the six before it, unless you planned that day" on={s.recap} set={recap => put({ recap })} /></div></div><Back m={m} /></>;
}

/** What can be changed, as four plain questions. */
export function FourQuestions({ m, topics, when }: { m: Magazine; topics: string; when: string }) {
  const { lib } = useLib(), s = m.settings, u = baseOf(lib), w = writingChanges(s, u), l = lookChanges(s, u);
  const row = (icon: 'topics' | 'schedule' | 'voice' | 'style' | 'usual', title: string, about: ReactNode, to: string, n?: number) => <button className="set" onClick={() => go(to)}><Glyph name={icon} /><span><b>{title}</b><small>{about}</small></span>{n !== undefined && (n ? <i className="own">{plural(n, 'change')}</i> : <i>Default</i>)}<span aria-hidden="true">→</span></button>;
  return <div className="rows q4">{row('topics', 'What is it about?', topics || 'Choose your topics', `topics/${m.id}`)}{row('schedule', 'When does it arrive?', when, `magazine/${m.id}/schedule`)}
    {row('voice', 'How is it written?', `${nameOf('voice', s.voice)}, ${nameOf('length', s.length).toLowerCase()}, ${nameOf('level', s.level).toLowerCase()}`, `magazine/${m.id}/writing`, w)}{row('style', 'How does it look?', `${nameOf('template', s.template)}, ${nameOf('turn', s.turn).toLowerCase()} page turn`, `magazine/${m.id}/look`, l)}
    {row('usual', 'Name and extras', 'Rename it, review drafts, recaps', `magazine/${m.id}/other`)}</div>;
}
