import { createContext, useContext, useId, useState, type CSSProperties, type ReactNode } from 'react';
import type { Issue, Lib, Magazine, Settings, Summary } from './api.ts';
import { Glyph } from './glyphs.tsx';

export type Any = Summary | Issue;
/** What the app's own AI is doing right now. */
export type Pen = { busy: boolean; err: string; retry: () => void };
type Ctx = { pen: Pen; lib: Lib; act: (method: string, path: string, body?: unknown) => Promise<boolean>; mag: (id: string) => Magazine; reload: () => void };
export const LibCtx = createContext<Ctx>(null!);
export const useLib = () => useContext(LibCtx);

/* Choices, in the order they are shown */
export const TEMPLATES = [['poster', 'Poster', 'Good for daily micro-lessons with punchy artwork.'], ['journal', 'Journal', 'Serif type and framed pictures for calm Sunday long reads.'], ['manual', 'Field Manual', 'Typewriter mono on tinted paper for technical recipes.'], ['cards', 'Cards', 'Rounded colour blocks for scannable weekday quick bites.'], ['broadsheet', 'Broadsheet', 'Newspaper front page for multi-topic digests.'], ['night', 'Night', 'Light type on deep black for calm late-evening reading.']] as const;
/** Best for, letters and pictures of each style. */
export const FACTS: Record<string, readonly [string, string, string]> = {
  poster: ['Quick morning reads', 'Bold, plain letters', 'Big two-colour art'], journal: ['Longer, slower reads', 'Bookish serif', 'Small framed prints'], manual: ['How-to and code', 'Typewriter', 'Art on graph paper'],
  cards: ['Lists of tiny facts', 'Large and clear', 'Rounded colour blocks'], broadsheet: ['Many topics at once', 'Heavy headlines in columns', 'One wide news picture'], night: ['Reading in the dark', 'Light on black', 'Art glowing on black'],
};
export const TURNS = [['slide', 'Slide', 'Pages move sideways, one after another.'], ['curl', 'Curl', 'The corner lifts and curls over, like paper.'], ['hinge', 'Hinge', 'The page swings open, like a book.'], ['stack', 'Stack', 'The page slides off a pile of cards.'], ['flipboard', 'Flipboard', 'The page folds in half. Swipe up for the next one.'], ['fade', 'Fade', 'The next page fades in. The calmest one.']] as const;
export const LENGTHS = [['bites', 'Bites', 'Tiny cards, all on one page.'], ['short', 'Short', 'About 2 minutes each.'], ['long', 'Long', 'A full read over several pages.']] as const;
export const VOICES = [['tutor', 'Concise tutor', 'Short and straight to the point.'], ['eli5', 'Like I’m five', 'Everyday comparisons and no jargon.'], ['mentor', 'Senior mentor', 'Advice from someone who has done it.'], ['storyteller', 'Storyteller', 'Teaches through a story.'], ['socratic', 'Asks questions', 'Leads you to the answer step by step.']] as const;
export const LAYOUTS = [['tutorial', 'Tutorial', 'Explains one idea step by step.'], ['deep dive', 'Deep dive', 'Goes into one idea and why it works.'], ['flashcard', 'Flashcard', 'A question first, then a short answer.'], ['quiz', 'Quiz', 'Teaches by asking you questions.'], ['lab', 'Try it yourself', 'Gives you something small to try.'], ['case study', 'Case study', 'Shows the idea in one real example.'], ['recap', 'Recap', 'Goes over what you already read.']] as const;
export const LEVELS = [['beginner', 'Beginner', 'Starts from zero and explains every term.'], ['intermediate', 'Intermediate', 'You know the basics, so it moves faster.'], ['advanced', 'Advanced', 'Skips the basics and goes into detail.']] as const;
export const LANGUAGES = [['English', 'English'], ['Spanish', 'Spanish'], ['French', 'French'], ['German', 'German']] as const;
export const fontFor = (template: string) => ({ journal: 'serif', manual: 'mono' })[template] ?? 'grotesk';
export const defaults: Settings = {
  template: 'poster', inks: 0, artStyle: 'risograph', font: 'grotesk', cover: 'full', coverLines: true, largeNumber: true, length: 'short', split: true, turn: 'slide', textSize: 18,
  categories: [], voice: 'tutor', layout: 'tutorial', quotes: true, code: true, takeaways: true, check: true, level: 'beginner', notes: '', days: [0, 1, 2, 3, 4, 5, 6], time: '07:30', recap: true, review: false, language: 'English', follow: true,
};

