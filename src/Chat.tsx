import { useEffect, useRef, useState, type FormEvent } from 'react';
import { api, say, type Ask, type Said } from './api.ts';
import { Btn, Fab, go, longDay, minutes, plural, useLib } from './parts.tsx';
import { Glyph } from './glyphs.tsx';
import { Goal } from './Plan.tsx';

export const dollars = (n: number, up = false) => `$${((up ? Math.ceil : Math.floor)(n / 10_000) / 100).toFixed(2)}`;
/** Less than this cannot pay for an answer. */
export const LOW = 15_000;
export const creditLeft = (ai: { credit: number; used: number }) => Math.max(0, ai.credit - ai.used);
/** How much of the included AI is used. Any use at all shows as at least a cent and a visible sliver. */
export const Credit = ({ used, credit, label = 'AI used' }: { used: number; credit: number; label?: string }) => <div className="credit"><div className="bar low"><b>{label}</b><span>{dollars(used, true)} of {dollars(credit)}</span></div><progress max={credit} value={used && Math.max(used, credit / 60)} aria-label={label} /></div>;

const EXAMPLES = ['Make me a magazine about space', 'A 7-day course on money basics', 'Teach me why coffee smells so good'];

/** Talk to the app's own AI. It can write a lesson now, plan a day, or change how a magazine is written. */
export function Chat() {
  const { lib, reload } = useLib(), [list, setList] = useState<Said[]>(), [text, setText] = useState(''), [wait, setWait] = useState(''), [err, setErr] = useState(''), [asking, setAsking] = useState(false);
  const field = useRef<HTMLTextAreaElement>(null), box = useRef<HTMLDivElement>(null), left = creditLeft(lib.ai);
  const load = () => api<Said[]>('GET', '/chat').then(setList, e => { setErr(say(e)); setList([]); });
  useEffect(() => { load(); }, []);
  useEffect(() => { box.current?.scrollTo(0, 1e6); }, [list, wait, err]);
  // iPhones slide the keyboard over the page, so the message box moves up by its height.
  useEffect(() => { const v = visualViewport; if (!v) return; const f = () => { box.current?.style.setProperty('--kb', `${Math.max(0, innerHeight - v.height - v.offsetTop)}px`); box.current?.scrollTo(0, 1e6); }; v.addEventListener('resize', f); return () => v.removeEventListener('resize', f); }, []);
  const send = async (e?: FormEvent, tapped?: string) => {
    e?.preventDefault(); const t = (tapped ?? text).trim(); if (!t || wait) return;
    setErr(''); setText(''); setWait(t);
    try { const r = await api<Said>('POST', '/chat', { text: t }); setList(l => [...l ?? [], { id: `me${r.id}`, role: 'user', text: t, did: [] }, r]); reload(); } catch (x) { setErr(say(x)); setText(t); }
    setWait('');
  };
  /** A question from the AI, answered by tapping. Only the newest one can still be answered. */
  const question = (d: Ask, live: boolean) => <div className="asked" key={d.kind + d.id}>
    <div className="eg">{d.options.map(o => <button type="button" key={o} disabled={!live || !!wait} onClick={() => send(undefined, o)}>{o}</button>)}</div>
    {live && d.free && <small>Or type your own answer.</small>}</div>;
  const card = (d: Said['did'][number], live = false) => {
    if (d.kind === 'ask') return question(d, live);
    const x = d.kind === 'issue' ? lib.issues.find(i => i.id === d.id) : undefined;
    const [icon, title, about, label, to] = d.kind === 'issue' ? ['issue', d.label, x ? `${plural(x.lessons.length, 'lesson')}, ${minutes(x)} min` : 'New issue', 'Read', x ? `read/${d.id}/0` : 'library'] as const
      : d.kind === 'plan' ? ['plan', d.label.replace(/\d{4}-\d\d-\d\d$/, longDay), 'Planned', 'Open', lib.plans.some(p => p.id === d.id) ? `plan/${d.id}` : 'plan'] as const
      : d.kind === 'made' ? ['magazine', d.label, 'New magazine', 'Open', `magazine/${d.id}`] as const
      : d.kind === 'series' ? ['plan', d.label.replace(/\d{4}-\d\d-\d\d$/, longDay), 'Series planned', 'See it', 'plan'] as const
      : ['usual', d.label, 'Settings changed', 'Open', `magazine/${d.id}`] as const;
    return <div className="didit" key={d.kind + d.id}><Glyph name={icon} /><span><b>{title}</b><small>{about}</small></span><button className="mini red" onClick={() => go(to)}>{label}</button></div>;
  };
  return <><div className="view chat titled" ref={box}><h1>Ask your AI</h1><p className="meta">{dollars(left)} of {dollars(lib.ai.credit)} left. <button className="link in" onClick={() => go('goal')}>{lib.goal ? `Goal: ${lib.goal.title}` : 'Set a goal'}</button></p>
    <div className="talk" role="log" aria-live="polite">
      {list && !list.length && !wait && <div className="ai hello"><Glyph name="ask" /><p>Tell me what you want to read about and I make the magazine for you. I can also plan a whole series over your coming days, write a lesson right now, or change how your magazines are written. Messages are checked for harmful requests first.</p></div>}
      {list?.map((m, i) => <div key={m.id} className={m.role === 'user' ? 'me' : 'ai'}><p>{m.text}</p>{m.did.map(d => card(d, i === list.length - 1 && !wait))}</div>)}
      {wait && <><div className="me"><p>{wait}</p></div><div className="ai typing"><i /><i /><i /><span className="sr">Your AI is working</span></div><p className="meta mid">Writing a lesson takes up to a minute.</p></>}
      {err && <p role="alert" className="error">{err}</p>}
      {!!list?.length && !wait && <button className="link mid" onClick={() => setAsking(true)}>Clear this chat</button>}</div></div>
    <form className="say" onSubmit={send}>{list && !list.length && !wait && !text && left >= LOW && <div className="eg">{EXAMPLES.map(t => <button type="button" key={t} onClick={() => { setText(t); field.current?.focus(); }}>{t}</button>)}</div>}
      {left < LOW ? <div className="saybox off"><span>Your included AI is used up.</span><button type="button" className="mini" onClick={() => go('writer')}>Use my own AI</button></div>
        : <div className="saybox"><label className="sr" htmlFor="say">Your message</label><textarea id="say" ref={field} rows={1} maxLength={1000} placeholder="Ask for a magazine or a lesson" value={text} onChange={e => setText(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) send(e); }} /><button aria-label="Send" disabled={!text.trim() || !!wait}>↑</button></div>}</form>
    <Fab at="l" label="Back to Studio" onClick={() => go('studio')}>←</Fab>
    {asking && <dialog ref={d => { if (d && !d.open) d.showModal(); }} onClose={() => setAsking(false)}><h2>Clear this chat?</h2><p>The messages are deleted. Issues and changes it made stay.</p><Btn onClick={async () => { setAsking(false); try { await api('DELETE', '/chat'); setList([]); } catch (x) { setErr(say(x)); } }}>Clear chat</Btn><Btn two onClick={() => setAsking(false)}>Cancel</Btn></dialog>}</>;
}

export const GoalPage = () => { const { lib } = useLib(); return <><div className="view titled"><h1>Your goal</h1><Goal /></div><Fab at="l" label="Back" onClick={() => go(lib.ai.on ? 'ask' : 'studio')}>←</Fab></>; };
