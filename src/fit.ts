import type { Issue, Lesson, Settings } from './api.ts';

/** A piece of a page: heading, paragraph, key point or code. `cont` marks one carried over from the page before. */
export type Block = { k: 'h' | 'p' | 'li' | 'code'; t: string; o: number; n?: number; cont?: boolean; drop?: boolean };
/** One screen. `o` grows through a lesson, so a reader keeps their place when the pages are laid out again. */
export type Page = { k: 'story' | 'text' | 'keys' | 'code' | 'quote' | 'check' | 'bite' | 'all' | 'end'; l: number; o: number; t?: string; blocks?: Block[] };
export type Size = { w: number; h: number; n: number };

const TAG = { h: 'h2', p: 'p', li: 'p', code: 'pre' } as const;
export const blockClass = (b: Block) => [b.k === 'li' ? 'point' : b.k === 'code' ? 'src' : '', b.cont ? 'cont' : '', b.drop ? 'drop' : ''].filter(Boolean).join(' ');
export const blockTag = (b: Block) => TAG[b.k];

/** The first sentence, when it is short enough to stand under the title. */
export function lede(body: string): [string, string] {
  const first = body.split(/\n{2,}/)[0]!;
  if (first.length <= 170) return [first, body.slice(first.length).trim()];
  const m = /^[^\n]{30,170}?[.!?]["”’)]?(?=\s+["“‘(]?\p{Lu})/u.exec(first);
  return m ? [m[0], body.slice(m[0].length).trim()] : ['', body];
}

/** Fills pages with as much as fits, preferring to break after a sentence. `tall` measures a page in the real layout. */
function pour(blocks: Block[], room: number, tall: (b: Block[]) => number): Block[][] {
  const pages: Block[][] = [], queue = [...blocks];
  let cur: Block[] = [];
  while (queue.length) {
    const b = queue.shift()!;
    if (tall([...cur, b]) <= room) { cur.push(b); continue; }
    const parts = b.k === 'h' ? [] : b.t.split(b.k === 'code' ? /(?<=\n)/ : /(?<=\s)/), cut = (n: number) => ({ ...b, t: parts.slice(0, n).join('').trimEnd() });
    let lo = 0, hi = parts.length - 1;
    while (lo < hi) { const mid = Math.ceil((lo + hi) / 2); if (tall([...cur, cut(mid)]) <= room) lo = mid; else hi = mid - 1; }
    if (b.k !== 'code') {
      for (let i = lo; i > lo * .5; i--) if (/[.!?]["”’)]?\s*$/.test(parts[i - 1]!)) { lo = i; break; }
      if (cur.length && lo < 8) lo = 0;
    }
    if (lo > 0) {
      const head = parts.slice(0, lo).join('');
      cur.push(cut(lo));
      queue.unshift({ ...b, t: b.t.slice(head.length), o: b.o + head.length, cont: true, drop: false });
    } else if (cur.length) {
      queue.unshift(b);
      if (cur.length > 1 && cur.at(-1)!.k === 'h') queue.unshift(cur.pop()!);
    } else cur.push(b); // Nothing smaller to break into: this one page can scroll.
    pages.push(cur); cur = [];
  }
  if (cur.length) pages.push(cur);
  return pages;
}

const paras = (t: string, o: number): Block[] => { let at = o; return t.split(/\n{2,}/).map(p => { const b: Block = { k: 'p', t: p, o: at }; at += p.length + 2; return b; }).filter(b => b.t.trim()); };

/** Lays an issue out for one screen size, style and text size. */
export function paginate(x: Issue, look: Settings, size: Size): Page[] {
  const end: Page = { k: 'end', l: -1, o: 0 };
  if (!look.split) return [{ k: 'all', l: 0, o: 0 }, end];
  if (x.length === 'bites') return [...x.lessons.map((_, l): Page => ({ k: 'bite', l, o: 0 })), end];

  // A hidden page with the same styles as the real one. Text goes in as text, never as HTML.
  const page = document.createElement('div'), scr = document.createElement('div'), flow = document.createElement('div');
  page.className = `page t-${look.template} f-${look.font}`; page.ariaHidden = 'true';
  page.style.cssText = `visibility:hidden;pointer-events:none;width:${size.w}px;height:${size.h}px;right:auto;bottom:auto;z-index:-1`; page.style.setProperty('--size', `${look.textSize}px`);
  flow.className = 'flow'; scr.append(flow); page.append(scr); (document.querySelector('.app') ?? document.body).append(page);
  const fill = (k: 'text' | 'keys' | 'code', blocks: Block[]) => {
    scr.className = `scr k-${k}`;
    const css = getComputedStyle(scr), room = scr.clientHeight - parseFloat(css.paddingTop) - parseFloat(css.paddingBottom);
    return pour(blocks, room, list => {
      const eye = document.createElement('p'); eye.className = 'eye dim'; eye.textContent = 'A';
      flow.replaceChildren(eye, ...list.map(b => { const e = document.createElement(blockTag(b)); e.className = blockClass(b); if (b.n) e.dataset.n = String(b.n); e.textContent = b.t; return e; }));
      return flow.offsetHeight;
    }).map((b): Omit<Page, 'l'> => ({ k, o: b[0]!.o, blocks: b }));
  };
  const lesson = (y: Lesson): Omit<Page, 'l'>[] => {
    const [lead, rest] = lede(y.body), out: Omit<Page, 'l'>[] = [{ k: 'story', o: 0, t: lead }];
    let o = 1;
    const add = (k: 'text' | 'keys' | 'code', blocks: Block[]) => { if (!blocks.length) return; out.push(...fill(k, blocks)); o = blocks.at(-1)!.o + blocks.at(-1)!.t.length + 1; };
    const quote = (t: string) => { if (t) out.push({ k: 'quote', o: o++, t }); };
    const body = paras(rest, o); if (body[0]) body[0].drop = true;
    add('text', body); quote(y.quote);
    if (y.code) add('code', [{ k: 'code', t: y.code, o }]);
    for (const s of y.sections) { add('text', [{ k: 'h', t: s.heading, o }, ...paras(s.body, o + s.heading.length)]); quote(s.quote); }
    let at = o; add('keys', y.takeaways.map((t, i) => { const b: Block = { k: 'li', t, o: at, n: i + 1 }; at += t.length + 1; return b; }));
    if (y.question) out.push({ k: 'check', o: o++ });
    return out;
  };
  try { return [...x.lessons.flatMap((y, l) => lesson(y).map((g): Page => ({ ...g, l }))), end]; } finally { page.remove(); }
}

/** The page holding a place in the issue, after pages have been laid out again. */
export function find(pages: Page[], at: { l: number; o: number }) {
  if (at.l < 0) return pages.length - 1;
  const n = pages.findLastIndex(g => g.l === at.l && g.o <= at.o);
  return n < 0 ? 0 : n;
}
