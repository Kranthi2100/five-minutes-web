import { useEffect, useState, type FormEvent } from 'react';
import { api, say, type NewToken, type Token } from './api.ts';
import { Btn, Fab, go, Pick, useLib } from './parts.tsx';

const when = (s: string) => new Date(s).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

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

function Tokens() {
  const { lib } = useLib(), by = `${lib.magazines.filter(m => m.active).map(m => m.settings.time).sort()[0] ?? '07:30'} ${lib.timezone} time`;
  const [list, setList] = useState<Token[]>([]), [made, setMade] = useState<NewToken>(), [days, setDays] = useState(90), [name, setName] = useState('Claude'), [note, setNote] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false), [asking, setAsking] = useState('');
  const load = () => api<Token[]>('GET', '/tokens').then(setList, e => setErr(say(e)));
  useEffect(() => { load(); }, []);
  const create = async (e: FormEvent) => { e.preventDefault(); setErr(''); setBusy(true); try { setMade(await api<NewToken>('POST', '/tokens', { name, days })); setNote(''); await load(); } catch (x) { setErr(say(x)); } setBusy(false); };
  const revoke = async (id: string) => { setAsking(''); setErr(''); try { await api('DELETE', `/tokens/${id}`); if (made?.id === id) setMade(undefined); await load(); } catch (x) { setErr(say(x)); } };
  const copy = async (text: string, what: string) => { try { await navigator.clipboard.writeText(text); setNote(`${what} copied`); } catch { setNote('Copying was blocked. Select the token and copy it by hand.'); } };
  const local = ['localhost', '127.0.0.1'].includes(location.hostname);
  return <>
    {made ? <div className="made"><h3>Your token is ready</h3><p>Copy it now. For your safety it is not shown again.</p><code>{made.token}</code>
      <Btn onClick={() => copy(message(made.token, by), 'Message')}>Copy message for Claude</Btn><Btn two onClick={() => copy(made.token, 'Token')}>Copy token only</Btn>
      <p role="status" className="meta">{note || 'The message includes the token and the steps Claude follows.'}</p>
      {local && <p className="meta">This app is running on your computer, so only Claude Code on this computer can reach it for now.</p>}
      <button className="link" onClick={() => setMade(undefined)}>Done, hide it</button></div>
      : <form onSubmit={create}><label className="lab" htmlFor="tn">Name</label><input id="tn" type="text" maxLength={60} required value={name} onChange={e => setName(e.target.value)} />
        <Pick label="Stops working after" value={days} options={[[30, '30 days'], [90, '90 days'], [365, '1 year']]} onPick={setDays} />
        <Btn type="submit" disabled={busy}>Create token</Btn></form>}
    {err && <p role="alert" className="error">{err}</p>}
    {list.map(t => <div className="tok" key={t.id}><span><b>{t.name}</b><span className="meta">Ends in {t.hint}. {t.lastUsedAt ? `Last used ${when(t.lastUsedAt)}` : 'Never used'}. Expires {when(t.expiresAt)}.</span></span>
      {asking === t.id ? <button className="mini danger" onClick={() => revoke(t.id)}>Confirm</button> : <button className="mini" onClick={() => setAsking(t.id)}>Revoke</button>}</div>)}
  </>;
}

export const Claude = ({ username, onSignOut }: { username: string; onSignOut: () => void }) => <><div className="view editor"><p className="eye">Your writer</p><h1>Connect Claude</h1>
  <p>A token lets Claude read your magazines, plan, requests, feedback and lesson titles. It can add issues, suggest lessons for days you haven’t planned, and answer your requests.</p><p className="meta">It cannot change or delete your issues, undo your own plans, or open your account.</p><Tokens />
  <div className="head"><h2>Account</h2></div><p>Signed in as {username}</p><Btn two onClick={onSignOut}>Sign out</Btn></div><Fab at="l" label="Back to magazines" onClick={() => go('magazines')}>←</Fab></>;
