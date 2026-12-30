import { useRef, useState } from 'react';
import type { Magazine, Settings } from './api.ts';
import { Art, Btn, Check, Cover, Fab, go, inks, LAYOUTS, Pick, useLib } from './parts.tsx';
import { PageThumb } from './pics.tsx';
import { sampleIssue } from './Reader.tsx';

const nameOf = (list: readonly (readonly [string, string, ...unknown[]])[], v: string) => list.find(o => o[0] === v)?.[1] ?? v;
const demo = (length = 'short') => ({ ...sampleIssue(length), number: 12 });

/** What is not already on the magazine's own page: its cover, and how each lesson is built. */
export function Customise({ m }: { m: Magazine }) {
  const { lib, act } = useLib(), [s, setS] = useState(m.settings), [name, setName] = useState(m.name), back = `magazine/${m.id}`, [dirty, setDirty] = useState(false), [busy, setBusy] = useState(false), box = useRef<HTMLDialogElement>(null);
  const set = (x: Partial<Settings>) => { setS({ ...s, ...x }); setDirty(true); };
  const latest = lib.issues.find(i => i.magazine === m.id), x = latest ? { ...latest, inks: s.inks } : { ...demo(), inks: s.inks };
  const save = async () => {
    setBusy(true);
    const ok = await act('PUT', `/magazines/${m.id}`, { name: name.trim() || m.name, active: m.active, settings: { ...s, categories: s.categories.filter(c => c.name.trim()) } });
    setBusy(false); if (ok) setDirty(false);
    return ok;
  };
  return <><div className="view flush custom"><div className="cushead"><h1>More options</h1>
    <div className="prev"><Cover x={x} m={{ name, settings: s }} look={s} /><div className={`mini-page t-${s.template} f-${s.font}`}><Art x={x} look={s} lesson={1} /><b>{x.lessons[0]!.title}</b><p>{nameOf(LAYOUTS, s.layout)}</p></div></div></div>
    <div className="pad">
      <label className="lab">Name<input type="text" maxLength={40} value={name} onChange={e => { setName(e.target.value); setDirty(true); }} /></label>
      <Pick label="Colours" cols={6} value={s.inks} options={[0, 1, 2, 3, 4, 5].map(n => [n, <span className="swatch" key={n}><i style={{ background: inks(n)[0] }} /><i style={{ background: inks(n)[1] }} /><span className="sr">Pair {n + 1}</span></span>] as const)} onPick={n => set({ inks: n })} />
      <Pick label="Artwork" cols={2} value={s.artStyle} options={[['risograph', 'Risograph'], ['woodblock', 'Woodblock'], ['line', 'Line drawing'], ['halftone', 'Halftone']]} onPick={artStyle => set({ artStyle })} />
      <Pick label="Cover" value={s.cover} options={[['full', 'Full'], ['framed', 'Framed'], ['split', 'Split']]} onPick={cover => set({ cover })} />
      <div className="rows"><Check label="Lesson titles on the cover" on={s.coverLines} set={coverLines => set({ coverLines })} /><Check label="Large issue number" on={s.largeNumber} set={largeNumber => set({ largeNumber })} /></div>
      <Pick label="How lessons are built" value={s.layout} options={LAYOUTS.map(([v, t]) => [v, <span className="lay"><PageThumb kind={v} />{t}</span>] as const)} onPick={layout => set({ layout })} />
      <div className="lab">Include in lessons</div><div className="rows"><Check label="Quotes" on={s.quotes} set={quotes => set({ quotes })} /><Check label="Code examples" on={s.code} set={code => set({ code })} /><Check label="Key takeaways" on={s.takeaways} set={takeaways => set({ takeaways })} /><Check label="Quick check question" on={s.check} set={check => set({ check })} /></div>
      <div className="lab">Issues</div><div className="rows"><Check label="Fit pages to the screen" note="Off: scroll one long page" on={s.split} set={split => set({ split })} /><Check label="Recap every 7th issue" on={s.recap} set={recap => set({ recap })} /><Check label="Let me review first" note="New issues wait as drafts until you publish" on={s.review} set={review => set({ review })} /></div>
      <label className="lab">Anything else your AI should know<textarea maxLength={1000} placeholder="Use Python examples. Keep the theory light." value={s.notes} onChange={e => set({ notes: e.target.value })} /></label></div></div>
    <Fab at="l" label="Back" onClick={() => dirty ? box.current?.showModal() : go(back)}>←</Fab>
    {dirty && <div className="dock mid"><Btn disabled={busy} onClick={save}>Save</Btn></div>}
    <dialog ref={box}><h2>Save your changes?</h2><Btn disabled={busy} onClick={async () => { if (await save()) go(back); else box.current?.close(); }}>Save</Btn><Btn two onClick={() => go(back)}>Leave without saving</Btn></dialog></>;
}
