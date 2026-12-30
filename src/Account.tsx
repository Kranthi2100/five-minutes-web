import { useCallback, useEffect, useState } from 'react';
import { api, say, type Me } from './api.ts';
import { when } from './Writer.tsx';
import { Btn, Fab, go, plural, useLib } from './parts.tsx';
import { Glyph } from './glyphs.tsx';
import { Info } from './Setup.tsx';
import { Credit, dollars } from './Chat.tsx';

type Use = { used: number; issues: number; chats: number };
type People = { people: (Use & { id: string; username: string; joinedAt: string; me: boolean; credit: number; writer: 'app' | 'own'; stopped?: Record<string, number> })[]; total: Use & { gone: number; month: number }; invites: { id: string; hint: string; expiresAt: string }[] };

const KINDS: Record<string, string> = { child_abuse: 'child abuse', sexual: 'sexual', weapons: 'weapons', drugs: 'drugs', cybercrime: 'hacking', fraud: 'fraud', violence: 'violence', extremism: 'extremism', hate: 'hate', bypass: 'getting around the rules', other: 'other' };
const stoppedText = (s: Record<string, number> = {}) => { const l = Object.entries(s), n = l.reduce((a, [, c]) => a + c, 0); return n ? `${n} stopped in 30 days: ${l.map(([k]) => KINDS[k] ?? k).join(', ')}` : ''; };

export function Account({ me, onSignOut }: { me: Me; onSignOut: () => void }) {
  const { lib, reload } = useLib(), [file, setFile] = useState<File>(), [note, setNote] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const run = async (f: () => Promise<void>) => { setBusy(true); setErr(''); setNote(''); try { await f(); } catch (e) { setErr(say(e)); } setBusy(false); };
  const make = () => run(async () => { const b = await api<{ day: string }>('POST', '/backup'); setFile(new File([JSON.stringify(b)], `five-minutes-${b.day}.json`, { type: 'application/json' })); reload(); });
  // Phones get their own share sheet, which can save to Files. Computers get a normal download.
  const keep = () => run(async () => {
    const f = file!;
    if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); } catch (e) { if ((e as Error).name === 'AbortError') return; throw e; } }
    else { const a = document.createElement('a'), url = URL.createObjectURL(f); a.href = url; a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 10_000); }
    setNote('Keep this file somewhere safe, such as iCloud Drive.');
  });
  const bring = (f?: File) => f && run(async () => {
    if (f.size > 12 * 1024 * 1024) throw new Error('This file is too large to be a backup');
    let data: unknown;
    try { data = JSON.parse(await f.text()); } catch { throw new Error('This is not a Five Minutes backup'); }
    const r = await api<{ added: number; already: number }>('POST', '/restore', data);
    reload(); setNote(r.added ? `${plural(r.added, 'issue')} brought back.` : 'Everything in this backup is already here.');
  });
  return <><div className="view editor titled"><h1>Account</h1><p className="meta">Signed in as {me.username}{me.owner && ', the admin'}</p>
    <div className="rows"><button className="set pic1" disabled={busy} onClick={file ? keep : make}><Glyph name="backup" /><span><b>{file ? 'Save the backup file' : 'Back up my library'}</b><small>{file ? file.name : lib.backedUp ? `Last backup ${when(lib.backedUp)}` : 'You have no backup yet'}</small></span><span aria-hidden="true">{file ? '↓' : '→'}</span></button>
      <label className="set pic1 pickfile"><Glyph name="restore" /><span><b>Bring back a backup</b><small>Adds what is missing. Nothing is replaced.</small></span><span aria-hidden="true">→</span><input type="file" accept=".json,application/json" disabled={busy} onChange={e => { bring(e.target.files?.[0]); e.target.value = ''; }} /></label>
      {me.owner && <button className="set pic1" onClick={() => go('people')}><Glyph name="people" /><span><b>People and AI use</b><small>Invite others and see what the AI costs</small></span><span aria-hidden="true">→</span></button>}</div>
    <p role="status" className="meta">{note}</p>{err && <p role="alert" className="error">{err}</p>}
    <Info>A backup holds your magazines, issues, progress and plans. It never holds your password or your AI’s key.</Info>
    <Btn two className="pill wide" onClick={onSignOut}>Sign out</Btn></div><Fab at="l" label="Back to Studio" onClick={() => go('studio')}>←</Fab></>;
}

type Problem = { id: string; at: string; message: string; agent: string; createdAt: string; username: string | null };

