import { useState, type ReactNode } from 'react';
import type { Settings, Topic, Writing } from './api.ts';
import { Btn, Check, LANGUAGES, LAYOUTS, LENGTHS, LEVELS, TEMPLATES, TURNS, VOICES } from './parts.tsx';
import { Glyph, type GlyphName } from './glyphs.tsx';
import { Example } from './samples.tsx';

type Option = readonly [string, string, ...string[]];
export type Kind = 'voice' | 'layout' | 'level' | 'language' | 'length' | 'turn' | 'template';
export const KINDS: Record<Kind, { icon: GlyphName; title: string; ask: string; options: readonly Option[] }> = {
  voice: { icon: 'voice', title: 'Voice', ask: 'How should it explain things?', options: VOICES },
  layout: { icon: 'lesson', title: 'Lesson type', ask: 'What shape should a lesson have?', options: LAYOUTS },
  length: { icon: 'length', title: 'Lesson length', ask: 'How much do you want to read?', options: LENGTHS },
  level: { icon: 'level', title: 'Level', ask: 'How much do you already know?', options: LEVELS },
  language: { icon: 'language', title: 'Language', ask: 'Which language should it use?', options: LANGUAGES },
  turn: { icon: 'turn', title: 'Page turn', ask: 'How should pages move?', options: TURNS },
  template: { icon: 'style', title: 'Style', ask: 'How should it look?', options: TEMPLATES },
};
export const nameOf = (k: Kind, v: string) => KINDS[k].options.find(o => o[0] === v)?.[1] ?? v;

/** A list to choose from. The chosen one opens and shows what you would get. */
export function Options({ kind, value, base, s, onPick }: { kind: Kind; value: string; base?: string; s: Settings; onPick: (v: string) => void }) {
  return <div className="opts" role="radiogroup" aria-label={KINDS[kind].ask}>{KINDS[kind].options.map(([v, t, about]) => { const on = v === value; return <div key={v} className={on ? 'on' : ''}>
    <button type="button" role="radio" aria-checked={on} onClick={() => onPick(v)}>{kind === 'voice' && <Glyph name={v as GlyphName} />}<span><b>{t}{v === base && <em className="def">Default</em>}</b>{about && <small>{about}</small>}</span><i className="dot" aria-hidden="true" /></button>
    {on && <div className="peek"><Example kind={kind} value={v} s={s} /></div>}</div>; })}</div>;
}

/** One choice as a row. It opens the full list with examples. Default always means "the same as one step up". */
export function Choose({ kind, value, base, s, from, onPick }: { kind: Kind; value: string | undefined; base: string; s: Settings; from: string; onPick: (v: string | undefined) => void }) {
  const [open, setOpen] = useState(false), k = KINDS[kind], own = value !== undefined && value !== base;
  return <><button type="button" className="set" onClick={() => setOpen(true)}><Glyph name={k.icon} /><span><b>{k.title}</b><small>{nameOf(kind, own ? value : base)}</small></span>{own ? <i className="own">Changed</i> : <i>Default</i>}<span aria-hidden="true">→</span></button>
    {open && <dialog className="sheet" ref={d => { if (d && !d.open) d.showModal(); }} onClose={() => setOpen(false)} onClick={e => { if (e.target === e.currentTarget) setOpen(false); }}><div>
      <div className="bar"><h2>{k.ask}</h2><button type="button" className="x" aria-label="Close" onClick={() => setOpen(false)}>✕</button></div><p className="about">Tap one to see an example. Default is the same as {from}.</p>
      <Options kind={kind} value={value ?? base} base={base} s={s} onPick={v => onPick(v === base ? undefined : v)} />
      <Btn className="pill wide keep" onClick={() => setOpen(false)}>Done</Btn></div></dialog>}</>;
}

/** Longer help, closed until someone wants it. */
export const How = ({ title = 'How this works', children }: { title?: string; children: ReactNode }) => <details className="more how"><summary>{title}</summary>{children}</details>;

/** The order settings are looked up in. The closest one to the lesson wins. */
export const Ladder = () => <ol className="ladder">
  <li><b>My usual settings</b> are shared by all your magazines.</li>
  <li><b>A magazine</b> follows them until you change something in it.</li>
  <li><b>A topic</b> writes like its magazine until you give it its own way.</li>
  <li><b>One planned issue</b> can differ, just for that day.</li></ol>;

export const EXTRAS = [['quotes', 'Quotes', 'One line worth remembering'], ['code', 'Code examples', 'Turn off for topics without code'], ['takeaways', 'Key takeaways', 'The main points as a short list'], ['check', 'Quick check question', 'One question, with a hidden answer']] as const;
const KEYS = ['voice', 'layout', 'level', 'language', 'quotes', 'code', 'takeaways', 'check'] as const satisfies readonly (keyof Writing)[];
/** Only what a topic does differently from its magazine. */
export const ownWriting = (c: Partial<Topic> | undefined, s: Settings): Partial<Writing> => Object.fromEntries(KEYS.filter(k => c?.[k] !== undefined && c[k] !== s[k]).map(k => [k, c![k]]));

/** How one topic is written. It follows the magazine until the switch is turned off. */
export function TopicWriting({ s, name, own, set, on, turn }: { s: Settings; name: string; own: Partial<Writing>; set: (x: Partial<Writing>) => void; on: boolean; turn: (on: boolean) => void }) {
  const put = (x: Partial<Writing>) => set({ ...own, ...x });
  return <><div className="head"><h2>How it is written</h2></div>
    <div className="rows"><Check label="Same as the magazine" note={on ? `${nameOf('voice', s.voice)}, ${nameOf('layout', s.layout)}, ${nameOf('level', s.level)}, ${s.language}` : `Change only what you want. The rest stays the same as ${name}.`} on={on} set={turn} />
      {!on && <>{(['voice', 'layout', 'level', 'language'] as const).map(k => <Choose key={k} kind={k} value={own[k]} base={s[k]} s={s} from="your magazine" onPick={v => put({ [k]: v })} />)}
        {EXTRAS.map(([k, t, about]) => <Check key={k} base={s[k]} label={t} note={about} on={own[k] ?? s[k]} set={v => put({ [k]: v === s[k] ? undefined : v })} />)}</>}</div>
    <How><p>These choices reach your AI on its next run. Issues you already have stay the same.</p><p>Style, page turn, text size and lesson length belong to the whole magazine, because topics that arrive together share one issue.</p></How></>;
}