export const INKS = [['#b80a0a', '#1c1e1f', '#f6ecd8'], ['#1d4ed8', '#c4160f', '#f6ecd8'], ['#0b5f9e', '#d97a06', '#fdf3dc'], ['#0d6457', '#e11d54', '#f6efe2'], ['#4636c9', '#64a30d', '#f5f1e6'], ['#1c1e1f', '#ea5a0c', '#f3efe6']] as const;
export const inks = (n: number) => INKS[n] ?? INKS[0];
export const vars = (n: number) => { const [a, b, p] = inks(n); return { '--a': a, '--b': b, '--paper': p, '--c': n === 1 ? '#b80a0a' : '#1d4ed8' } as CSSProperties; };

const day = (o: Intl.DateTimeFormatOptions) => { const f = new Intl.DateTimeFormat('en-GB', { ...o, timeZone: 'UTC' }); return (d: string) => f.format(new Date(`${d}T00:00:00Z`)); };
export const stripDay = day({ weekday: 'short', day: 'numeric' }), shortDay = day({ day: 'numeric', month: 'short' }), longDay = day({ weekday: 'short', day: 'numeric', month: 'long' }), monthName = day({ month: 'long', year: 'numeric' });
export const addDays = (d: string, n: number) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
export const weekday = (d: string) => new Date(`${d}T00:00:00Z`).getUTCDay();
export const titleOf = (x: Any) => x.title || x.lessons[0]?.title || '';
export const isRead = (x: Any) => x.lessons.every(l => l.read);
export const nextLesson = (x: Any) => Math.max(0, x.lessons.findIndex(l => !l.read));
/** Tiny cards take seconds each, so they are counted together. */
export const minutes = (x: Any) => x.length === 'bites' ? Math.ceil(x.lessons.length / 3) : x.lessons.reduce((n, l) => n + l.minutes, 0);
export const status = (x: Any) => x.draft ? 'Draft' : isRead(x) ? 'Read' : x.lessons.some(l => l.read) ? 'Reading' : 'Unread';
export const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;
export const go = (to: string) => { location.hash = to; };
/** Where Back goes: the list an issue was opened from, the main screen a settings page was opened from, and the list a planned issue was opened from. */
export const home = { list: 'today', at: 'studio', plan: 'plan' };
/** True when the chat can be opened: the app has an AI and this reader can still pay for an answer. */
export const canAsk = (lib: Lib) => lib.ai.on && (lib.ai.writer === 'app' || lib.ai.credit - lib.ai.used >= 15_000);
/** The button that sends someone to the chat to make something. Shown only where the chat can do it. */
export const AskCta = ({ lib, title, about }: { lib: Lib; title: string; about: string }) => canAsk(lib)
  ? <button className="line1 ask1" onClick={() => go('ask')}><Glyph name="ask" /><span><b>{title}</b><small>{about}</small></span><span aria-hidden="true">→</span></button> : null;
export const lookOf = (x: Any, m: { settings: Settings }): Settings => ({ ...m.settings, ...x.look, ...(x.look.template && { font: fontFor(x.look.template) }), inks: x.inks });

