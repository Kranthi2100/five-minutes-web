import { useState } from 'react';
import type { ReactNode } from 'react';
import type { Magazine, Settings } from './api.ts';
import { useTokens } from './Writer.tsx';
import { AskCta, Btn, FACTS, Fab, fontFor, go, longDay, plural, sampleLook, TEMPLATES, useLib } from './parts.tsx';
import { StylePage } from './samples.tsx';
import { creditLeft, dollars } from './Chat.tsx';
import { upcoming } from './Plan.tsx';
import { Glyph } from './glyphs.tsx';
import { Reader, sampleIssue } from './Reader.tsx';
import { Face } from './Subscribe.tsx';
import { schedule } from './Topics.tsx';

/** Your magazines, and what they share. Each magazine's own settings are on its own screen. */
export function Studio() {
  const { lib } = useLib(), { list, seen } = useTokens(), app = lib.ai.on && lib.ai.writer === 'app', on = lib.magazines.filter(x => x.active), off = lib.magazines.filter(x => !x.active && (x.settings.categories.length || lib.issues.some(i => i.magazine === x.id))), next = upcoming(lib).find(x => x.status !== 'skipped'), waiting = lib.requests.filter(r => !r.done).length;
  const row = (m: Magazine) => <button key={m.id} className="set pic1" aria-label={`${m.name} settings`} onClick={() => go(`magazine/${m.id}`)}><Face m={m} /><span><b>{m.name}</b><small>{m.active ? m.settings.categories.some(c => c.count) ? schedule(m) : 'No topics yet, so nothing new arrives' : 'Subscribe again at any time'}</small></span><span aria-hidden="true">→</span></button>;
  return <div className="view studio"><div className="bar"><h1>Studio</h1><button className="link" onClick={() => go('guide')}>Guide</button></div>
    <div className="head"><h2>My magazines</h2></div>{on.length ? <div className="rows">{on.map(row)}</div> : <p>You have no magazines right now.</p>}
    <Btn two className="pill wide" onClick={() => go('make')}>+ Add a magazine</Btn>
    <AskCta lib={lib} title="Or let your AI make one" about="Describe what you want to read about" />
    <div className="head"><h2>For all magazines</h2></div>
    <button className="line1" onClick={() => go('ask')}><Glyph name="ask" /><span><b>Ask your AI</b><small>{lib.ai.on ? 'Make a magazine, plan a series, or get a lesson now' : waiting ? `${plural(waiting, 'request')} waiting` : lib.goal ? `Goal: ${lib.goal.title}` : 'One lesson, a change, or a goal'}</small></span><span aria-hidden="true">→</span></button>
    <button className="line1" onClick={() => go('plan')}><Glyph name="plan" /><span><b>All upcoming issues</b><small>{next ? `${longDay(next.date)}, ${plural(next.data.lessons.length, 'lesson')}` : 'Nothing planned yet'}</small></span><span aria-hidden="true">→</span></button>
    <button className="line1" onClick={() => go('writer')}><Glyph name="writer" /><span><b>AI writer</b><small>{app ? `Five Minutes AI, ${dollars(creditLeft(lib.ai))} left` : !list ? ' ' : seen ? 'Your own AI, connected' : 'Not connected'}</small></span><span aria-hidden="true">→</span></button>
    {lib.magazines.length > 1 && <button className="line1" onClick={() => go('usual')}><Glyph name="usual" /><span><b>My usual settings</b><small>Change all your magazines at once</small></span><span aria-hidden="true">→</span></button>}
    <button className="line1" onClick={() => go('account')}><Glyph name="account" /><span><b>Account</b><small>Backup and sign out</small></span><span aria-hidden="true">→</span></button>
    {off.length > 0 && <><div className="head"><h2>Unsubscribed</h2></div><div className="rows">{off.map(row)}</div></>}</div>;
}

/** Page styles shown as real pages, so the difference is in the layout and not only the colour. */
export function Style({ s, back, onUse, extra, base: usual, about }: { base: Pick<Settings, 'template' | 'font' | 'cover'>; about: string; s: Settings; back: string; onUse: (x: Partial<Settings>) => Promise<unknown>; extra?: ReactNode }) {
  const [t, setT] = useState(s.template), [trying, setTrying] = useState(false), [busy, setBusy] = useState(false);
  // The default style keeps its own cover, so choosing it again really is the default.
  const changed = t !== s.template, pick = t === usual.template ? { template: t, font: usual.font, cover: usual.cover } : { template: t, font: fontFor(t), cover: sampleLook(t).cover }, look = { ...s, split: true, ...(changed && pick) };
  const use = async () => { setBusy(true); await onUse(changed ? pick : {}); setBusy(false); };
  return <><div className="view editor styles"><h1>Choose a style</h1><p className="about">{about}</p>{extra}<div className="facts" role="radiogroup" aria-label="Style">{TEMPLATES.map(([v, name, about]) => <button key={v} role="radio" aria-checked={v === t} onClick={() => setT(v)}><StylePage kind={v} inks={s.inks} /><span><b>{name}{v === usual.template && <em className="def">Default</em>}</b><small className="lead">{about}</small>
      <dl>{(['Best for', 'Letters', 'Pictures'] as const).map((k, i) => <div className="r" key={k}><dt>{k}</dt><dd>{FACTS[v]![i]}</dd></div>)}</dl></span></button>)}</div></div>
    <Fab at="l" label="Back" onClick={() => go(back)}>←</Fab>
    <div className="dock"><Btn two onClick={() => setTrying(true)}>Try it</Btn><Btn disabled={busy} onClick={use}>Use this style</Btn></div>
    {trying && <Reader x={{ ...sampleIssue('long'), inks: look.inks }} look={look} name="Sample" onRead={() => {}} onClose={() => setTrying(false)} sample={<Btn className="pill" onClick={() => setTrying(false)}>Back to styles</Btn>} />}</>;
}
