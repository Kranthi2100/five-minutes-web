export type Kind = 'lesson' | 'fact' | 'question' | 'code' | 'quote' | 'word';
export type Head = { kind: Kind; topic: string; title: string; minutes: number; read: boolean };
export type Lesson = Head & { body: string; quote: string; code: string; question: string; answer: string; takeaways: string[]; sections: { heading: string; body: string; quote: string }[] };
export type Look = { template?: string; turn?: string; textSize?: number };
export type Summary = { id: string; magazine: string; date: string; number: number; title: string; length: string; draft: boolean; look: Look; feel: string | null; feedback: string; saved: boolean; inks: number; art: number; covers: string[]; lessons: Head[] };
export type Issue = Omit<Summary, 'lessons'> & { lessons: Lesson[] };
/** How lessons are written. A topic holds only what differs from its magazine. */
export type Writing = Pick<Settings, 'voice' | 'layout' | 'level' | 'language' | 'quotes' | 'code' | 'takeaways' | 'check'>;
export type Topic = { name: string; goal: string; count: number; days?: number[]; time?: string } & Partial<Writing>;
export type Me = { username: string; owner: boolean };
export type Settings = {
  template: string; inks: number; artStyle: string; font: string; cover: string; coverLines: boolean; largeNumber: boolean;
  length: string; split: boolean; turn: string; textSize: number;
  categories: Topic[]; voice: string; layout: string; quotes: boolean; code: boolean; takeaways: boolean; check: boolean; level: string; notes: string;
  days: number[]; time: string; recap: boolean; review: boolean; language: string; follow: boolean;
};
export type Group = 'style' | 'turn' | 'length' | 'voice' | 'textSize' | 'level' | 'language';
/** Settings shared by every magazine that has not changed them. */
export type Usual = Pick<Settings, 'template' | 'font' | 'cover' | 'turn' | 'length' | 'voice' | 'textSize' | 'level' | 'language'>;
export type Magazine = { id: string; name: string; active: boolean; catalog: string | null; settings: Settings };
export type PlanLesson = { title: string; category: string; voice?: string; layout?: string; notes: string };
export type Plan = { id: string; magazine: string; date: string; status: 'planned' | 'skipped'; byOwner: boolean; data: { lessons: PlanLesson[]; length?: string; template?: string } };
export type Goal = { title: string; start: string; days: number; paused: boolean };
export type Lib = { timezone: string; goal: Goal | null; today: string; backedUp: string | null; usual: Usual; arriving: { id: string; magazine: string; date: string; title: string; arrives: string; covers: string[] }[]; magazines: Magazine[]; issues: Summary[]; plans: Plan[]; requests: { id: string; text: string; reply: string | null; done: boolean }[]; ai: Ai };
/** The app's own AI. Money is in millionths of a dollar. `due` is what it should write now. */
export type Ai = { on: boolean; writer: 'app' | 'own'; credit: number; used: number; due: { name: string; topics: string[] }[] };
export type Ask = { kind: 'ask'; id: string; label: string; options: string[]; free: boolean };
export type Did = { kind: 'issue' | 'plan' | 'magazine' | 'made' | 'series'; id: string; label: string } | Ask;
export type Said = { id: string; role: 'user' | 'assistant'; text: string; did: Did[] };
export type Token = { id: string; name: string; hint: string; createdAt: string; expiresAt: string; lastUsedAt: string | null };
export type NewToken = { id: string; name: string; token: string; expiresAt: string };

export const say = (e: unknown) => e instanceof Error ? e.message : 'Something went wrong';
export class ApiError extends Error { status: number; constructor(status: number, message: string) { super(message); this.status = status; } }

/** Tells the server about a problem in the browser, so the owner can see it. Quiet, and never more than a few. */
const told = new Set<string>();
export function report(at: string, message: string) {
  const line = String(message).slice(0, 300);
  if (!line || told.size >= 5 || told.has(line)) return;
  told.add(line);
  api('POST', '/errors', { at: at.slice(0, 80) || 'app', message: line, agent: navigator.userAgent.slice(0, 160) }).catch(() => {});
}

export async function api<T = void>(method: string, path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/v1${path}`, { method, credentials: 'same-origin', ...(body !== undefined && { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }) });
  } catch { throw new ApiError(0, 'Can’t reach the server. Check that it is running.'); }
  const data = await res.json().catch(() => undefined);
  if (res.ok) return data as T;
  if (res.status === 401 && path !== '/session' && path !== '/me') dispatchEvent(new Event('signed-out'));
  throw new ApiError(res.status, data?.message ?? 'The server isn’t responding. Try again shortly.');
}