/** Artwork drawn from numbers: two inks, six compositions, four print styles, no image files. */
export function Art({ x, look, lesson = 0 }: { x: { art: number }; look: Pick<Settings, 'inks' | 'artStyle'>; lesson?: number }) {
  const id = useId(), [p, q, paper] = inks(look.inks), [a, b] = lesson % 2 ? [q, p] : [p, q], turn = `rotate(${20 + (lesson * 37 + x.art * 11) % 50})`, s = look.artStyle;
  const ink = (c: string) => s === 'line' ? { fill: 'none', stroke: c, strokeWidth: 5 } : s === 'halftone' ? { fill: `url(#${id}${c === a ? 'a' : 'b'})`, stroke: c, strokeWidth: 1.5 } : { fill: c };
  const A = ink(a), B = ink(b), dots = s === 'line' ? B : { fill: `url(#${id}b)` };
  const G = [
    <><circle cx="110" cy="120" r="92" {...B} /><path d="M20 300 210 20 300 190Z" {...A} /><circle cx="235" cy="250" r="88" {...dots} /><path d="M-20 350 280 180 320 215-10 410ZM60 420 330 270 340 310 120 430Z" {...B} /><path d="M160 30 330 330 290 350 130 60Z" {...A} /></>,
    <><path d="M40 420V200a110 110 0 0 1 220 0V420H200V205a50 50 0 0 0-100 0V420Z" {...A} /><path d="M90 90H210V40H90ZM0 340H300V385H0Z" {...B} /><circle cx="150" cy="205" r="34" {...B} /><path d="M0 0H70V200H0Z" {...dots} /></>,
    <>{[138, 108, 78, 48].map((r, i) => <circle key={r} cx={150 + i * 9} cy={190 - i * 8} r={r} fill="none" stroke={i % 2 ? b : a} strokeWidth={s === 'line' ? 5 : 22} />)}<path d="M0 260 300 90V160L0 330Z" {...B} /><circle cx="60" cy="70" r="70" {...dots} /></>,
    <>{[0, 1, 2, 3, 4, 5].map(i => <path key={i} d={`M${-60 + i * 70} 420 ${120 + i * 70} -10h34L${-26 + i * 70} 420Z`} {...(i % 2 ? A : B)} />)}<circle cx="165" cy="190" r="98" {...A} /><circle cx="190" cy="170" r="70" {...B} /></>,
    <><path d="M150 20 300 220H0Z" {...B} /><path d="M150 130 310 400H-10Z" {...A} /><path d="M150 210 225 340H75Z" {...B} /><circle cx="240" cy="80" r="56" {...dots} /></>,
    <>{[0, 1, 2, 3].flatMap(i => [0, 1, 2].map(c => <path key={`${i}${c}`} d={`M${c * 100} ${i * 100}h100a100 100 0 0 1-100 100Z`} {...((i + c) % 2 ? A : B)} transform={`rotate(${((i * 3 + c * 2 + x.art) % 4) * 90} ${c * 100 + 50} ${i * 100 + 50})`} />))}<circle cx="150" cy="200" r="64" {...A} /></>,
  ];
  return <div className="art"><svg viewBox="0 0 300 400" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs>
    {[['a', a], ['b', b]].map(([k, c]) => <pattern key={k} id={id + k} width="9" height="9" patternUnits="userSpaceOnUse" patternTransform={turn}><circle cx="4.5" cy="4.5" r="3" fill={c} /></pattern>)}
    <pattern id={`${id}w`} width="300" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(-8)"><path d="M0 2q75 3 150 0t150 0" stroke={paper} strokeWidth="1.3" fill="none" /></pattern></defs>
    <rect width="300" height="400" fill={paper} /><g className={s === 'woodblock' ? '' : 'mix'}>{G[(x.art + lesson * 2) % 6]}</g>{s === 'woodblock' && <rect width="300" height="400" fill={`url(#${id}w)`} />}</svg></div>;
}

/** One cover for every template and size. Type scales with the width of the cover itself. */
export function Cover({ x, m, look = lookOf(x, m) }: { x: Any; m: Pick<Magazine, 'name'> & { settings: Settings }; look?: Settings }) {
  return <div className="cvw"><div className={`cv t-${look.template} f-${look.font} c-${look.cover}`} style={vars(look.inks)}>
    <div className="cvh"><span>{m.name}</span><span>No. {x.number}</span></div><Art x={x} look={look} />
    <div className="cvf"><div><b>{titleOf(x)}</b>{look.coverLines && x.lessons.length > 1 && <small>{x.lessons.filter(l => l.title !== titleOf(x)).slice(0, 3).map(l => l.title).join(' · ')}</small>}</div>{look.largeNumber && <i>{x.number}</i>}</div></div></div>;
}

