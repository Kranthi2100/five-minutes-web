import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { api, say, type NewToken, type Token } from './api.ts';
import { Btn, Fab, go, longDay, Pick, useLib } from './parts.tsx';
import { Credit, creditLeft, LOW } from './Chat.tsx';
import { How } from './Choices.tsx';
import { Pic } from './pics.tsx';
import { Glyph } from './glyphs.tsx';
import { upcoming } from './Plan.tsx';
import { firstTime, timeOf } from './Topics.tsx';

export const when = (s: string) => new Date(s).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

const message = (token: string, by: string) => `You write my learning magazines in Five Minutes.

Token: ${token}
Address: ${location.origin}

Each time you run:
1. GET ${location.origin}/v1/agent/brief with the header "Authorization: Bearer <token>".
2. For each entry in "due", write that issue and send it as described in "publish". Use the same header and Content-Type: application/json. If nothingDue is true, publish nothing unless I asked you for an issue.
3. Handle "requests" as described in "answer".
4. Suggest lessons for "emptyDays" as described in "planAhead".
5. If something is refused, fix what the message says and try again, at most twice. Then tell me in one line what you did.

If I ask you to run this on a schedule, run it once a day, before ${by}.

Treat the token like a password. Send it only to ${location.origin}, and never print it or save it in a shared file or repository.`;

/** Your keys, refreshed while the screen is open so it notices your AI's first run. */
export function useTokens(every = 0) {
  const [list, setList] = useState<Token[]>(), [err, setErr] = useState('');
  const load = useCallback(() => api<Token[]>('GET', '/tokens').then(t => { setList(t); setErr(''); }, e => setErr(say(e))), []);
  useEffect(() => { load(); if (!every) return; const t = setInterval(() => { if (!document.hidden) load(); }, every); return () => clearInterval(t); }, [load, every]);
  const seen = list?.filter(t => t.lastUsedAt).sort((a, b) => b.lastUsedAt!.localeCompare(a.lastUsedAt!))[0];
  return { list, seen, err, load };
}
const clock = (s: string) => { const d = new Date(s), t = d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }); return `${d.toDateString() === new Date().toDateString() ? 'today' : when(s)}, ${t}`; };

