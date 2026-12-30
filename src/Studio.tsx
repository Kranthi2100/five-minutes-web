import { useState } from 'react';
import type { ReactNode } from 'react';
import type { Settings } from './api.ts';
import { useTokens } from './Claude.tsx';
import { Art, Btn, Fab, fontFor, go, longDay, plural, sampleLook, TEMPLATES, useLib, vars } from './parts.tsx';
import { upcoming } from './Plan.tsx';
import { Pic } from './pics.tsx';
import { Reader, sampleIssue } from './Reader.tsx';
import { daysText } from './Setup.tsx';

/** Everything that can be changed, one tap away. */
export function Studio({ id }: { id: string }) {
  const { lib, act } = useLib(), { list, seen } = useTokens(), on = lib.magazines.filter(x => x.active), [ask, setAsk] = useState(''), [sent, setSent] = useState(false);
  const m = lib.magazines.find(x => x.id === id) ?? on[0] ?? lib.magazines[0]!, s = m.settings, next = upcoming(lib).find(x => x.status !== 'skipped');
  const topics = s.categories.filter(c => c.count).map(c => c.name).join(', ');
  const tiles = [['agents', 'Topics', topics || 'Choose some', `customise/${m.id}/Content`], ['magazine', 'Style', TEMPLATES.find(([t]) => t === s.template)?.[1], `style/${m.id}`],
    ['step-clock', 'Schedule', `${daysText(s.days)}, ${s.time}`, `customise/${m.id}/Schedule`], ['connected', 'Claude', !list ? ' ' : seen ? 'Connected' : 'Not connected', 'claude']] as const;
  return <div className="view studio"><div className="bar"><h1>Studio</h1><button className="link" onClick={() => go('guide')}>Guide</button></div>
    {on.length > 1 ? <div className="chips">{on.map(x => <button key={x.id} aria-pressed={x === m} onClick={() => go(`studio/${x.id}`)}>{x.name}</button>)}</div> : <p className="meta">Everything you can change.</p>}
    <div className="tiles">{tiles.map(([p, t, v, to]) => <button key={t} onClick={() => go(to)}><Pic name={p} /><b>{t}<small>{v}</small></b></button>)}</div>
    <button className="line1" onClick={() => go('plan')}><span><b>Coming next</b><small>{next ? `${longDay(next.date)}, ${plural(next.data.lessons.length, 'lesson')}` : 'Nothing planned yet'}</small></span><span aria-hidden="true">→</span></button>
    <button className="line1" onClick={() => go('magazines')}><span><b>Magazines</b><small>{on.length > 1 ? `You subscribe to ${on.length}` : 'Add another one'}</small></span><span aria-hidden="true">→</span></button>
    {lib.magazines.length > 1 && <button className="line1" onClick={() => go('usual')}><span><b>My usual settings</b><small>Change all your magazines at once</small></span><span aria-hidden="true">→</span></button>}
    <form onSubmit={async e => { e.preventDefault(); if (ask.trim() && await act('POST', '/requests', { text: ask })) { setAsk(''); setSent(true); } }}>
      <div className="ask"><input type="text" aria-label="Ask for a topic" maxLength={500} placeholder="Ask for a topic" value={ask} onChange={e => { setAsk(e.target.value); setSent(false); }} /><button>Ask</button></div>
      <p className="meta" role="status">{sent ? 'Sent. Claude answers on its next run.' : ''}</p></form></div>;
}

/** Page styles shown as real pages, so the difference is in the layout and not only the colour. */
export function Style({ s, back, onUse, extra }: { s: Settings; back: string; onUse: (x: Partial<Settings>) => Promise<unknown>; extra?: ReactNode }) {
  const [t, setT] = useState(s.template), [trying, setTrying] = useState(false), [busy, setBusy] = useState(false);
  const base = sampleLook(t), changed = t !== s.template, look = { ...s, split: true, ...(changed && { template: t, font: fontFor(t), cover: base.cover }) };
  const use = async () => { setBusy(true); await onUse(changed ? { template: t, font: fontFor(t), cover: base.cover } : {}); setBusy(false); };
  return <><div className="view editor styles"><h1>Choose a style</h1>{extra}<div className="six">{TEMPLATES.map(([v, name]) => { const o = { ...sampleLook(v), inks: s.inks }; return <button key={v} aria-pressed={v === t} onClick={() => setT(v)}>
      <span className={`mini-page t-${v} f-${o.font}`} style={vars(o.inks)}><Art x={{ art: 2 }} look={o} /><b>Clear the desk</b><span>Keep only the facts that still matter.</span></span><strong>{name}</strong></button>; })}</div></div>
    <Fab at="l" label="Back" onClick={() => go(back)}>←</Fab>
    <div className="dock"><Btn two onClick={() => setTrying(true)}>Try it</Btn><Btn disabled={busy} onClick={use}>Use this style</Btn></div>
    {trying && <Reader x={{ ...sampleIssue('long'), inks: look.inks }} look={look} name="Sample" onRead={() => {}} onClose={() => setTrying(false)} sample={<Btn className="pill" onClick={() => setTrying(false)}>Back to styles</Btn>} />}</>;
}
