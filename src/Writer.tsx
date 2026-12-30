import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { api, say, type NewToken, type Token } from './api.ts';
import { Btn, Fab, go, longDay, Pick, useLib } from './parts.tsx';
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
  return <><h1>Connect your AI</h1><p>It needs a key to read your choices and send issues.</p>
    <ol className="hows"><li className="big"><Glyph name="key" /><b>1 Create your key</b>
      {made ? <div className="full"><Btn className="pill wide" onClick={() => copy(message(made.token, `${time} ${lib.timezone} time`), 'Message')}>Copy message</Btn><p role="status">{note}</p>
        <details><summary>Show the key</summary><code>{made.token}</code><button className="link" onClick={() => copy(made.token, 'Key')}>Copy key only</button></details><p className="meta">Copy it before you leave this screen. For your safety it is not shown again.</p></div>
        : <form className="full" onSubmit={create}><Btn type="submit" className="pill wide" disabled={busy}>Create and copy message</Btn>
          <details><summary>Name and expiry</summary><label className="lab" htmlFor="tn">Name</label><input id="tn" type="text" maxLength={60} value={name} onChange={e => setName(e.target.value)} /><Pick label="Stops working after" value={days} options={[[30, '30 days'], [90, '90 days'], [365, '1 year']]} onPick={setDays} /></details></form>}</li>
      <li><Glyph name="paste" /><span><b>2 Paste the message into your AI</b><span className="meta">Use any AI assistant that can open web addresses and run on a schedule. The message holds your key and the steps to follow.</span></span></li>
      <li><Glyph name="clock" /><span><b>3 Ask your AI to run it every day before {time}</b><span className="meta">No run, no new issue.</span></span></li></ol>
    {(err || failed) && <p role="alert" className="error">{err || failed}</p>}
    {local && <p className="meta">This app is running on your computer, so only an AI on this computer can reach it for now.</p>}
    {!local && <details className="more"><summary>Does your AI say the address is blocked?</summary><p>Some AI apps only open websites you allow. In its settings, add <b>{location.hostname}</b> to the allowed websites, then start a new chat and paste the message again.</p></details>}
    <details className="more"><summary>What can my AI see and do?</summary><div className="cans"><div><h3>Your AI can</h3><ul><li>Read your topics, plan, requests, feedback and lesson titles</li><li>Add issues, answer requests and suggest lessons</li></ul></div><div><h3>Your AI cannot</h3><ul><li>Change or delete your issues</li><li>Open your account</li></ul></div></div></details>
    <p className="wait" role="status"><i className={made && !used ? 'live' : ''} />{used ? 'Your AI is connected' : made ? 'Waiting for your AI to connect' : 'Create your key to begin'}</p></>;
}

function Keys({ list, load }: { list: Token[]; load: () => Promise<void> }) {
  const [asking, setAsking] = useState(''), [err, setErr] = useState('');
  const revoke = async (id: string) => { setAsking(''); setErr(''); try { await api('DELETE', `/tokens/${id}`); await load(); } catch (x) { setErr(say(x)); } };
  return <>{list.map(t => <div className="tok" key={t.id}><span><b>{t.name}</b><span className="meta">Ends in {t.hint}. {t.lastUsedAt ? `Last used ${when(t.lastUsedAt)}` : 'Never used'}. Expires {when(t.expiresAt)}.</span></span>
    {asking === t.id ? <button className="mini danger" onClick={() => revoke(t.id)}>Confirm</button> : <button className="mini" onClick={() => setAsking(t.id)}>Stop access</button>}</div>)}{err && <p role="alert" className="error">{err}</p>}</>;
}

export function Writer() {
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