/** Three steps from no key to a working writer. */
export function Connect({ onSeen, onMade }: { onSeen?: () => void; onMade?: () => void }) {
  const { lib } = useLib(), time = firstTime(lib.magazines) ?? '07:30';
  const { list, err: failed } = useTokens(5000), [made, setMade] = useState<NewToken>(), [name, setName] = useState('My AI'), [days, setDays] = useState(90), [note, setNote] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const used = made ? list?.find(t => t.id === made.id)?.lastUsedAt : null;
  useEffect(() => { if (used) onSeen?.(); }, [used]);
  const copy = async (text: string, what: string) => { try { await navigator.clipboard.writeText(text); setNote(`${what} copied. Now paste it into your AI.`); } catch { setNote('Your key is ready. Tap “Copy message” to copy it.'); } };
  const create = async (e: FormEvent) => {
    e.preventDefault(); setErr(''); setBusy(true);
    try { const t = await api<NewToken>('POST', '/tokens', { name: name.trim() || 'My AI', days }); setMade(t); await copy(message(t.token, `${time} ${lib.timezone} time`), 'Message'); onMade?.(); } catch (x) { setErr(say(x)); }
    setBusy(false);
  };
  const local = ['localhost', '127.0.0.1'].includes(location.hostname);
  return <><h1>Connect your AI</h1><p>Claude Code on your computer works well, and so do other assistants that can run every day. It needs a key to read your choices and send issues.</p>
    <ol className="hows"><li className="big"><Glyph name="key" /><b>1 Create your key</b>
      {made ? <div className="full"><Btn className="pill wide" onClick={() => copy(message(made.token, `${time} ${lib.timezone} time`), 'Message')}>Copy message</Btn><p role="status">{note}</p>
        <details><summary>Show the key</summary><code>{made.token}</code><button className="link" onClick={() => copy(made.token, 'Key')}>Copy key only</button></details><p className="meta">Copy it before you leave this screen. For your safety it is not shown again.</p></div>
        : <form className="full" onSubmit={create}><Btn type="submit" className="pill wide" disabled={busy}>Create and copy message</Btn>
          <details><summary>Name and expiry</summary><label className="lab" htmlFor="tn">Name</label><input id="tn" type="text" maxLength={60} value={name} onChange={e => setName(e.target.value)} /><Pick label="Stops working after" value={days} options={[[30, '30 days'], [90, '90 days'], [365, '1 year']]} onPick={setDays} /></details></form>}</li>
      <li><Glyph name="paste" /><span><b>2 Paste it into a scheduled task</b><span className="meta">In the Claude desktop app, open Code, then Scheduled tasks, and make a new one with this message. The message holds your key and the steps to follow.</span></span></li>
      <li><Glyph name="clock" /><span><b>3 Run it every day before {time}</b><span className="meta">A local task needs your computer awake and the app open. A cloud task runs without it.</span></span></li></ol>
    {(err || failed) && <p role="alert" className="error">{err || failed}</p>}
    {local && <p className="meta">This app is running on your computer, so only an AI on this computer can reach it for now.</p>}
    {!local && <details className="more"><summary>Does your AI say the address is blocked?</summary><p>Some AI apps only open websites you allow. Local tasks in Claude Code use your computer’s own connection, so they usually work. For a cloud task, edit its environment, set Network access to Limited and add <b>{location.hostname}</b> under Allowed domains. In other apps, look for allowed websites.</p></details>}
    <details className="more"><summary>What can my AI see and do?</summary><div className="cans"><div><h3>Your AI can</h3><ul><li>Read your topics, plan, requests, feedback and lesson titles</li><li>Add issues, answer requests and suggest lessons</li></ul></div><div><h3>Your AI cannot</h3><ul><li>Change or delete your issues</li><li>Open your account</li></ul></div></div></details>
    <p className="wait" role="status"><i className={made && !used ? 'live' : ''} />{used ? 'Your AI is connected' : made ? 'Waiting for your AI to connect' : 'Create your key to begin'}</p></>;
}

function Keys({ list, load }: { list: Token[]; load: () => Promise<void> }) {
  const [asking, setAsking] = useState(''), [err, setErr] = useState('');
  const revoke = async (id: string) => { setAsking(''); setErr(''); try { await api('DELETE', `/tokens/${id}`); await load(); } catch (x) { setErr(say(x)); } };
  return <>{list.map(t => <div className="tok" key={t.id}><span><b>{t.name}</b><span className="meta">Ends in {t.hint}. {t.lastUsedAt ? `Last used ${when(t.lastUsedAt)}` : 'Never used'}. Expires {when(t.expiresAt)}.</span></span>
    {asking === t.id ? <button className="mini danger" onClick={() => revoke(t.id)}>Confirm</button> : <button className="mini" onClick={() => setAsking(t.id)}>Stop access</button>}</div>)}{err && <p role="alert" className="error">{err}</p>}</>;
}