export function PeoplePage() {
  const { lib } = useLib(), [data, setData] = useState<People>(), [bugs, setBugs] = useState<Problem[]>(), [link, setLink] = useState(''), [note, setNote] = useState(''), [err, setErr] = useState(''), [ask, setAsk] = useState<People['people'][0]>();
  const load = useCallback(() => Promise.all([api<People>('GET', '/people').then(setData), api<Problem[]>('GET', '/errors').then(setBugs)]).catch(e => setErr(say(e))), []);
  useEffect(() => { load(); }, [load]);
  const run = async (f: () => Promise<unknown>) => { setErr(''); try { await f(); await load(); } catch (e) { setErr(say(e)); } };
  const share = async () => { try { if (matchMedia('(pointer: coarse)').matches && navigator.share) await navigator.share({ title: 'Five Minutes', url: link }); else { await navigator.clipboard.writeText(link); setNote('Link copied.'); } } catch (e) { if ((e as Error).name !== 'AbortError') setNote('Press and hold the link to copy it.'); } };
  return <><div className="view editor titled"><h1>People and AI use</h1><p className="meta">Only you, the admin, can open this page and invite others.</p>
    {data && <section className="total"><span className="eye">AI used by everyone</span><h2>{dollars(data.total.used, true)}</h2><p>{plural(data.total.issues, 'issue')} written and {plural(data.total.chats, 'chat answer')}. {dollars(data.total.month, true)} in the last 30 days.</p>
      <p className="meta">{lib.ai.on ? `If everyone used all their credit, it would come to ${dollars(data.people.reduce((n, p) => n + p.credit, 0) + data.total.gone, true)}.` : 'The app’s own AI is off. Add ANTHROPIC_API_KEY to the server to turn it on.'}{data.total.gone > 0 && ` ${dollars(data.total.gone, true)} was used by people who have left.`}</p></section>}
    {link ? <div className="made"><h3>Your invite link</h3><p>It works once, for 7 days. The person gets their own library{lib.ai.on && ' and $5 of AI, paid by you'}. Send it only to them.</p><code>{link}</code><Btn className="pill wide" onClick={share}>Send the link</Btn><p className="meta" role="status">{note || 'It is not shown again after you leave this page.'}</p></div>
      : <Btn className="pill wide" onClick={() => run(async () => setLink(`${location.origin}/#join/${(await api<{ code: string }>('POST', '/invites')).code}`))}>Create an invite link</Btn>}
    {err && <p role="alert" className="error">{err}</p>}
    {!!data?.people.length && <><div className="head"><h2>Members</h2></div><div className="rows">{data.people.map(p => <div className="member" key={p.id}><div className="bar low"><span><b>{p.username}{p.me && ' (you)'}</b><small>{plural(p.issues, 'issue')}, {plural(p.chats, 'chat answer')}{p.writer === 'own' && '. Uses their own AI'}</small>{stoppedText(p.stopped) && <small className="stopped">{stoppedText(p.stopped)}</small>}</span>{!p.me && <button className="mini" onClick={() => setAsk(p)}>Remove</button>}</div><Credit used={p.used} credit={p.credit} label={`Joined ${when(p.joinedAt)}`} /></div>)}</div></>}
    {!!data?.invites.length && <><div className="head"><h2>Open invites</h2></div><div className="rows">{data.invites.map(i => <div className="set" key={i.id}><span><b>Link ending in {i.hint}</b><small>Expires {when(i.expiresAt)}</small></span><button className="mini" onClick={() => run(async () => { await api('DELETE', `/invites/${i.id}`); if (link.endsWith(i.hint)) setLink(''); })}>Cancel</button></div>)}</div></>}
    {!!bugs?.length && <><div className="head"><h2>Problems</h2><button className="link" onClick={() => run(() => api('DELETE', '/errors'))}>Clear</button></div>
      <p className="meta">The last {bugs.length} problems people hit in the app. Send these to whoever builds it.</p>
      <div className="rows">{bugs.map(b => <div className="bug" key={b.id}><b>{b.message}</b><small>{b.username ?? 'someone'} · {b.at || 'app'} · {when(b.createdAt)}</small></div>)}</div></>}
    <Info>You run the server, so you can remove people, and you could read what is in the database. This page shows how much AI they use and what kind of messages were stopped, never what they ask. Tell them that before they join.</Info></div>
    <Fab at="l" label="Back" onClick={() => go('account')}>←</Fab>
    {ask && <dialog ref={d => { if (d && !d.open) d.showModal(); }} onClose={() => setAsk(undefined)}><h2>Remove {ask.username}?</h2><p>Their account and whole library are deleted for good. Ask them to make a backup first.</p><Btn onClick={() => { const p = ask; setAsk(undefined); run(() => api('DELETE', `/people/${p.id}`)); }}>Remove for good</Btn><Btn two onClick={() => setAsk(undefined)}>Cancel</Btn></dialog>}</>;
}