const ICONS = {
  plus: 'M12 4v16M4 12h16',
  today: 'M6 3h12v18H6zM9 7h6M9 11h6M9 15h3', library: 'M4 4h4v16H4zM8 6h4v14H8zM13 6.5l3.8-1L20.5 19l-3.8 1z', studio: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.5v5M9 14.5v5',
  refresh: 'M20 12a8 8 0 1 1-2.6-5.9M20 3.5V7h-3.5',
  gear: 'M10.2 5.2L10.4 2.1L13.6 2.1L13.8 5.2L15.5 5.9L17.9 3.9L20.1 6.1L18.1 8.5L18.8 10.2L21.9 10.4L21.9 13.6L18.8 13.8L18.1 15.5L20.1 17.9L17.9 20.1L15.5 18.1L13.8 18.8L13.6 21.9L10.4 21.9L10.2 18.8L8.5 18.1L6.1 20.1L3.9 17.9L5.9 15.5L5.2 13.8L2.1 13.6L2.1 10.4L5.2 10.2L5.9 8.5L3.9 6.1L6.1 3.9L8.5 5.9ZM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6',
};
export const Icon = ({ name }: { name: keyof typeof ICONS }) => <svg className="ico" viewBox="0 0 24 24" aria-hidden="true"><path d={ICONS[name]} /></svg>;
export const Btn = ({ two, className = '', ...p }: { two?: boolean } & React.ComponentProps<'button'>) => <button type="button" {...p} className={`btn ${two ? 'two' : ''} ${className}`} />;
export const Fab = ({ at, label, ...p }: { at: string; label: string } & React.ComponentProps<'button'>) => <button type="button" {...p} className={`fab ${at}`} aria-label={label} />;
export const Progress = ({ on, of }: { on: (j: number) => boolean; of: number }) => <div className="seg" aria-hidden="true">{Array.from({ length: of }, (_, j) => <i key={j} className={on(j) ? 'on' : ''} />)}</div>;
export const readHash = (x: Any) => `read/${x.id}/${isRead(x) ? 0 : nextLesson(x)}`;
export const readLabel = (x: Any) => isRead(x) ? 'Read again' : x.lessons.some(l => l.read) ? 'Continue' : 'Start reading';

export function Pick<T extends string | number>({ label, value, options, onPick, cols = 3, note, hint, base }: { base?: T; label: string; value: T | undefined; options: readonly (readonly [T, ReactNode, ...unknown[]])[]; onPick: (v: T) => void; cols?: number; note?: ReactNode; hint?: string }) {
  return <fieldset><legend className="lab">{label}{note && <span className="eye">{note}</span>}{hint && <small>{hint}</small>}</legend><div className={`pick c${cols}`}>{options.map(([v, t]) => <button type="button" key={v} aria-pressed={v === value} onClick={() => onPick(v)}>{t}{v === base && <em className="def">Default</em>}</button>)}</div></fieldset>;
}
/** `base` is the starting value. A switch that differs from it says so. */
export const Check = ({ label, note, on, set, base = on }: { label: string; note?: string; on: boolean; base?: boolean; set: (v: boolean) => void }) => <label className="check1"><span><b>{label}{on !== base && <em className="own"> · Changed</em>}</b>{note && <small>{note}</small>}</span><input type="checkbox" checked={on} onChange={e => set(e.target.checked)} /></label>;
export const TextSize = ({ value, set }: { value: number; set: (v: number) => void }) => <label className="size"><span className="lab">Text size<span className="eye">{value} px</span></span><span className="slide"><small>A</small><input type="range" min={14} max={24} value={value} onChange={e => set(Number(e.target.value))} /><b>A</b></span></label>;

export function Answer({ l }: { l: { answer: string } }) {
  const [open, set] = useState(false);
  return <div className={`flapq ${open ? 'open' : ''}`}><p aria-live="polite">{open && l.answer}</p><button onClick={() => set(true)} tabIndex={open ? -1 : 0} aria-hidden={open}>Lift to see the answer</button></div>;
}

/** Starting settings for each template. */
export const sampleLook = (template: string): Settings => ({
  ...defaults, template, font: fontFor(template), inks: ({ journal: 3, manual: 2, cards: 1, broadsheet: 5, night: 4 } as Record<string, number>)[template] ?? 0,
  cover: ({ journal: 'framed', manual: 'framed', broadsheet: 'split' } as Record<string, string>)[template] ?? 'full', length: template === 'cards' ? 'bites' : template === 'journal' ? 'long' : 'short', turn: 'slide',
});