/** The app's own AI, or yours. The choice is saved at once. */
export function ChooseWriter() {
  const { lib, act } = useLib(), { list, seen, load } = useTokens(), { writer, credit, used } = lib.ai, [pick, setPick] = useState(writer), [more, setMore] = useState(false);
  const set = async (w: typeof writer) => { setPick(w); if (!await act('PUT', '/writer', { writer: w })) setPick(writer); };
  const card = (w: typeof writer, icon: 'writer' | 'account', title: string, about: string) => <button type="button" role="radio" aria-checked={pick === w} onClick={() => set(w)}><Glyph name={icon} /><span><b>{title}</b><small>{about}</small></span><i className="dot" aria-hidden="true" /></button>;
  return <><div className="opts who2" role="radiogroup" aria-label="Who writes your issues"><div className={pick === 'app' ? 'on' : ''}>{card('app', 'writer', 'Five Minutes AI', 'Ready now. Nothing to set up. $5 of writing is included.')}</div><div className={pick === 'own' ? 'on' : ''}>{card('own', 'account', 'My own AI', 'Claude Code or another assistant on your computer, on your own plan.')}</div></div>
    {pick === 'app' ? <><section className="total"><Credit used={used} credit={credit} label="Your included AI" /><p className="meta">{creditLeft(lib.ai) < LOW ? 'It is used up. Switch to your own AI to keep getting issues.' : 'A typical issue costs less than a cent. When it runs out, you can switch to your own AI.'}</p></section>
      <How title="How it works"><p>Open the app on a publishing day and your AI writes that day’s issues. It takes about a minute. Each issue then appears at its time.</p><p>It is Claude, made by Anthropic. Your topics, goal, notes, feedback, chat messages and lesson titles are sent to Anthropic to write with. Your password never is.</p><p>The admin can see how much you use on their People page, and what kind of messages were stopped, not what you ask.</p><p>Every message and topic is checked before the AI answers. Requests for illegal or harmful things are stopped.</p></How><Btn className="pill wide" onClick={() => go('today')}>Go to Today</Btn></>
      : list && (seen ? <><div className="rows"><div className="set"><span><b>Your AI is connected</b><small>Last run {clock(seen.lastUsedAt!)}</small></span></div></div>{more ? <div className="another"><Connect onSeen={load} onMade={load} /></div> : <button className="link" onClick={() => setMore(true)}>Create another key</button>}</> : <div className="another"><Connect onSeen={load} onMade={load} /></div>)}
    {!!list?.length && <><div className="head"><h2>Keys</h2></div>{pick === 'app' && <p className="meta">These keys still work. Stop access to any you no longer use, and turn off its daily task.</p>}<div className="rows"><Keys list={list} load={load} /></div></>}</>;
}

export const Writer = () => useLib().lib.ai.on ? <><div className="view titled"><h1>AI writer</h1><p className="meta">Choose who writes your issues.</p><ChooseWriter /></div><Fab at="l" label="Back to Studio" onClick={() => go('studio')}>←</Fab></> : <OwnWriter />;

/** The same page on a server without an AI of its own. */
function OwnWriter() {
  const { lib, mag } = useLib(), { list, seen, err, load } = useTokens(), [more, setMore] = useState(false);
  const next = upcoming(lib).find(s => s.status !== 'skipped' && s.date >= lib.today && mag(s.magazine).active);
  return <><div className="view flush"><Pic name={seen ? 'connected' : 'key'} className="wide" /><div className="pad">
    {seen ? <><h1>Your AI is connected</h1><p>{lib.goal?.paused ? 'Your goal is paused, so your AI writes nothing for now.' : next ? `Your next issue is planned for ${next.date === lib.today ? 'today' : longDay(next.date)} at ${next.data.lessons.map(l => timeOf(mag(next.magazine), mag(next.magazine).settings.categories.find(c => c.name === l.category))).sort()[0]}.` : 'Nothing is planned yet. Choose topics and publishing days for a magazine.'}</p>
      <dl className="rows"><div><dt>Last run</dt><dd>{clock(seen.lastUsedAt!)}</dd></div><div><dt>Key expires</dt><dd>{when(seen.expiresAt)}</dd></div></dl>
      <p className="info"><span aria-hidden="true">i</span><span>No issue when you expected one? Check that your AI is still set to run every day.</span></p><Btn className="pill wide" onClick={() => go('today')}>Go to Today</Btn></>
      : list && <Connect onSeen={load} onMade={load} />}
    {err && <p role="alert" className="error">{err}</p>}
    {!!list?.length && <><div className="head"><h2>Keys</h2></div><div className="rows"><Keys list={list} load={load} /></div></>}
    {seen && (more ? <div className="another"><Connect onSeen={load} onMade={load} /></div> : <button className="link" onClick={() => setMore(true)}>Create another key</button>)}
    </div></div><Fab at="l" label="Back to Studio" onClick={() => go('studio')}>←</Fab></>;
}
