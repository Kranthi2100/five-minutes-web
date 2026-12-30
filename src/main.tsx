import '@fontsource-variable/schibsted-grotesk/index.css';
import './style.css';
import { Component, StrictMode, useCallback, useEffect, useMemo, useRef, useState, type ErrorInfo, type FormEvent, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { api, ApiError, report, say, type Issue, type Lib, type Group, type Look, type Me, type Summary } from './api.ts';
import { Account, PeoplePage } from './Account.tsx';
import { Writer } from './Writer.tsx';
import { Guide } from './Guide.tsx';
import { Detail, Library as Shelf, OneShelf, Today } from './Issues.tsx';
import { LookPage, OtherPage, WritingPage } from './Magazines.tsx';
import { Btn, fontFor, go, home, Icon, sampleLook, isRead, LibCtx, lookOf, useLib } from './parts.tsx';
import { Ask, Editor, Plan } from './Plan.tsx';
import { Chat, creditLeft, GoalPage, LOW } from './Chat.tsx';
import { Pic } from './pics.tsx';
import { Reader } from './Reader.tsx';
import { HowItWorks, Setup } from './Setup.tsx';
import { Studio } from './Studio.tsx';
import { Schedule, TopicEdit, Topics } from './Topics.tsx';
import { Add, Make, GROUPS, OneMagazine, OneSetting, Starter, Subscribe, UsualSettings } from './Subscribe.tsx';

function useHash() {
  const [h, set] = useState(location.hash.slice(1));
  useEffect(() => { const f = () => set(location.hash.slice(1)); addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  return h.split('/');
}
const NAV = [['today', 'Today'], ['library', 'Library'], ['studio', 'Studio']] as const;
const Nav = ({ at }: { at: string }) => <nav className="nav">{NAV.map(([v, t]) => <button key={v} aria-current={at === v ? 'page' : undefined} onClick={() => go(v)}><Icon name={v} />{t}</button>)}</nav>;

/** A new library opens on a tiny magazine, so people see what this is before anything else. If this fails, Today offers it again, so signing up still works. */
async function welcome() {
  go('today');
  try { await api('PUT', '/profile', { timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC', goal: null }); go(`read/${(await api<{ first: string }>('POST', '/starter', {})).first}/0`); } catch { /* Today shows the starter card */ }
}

function SignIn({ onDone }: { onDone: () => void }) {
  // An invite travels after the #, so it is never sent to the server in an address or kept in its logs.
  const [invite, setInvite] = useState(() => /^#join\/(inv_[\w-]{43})$/.exec(location.hash)?.[1] ?? '');
  const [fresh, setFresh] = useState<boolean>(), [coded, setCoded] = useState(false), [err, setErr] = useState(''), [busy, setBusy] = useState(false), [page, setPage] = useState<'' | 'how' | 'form'>(''), [open, setOpen] = useState(false);
  useEffect(() => { api<{ canSignUp: boolean; needsCode: boolean }>('GET', '/setup').then(r => { setFresh(r.canSignUp); setOpen(r.canSignUp); setCoded(r.needsCode); }, e => { setErr(say(e)); setFresh(false); }); }, []);
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault(); setBusy(true); setErr('');
    const f = new FormData(e.currentTarget);
    try { await api('POST', fresh || invite ? '/account' : '/session', { username: f.get('username'), password: f.get('password'), ...(invite ? { code: invite } : fresh && coded && { code: f.get('code') }) }); if (fresh || invite) await welcome(); onDone(); } catch (x) { setErr(say(x)); setBusy(false); }
  };
  if (fresh === undefined) return null;
  if (invite && !fresh) return <div className="view flush"><Pic name="languages" className="tall" /><form className="pad" onSubmit={submit}><p className="eye">You are invited to Five Minutes</p><h1 className="t32">Little magazines about anything you like</h1><p>Name a topic. AI writes you a small magazine about it, and you read it in about five minutes. Two are waiting inside.</p>
    <label className="lab" htmlFor="u">Username</label><input id="u" name="username" type="text" autoComplete="username" autoCapitalize="none" spellCheck={false} required maxLength={40} />
    <label className="lab" htmlFor="p">Password</label><input id="p" name="password" type="password" autoComplete="new-password" required minLength={12} maxLength={200} />
    <p className="meta">At least 12 characters. There is no reset by email, so keep it in a password manager. Only you can sign in, though the person who runs this server can see what is stored on it.</p>
    {err && <p role="alert" className="error">{err}</p>}<Btn type="submit" disabled={busy}>Create and start reading<span aria-hidden="true">→</span></Btn><button type="button" className="link mid" onClick={() => { setErr(''); setInvite(''); setPage('form'); go('today'); }}>I already have an account</button></form></div>;
  if (page === 'how') return <HowItWorks onBack={() => setPage(open ? '' : 'form')} onNext={() => setPage('form')} next={open ? 'Set up my magazine' : 'Sign in'} />;
  if (open && !page) return <div className="view flush welcome"><Pic name="welcome" className="tall" /><div className="pad"><p className="eye">Five Minutes</p><h1>A magazine about what you want to learn</h1><p>You choose the topics. Your AI writes each issue. You read it in about five minutes.</p>
    <Btn className="pill wide" onClick={() => setPage('how')}>See how it works</Btn>{!coded && <button className="link mid" onClick={() => { setFresh(false); setPage('form'); }}>Sign in</button>}</div></div>;
  return <div className="view flush"><Pic name="welcome" className="wide" /><form className="pad" onSubmit={submit}><h1 className="t32">{fresh ? 'Create your library' : 'Five Minutes'}</h1><p>{fresh ? 'Only you can open it. Two tiny magazines are waiting inside.' : 'Sign in to your library.'}</p>
    <label className="lab" htmlFor="u">Username</label><input id="u" name="username" type="text" autoComplete="username" autoCapitalize="none" spellCheck={false} required maxLength={40} />
    <label className="lab" htmlFor="p">Password</label><input id="p" name="password" type="password" autoComplete={fresh ? 'new-password' : 'current-password'} required minLength={fresh ? 12 : 1} maxLength={200} />
    {fresh && <p className="meta">At least 12 characters. There is no reset by email, so keep it in a password manager.</p>}
    {fresh && coded && <><label className="lab" htmlFor="c">Setup code</label><input id="c" name="code" type="password" autoComplete="off" required maxLength={200} /><p className="meta">It proves this library is yours, so a stranger can’t claim it first. You need it only once. On Render, open your service, then Environment, and copy SETUP_CODE.</p></>}
    {err && <p role="alert" className="error">{err}</p>}<Btn type="submit" disabled={busy || fresh === undefined}>{fresh ? 'Create library' : 'Sign in'}<span aria-hidden="true">→</span></Btn><button type="button" className="link mid" onClick={() => { setErr(''); setFresh(open); setPage(open ? '' : 'how'); }}>{open ? 'Back' : 'How it works'}</button></form></div>;
}

function Reading({ x, lesson, onRead }: { x: Summary; lesson: number; onRead: (id: string, lessons: number[]) => void }) {
  const { lib, mag, act } = useLib(), [open, setOpen] = useState<Issue>(), [err, setErr] = useState(''), m = mag(x.magazine);
  useEffect(() => { let on = true; api<Issue>('GET', `/issues/${x.id}`).then(d => { if (on) setOpen(d); }, e => { if (on) setErr(say(e)); }); return () => { on = false; }; }, [x.id]);
  const close = useCallback(() => go(home.list), []), read = useCallback((l: number[]) => onRead(x.id, l), [x.id, onRead]);
  const nexts = lib.issues.filter(i => i.id !== x.id && !i.draft && !isRead(i)).slice(0, 3).map(i => ({ x: i, m: mag(i.magazine) })), [trial, setTrial] = useState<Look>({}), look = { ...lookOf(x, m), ...trial, ...(trial.template && { font: fontFor(trial.template) }) };
  // Reading settings belong to a magazine or to all of them, so a choice made earlier for this issue alone gives way.
  const saveLook = async (all: boolean) => {
    const { template, ...rest } = trial, set = { ...rest, ...(template && { template, font: fontFor(template), cover: sampleLook(template).cover }) };
    const keep = Object.fromEntries(Object.entries(x.look).filter(([k]) => !(k in trial))), groups = Object.keys(trial).map(k => k === 'template' ? 'style' : k) as Group[];
    const ok = (Object.keys(keep).length === Object.keys(x.look).length || await act('PUT', `/issues/${x.id}/look`, keep))
      && await (all ? act('PUT', '/usual', { usual: { ...lib.usual, ...set }, everywhere: groups }) : act('PUT', `/magazines/${m.id}`, { name: m.name, active: m.active, settings: { ...m.settings, ...set } }));
    if (ok) setTrial({});
    return ok;
  };
  if (!open) return <div className="reader">{err && <div className="view"><p role="alert">{err}</p><Btn onClick={close}>Back</Btn></div>}</div>;
  return <Reader x={open} look={look} name={m.name} start={lesson} onRead={read} onClose={close}
    end={{ nexts, feel: x.feel, feedback: x.feedback, onFeedback: (feel, text) => act('PUT', `/issues/${x.id}/feedback`, { feel, text }) }}
    settings={{
      name: m.name, many: lib.magazines.length > 1, changed: Object.keys(trial).length > 0, onTry: l => setTrial({ ...trial, ...l }), onDrop: () => setTrial({}), onSave: saveLook,
    }} />;
}

function Library({ me, onSignOut }: { me: Me; onSignOut: () => void }) {
  const [view = '', a = '', b = '', c = ''] = useHash(), [lib, setLib] = useState<Lib>(), [err, setErr] = useState('');
  const load = useCallback(() => api<Lib>('GET', '/library').then(setLib, e => setErr(say(e))), []);
  useEffect(() => { load(); const f = () => { if (!document.hidden) load(); }; document.addEventListener('visibilitychange', f); return () => document.removeEventListener('visibilitychange', f); }, [load]);
  const act = useCallback(async (method: string, path: string, body?: unknown) => { setErr(''); try { await api(method, path, body); await load(); return true; } catch (e) { setErr(say(e)); return false; } }, [load]);
  // Days should follow the reader's clock, so replace the starting value once.
  useEffect(() => { const zone = Intl.DateTimeFormat().resolvedOptions().timeZone; if (lib?.timezone === 'UTC' && zone && zone !== 'UTC') act('PUT', '/profile', { timezone: zone, goal: lib.goal }); }, [lib?.timezone]);
  const onRead = useCallback((id: string, lessons: number[]) => {
    setLib(l => l && { ...l, issues: l.issues.map(x => x.id === id ? { ...x, lessons: x.lessons.map((o, j) => lessons.includes(j) ? { ...o, read: true } : o) } : x) });
    Promise.all(lessons.map(n => api('POST', `/issues/${id}/lessons/${n}/read`))).catch(e => setErr(say(e)));
  }, []);
  // The app's own AI writes what is due, one issue at a time, while a main screen is open. It never starts in the middle of setup or settings.
  const [busy, setBusy] = useState(false), [stuck, setStuck] = useState(''), going = useRef(false), last = useRef(''), root = !view || NAV.some(([v]) => v === view);
  const due = lib?.ai.due.length ? JSON.stringify([lib.today, lib.ai.due]) : '';
  const write = useCallback(async () => {
    if (going.current) return;
    going.current = true; last.current = due; setBusy(true); setStuck('');
    try { await api('POST', '/write', {}); } catch (e) { if (!(e instanceof ApiError && e.status === 409)) setStuck(say(e)); }
    await load(); going.current = false; setBusy(false);
  }, [due, load]);
  // The same list twice means the last try did not help, so it waits for a tap instead of spending more.
  useEffect(() => { if (due && root && !busy && !stuck && due !== last.current) write(); }, [due, root, busy, stuck, write]);
  const ctx = useMemo(() => lib && { pen: { busy, err: stuck, retry: write }, lib, act, reload: load, mag: (id: string) => lib.magazines.find(m => m.id === id) ?? lib.magazines[0]! }, [lib, act, load, busy, stuck, write]);
  const toast = err && <div className="toast" role="alert"><span>{err}</span><button onClick={() => { setErr(''); load(); }}>OK</button></div>;
  if (!lib || !ctx) return <><div className="view"><p className="meta">Opening your library</p></div>{toast}</>;

  // Settings open from a cover, an issue or Studio, so Back returns to whichever it was.
  if ((view === 'magazine' || view === 'coming') && !b) home.plan = `magazine/${a}`; else if (view === 'studio' || view === 'plan' && !a) home.plan = 'plan';
  if (view === 'issue') home.at = `issue/${a}`; else if (!view || NAV.some(([v]) => v === view) || view === 'magazines') home.at = view || 'today';
  if (!view || view === 'today') home.list = 'today'; else if (view === 'library') home.list = a ? `library/${a}` : 'library';
  const issue = lib.issues.find(x => x.id === a), row = lib.plans.find(p => p.id === a), m = a === 'newest' ? lib.magazines.at(-1) : lib.magazines.find(x => x.id === a);
  const at = view === 'issues' ? 'library' : view === 'plan' || view === 'ask' || view === 'magazines' ? 'studio' : NAV.some(([v]) => v === view) ? view : 'today';
  const screen = view === 'read' && issue ? <Reading key={hashKey(a, b)} x={issue} lesson={parseInt(b) || 0} onRead={onRead} />
    : view === 'issue' && issue ? <Detail key={a} x={issue} />
    : view === 'setup' ? <Setup step={Math.min(5, Math.max(1, parseInt(a) || 1))} /> : view === 'guide' ? <Guide />
    : view === 'new' ? <Editor key={`new${a}`} magazine={m?.id} /> : view === 'plan' && row ? <Editor key={a} row={row} /> : view === 'plan' && a === 'new' && c ? <Editor key={b + c} magazine={b} date={c} />
    : view === 'starter' ? <Starter /> : view === 'customise' && m ? <OtherPage key={m.id} m={m} /> : view === 'make' ? <Make /> : view === 'add' || view === 'templates' ? <Add /> : view === 'subscribe' ? <Subscribe key={a} id={a} />
    : view === 'usual' ? (group(a) ? <OneSetting key={a} g={group(a)!} /> : <UsualSettings />) : (view === 'magazine' || view === 'coming') && m ? (b === 'schedule' ? <Schedule key={a + b} m={m} /> : b === 'writing' ? <WritingPage key={a + b} m={m} /> : b === 'look' ? <LookPage key={a + b} m={m} /> : b === 'other' ? <OtherPage key={a + b} m={m} /> : b === 'layout' ? <OneSetting key={a + b} g="layout" m={m} /> : group(b) ? <OneSetting key={a + b} g={group(b)!} m={m} /> : <OneMagazine key={a} m={m} />) : view === 'writer' || view === 'claude' ? <Writer />
    : view === 'goal' ? <GoalPage /> : view === 'ask' && lib.ai.on && (lib.ai.writer === 'app' || creditLeft(lib.ai) >= LOW) ? <Chat />
    : view === 'account' ? <Account me={me} onSignOut={onSignOut} /> : view === 'people' && me.owner ? <PeoplePage />
    : view === 'topics' && m ? <Topics key={m.id} m={m} /> : view === 'topic' && m && (b === 'new' || m.settings.categories[Number(b)]) ? <TopicEdit key={a + b} m={m} at={b === 'new' ? -1 : Number(b)} name={plain(c)} />
    : <>{at === 'library' ? view === 'library' && m ? <OneShelf id={m.id} /> : <Shelf /> : view === 'plan' ? <Plan /> : view === 'ask' ? <Ask /> : at === 'studio' ? <Studio /> : <Today />}<Nav at={at} /></>;
  return <LibCtx value={ctx}>{screen}{toast}</LibCtx>;
}
const group = (g: string) => GROUPS.find(([k]) => k === g)?.[0];
const plain = (s: string) => { try { return decodeURIComponent(s).slice(0, 60); } catch { return ''; } };
const hashKey = (a: string, b: string) => `${a}/${b}`;

function App() {
  const [me, setMe] = useState<Me | null>(), [err, setErr] = useState('');
  const who = useCallback(() => { api<Me>('GET', '/me').then(setMe, e => { if (e instanceof ApiError && e.status === 401) setMe(null); else setErr(say(e)); }); }, []);
  useEffect(() => {
    who();
    const out = () => setMe(null); addEventListener('signed-out', out); return () => removeEventListener('signed-out', out);
  }, []);
  const signOut = () => api('DELETE', '/session').then(() => { go('today'); setMe(null); }, e => setErr(say(e)));
  return <main className="app">{err ? <div className="view"><p role="alert">{err}</p><Btn onClick={() => location.reload()}>Try again</Btn></div> : me === undefined ? null : me === null ? <SignIn onDone={who} /> : <Library key={me.username} me={me} onSignOut={signOut} />}</main>;
}

/** One broken screen should not take the whole app down. */
class Guard extends Component<{ children: ReactNode }, { broke: boolean }> {
  state = { broke: false };
  static getDerivedStateFromError() { return { broke: true }; }
  componentDidCatch(e: Error, info: ErrorInfo) { report(location.hash.slice(1) || 'app', `${e.message} ${(info.componentStack ?? '').trim().split('\n')[0] ?? ''}`); }
  render() {
    if (!this.state.broke) return this.props.children;
    return <div className="view titled"><h1>This screen stopped working</h1><p>Sorry about that. The problem was sent to whoever runs this app. Your reading is safe.</p>
      <Btn className="pill wide" onClick={() => { location.hash = 'today'; location.reload(); }}>Back to Today</Btn></div>;
  }
}
addEventListener('error', e => report(location.hash.slice(1) || 'app', e.message || 'Script error'));
addEventListener('unhandledrejection', e => report(location.hash.slice(1) || 'app', say(e.reason)));

createRoot(document.getElementById('root')!).render(<StrictMode><Guard><App /></Guard></StrictMode>);
