import type { ReactNode } from 'react';
import type { Issue, Settings } from './api.ts';
import { Art, sampleLook, vars } from './parts.tsx';
import { sampleIssue } from './Reader.tsx';

/** The same lesson, "Why bread rises", told in every way the app offers. People choose by reading, not by guessing. */
const VOICE: Record<string, string> = {
  tutor: 'Yeast eats the sugar in flour and gives off gas. The dough traps it in tiny pockets. More gas, softer bread.',
  eli5: 'Imagine thousands of tiny balloons inside the dough. Little helpers called yeast eat sugar and puff air into them. The balloons grow, so the bread grows too.',
  mentor: 'Watch the dough, not the clock. A cold kitchen slows the yeast, and rushing is how most loaves go flat. Wait until it has doubled, then bake.',
  storyteller: 'One old story starts in Egypt, with a bowl of dough forgotten overnight. By morning it had doubled. Wild yeast had moved in, and bread was never the same.',
  socratic: 'Flour and water make a flat cracker. What changes when you add yeast? It gives off gas. And if the dough is stretchy, where can that gas go?',
};
const LEVEL: Record<string, string> = {
  beginner: 'Yeast is a tiny living thing. It eats sugar and makes gas. That gas lifts the dough.',
  intermediate: 'Yeast ferments sugar into carbon dioxide. Gluten holds the gas in, so kneading matters as much as yeast.',
  advanced: 'Amylase turns starch into maltose, which the yeast ferments. A longer, cooler proof builds more acid and flavour.',
};
const LANGUAGE: Record<string, string> = { English: 'Bread rises because yeast makes gas.', Spanish: 'El pan sube porque la levadura produce gas.', French: 'Le pain lève parce que la levure produit du gaz.', German: 'Brot geht auf, weil Hefe Gas bildet.' };
const LAYOUT: Record<string, ReactNode> = {
  tutorial: <ol><li>Yeast eats the sugar in flour.</li><li>It gives off gas.</li><li>The dough traps the gas and rises.</li></ol>,
  'deep dive': <p>Kneading links two proteins in flour into gluten, a stretchy net. The net is what holds the gas. That is why strong flour, which has more protein, rises higher.</p>,
  flashcard: <><p><b>What makes bread rise?</b></p><p className="ans">Gas from yeast, trapped in the dough.</p></>,
  quiz: <><p><b>Which one makes bread rise?</b></p><p>A. Salt</p><p>B. Yeast</p><p>C. Oil</p></>,
  lab: <p><b>Try it.</b> Stir yeast and sugar into warm water. Wait ten minutes. What do you see on top?</p>,
  'case study': <p><b>One dough, two kitchens.</b> In the cold one it took three hours to double. In the warm one it took one. Same recipe, different speed.</p>,
  recap: <ul className="ticks"><li>Yeast makes the gas</li><li>Gluten holds it in</li><li>The oven sets the shape</li></ul>,
};
const Page = ({ children, eye = 'Example' }: { children: ReactNode; eye?: string }) => <div className="ex"><span className="eye">{eye}</span><strong>Why bread rises</strong>{children}</div>;

const LINES = [70, 90, 82, 88, 60];
/** How many pages one lesson takes. */
const Pages = ({ n, small }: { n: number; small?: boolean }) => <div className="leaves" aria-hidden="true">{Array.from({ length: n }, (_, i) => <span key={i} className={small ? 'four' : ''}>{small ? [0, 1, 2, 3].map(j => <i key={j} />) : <>{i === 0 && <em />}{LINES.map((w, j) => <i key={j} style={{ width: `${w}%` }} />)}</>}</span>)}</div>;
const LENGTH: Record<string, ReactNode> = {
  bites: <div className="ex"><Pages n={1} small /><p>All your lessons are tiny cards on one page. Under 40 words each.</p></div>,
  short: <div className="ex"><Pages n={3} /><p>A few pages for each lesson. 100 to 150 words.</p></div>,
  long: <div className="ex"><Pages n={6} /><p>One lesson fills several pages, with its own parts.</p></div>,
};
/** A tiny page that turns over and over in the chosen way. */
export const TurnDemo = ({ kind, inks }: { kind: string; inks: number }) => {
  const leaf = (at: string, n: number) => <b className={at}><Art x={{ art: n * 3 }} look={{ inks, artStyle: 'risograph' }} lesson={n} /><i /><i /><i /></b>;
  return <span className={`demo d-${kind}`} aria-hidden="true">{leaf('two', 1)}{kind === 'flipboard' ? <>{leaf('up1', 0)}{leaf('dn1', 0)}{leaf('up2', 1)}</> : leaf('one', 0)}</span>;
};
/** A real page in one style. */
export const StylePage = ({ kind, inks }: { kind: string; inks: number }) => { const o = { ...sampleLook(kind), inks }; return <span className={`mini-page t-${kind} f-${o.font}`} style={vars(inks)} aria-hidden="true"><Art x={{ art: 2 }} look={o} /><b>Clear the desk</b><span>Keep only the facts that still matter.</span></span>; };
const StyleDemo = ({ kind, s }: { kind: string; s: Settings }) => { const o = { ...sampleLook(kind), inks: s.inks }; return <span className={`mini-page t-${kind} f-${o.font}`} style={vars(o.inks)}><Art x={{ art: 2 }} look={o} /><b>Why bread rises</b><span>Yeast eats sugar and gives off gas.</span></span>; };

export const Example = ({ kind, value, s }: { kind: string; value: string; s: Settings }) =>
  kind === 'voice' ? <Page><p>{VOICE[value]}</p></Page> : kind === 'layout' ? <Page>{LAYOUT[value]}</Page> : kind === 'level' ? <Page><p>{LEVEL[value]}</p></Page>
    : kind === 'language' ? <div className="ex"><span className="eye">Example</span><p>{LANGUAGE[value]}</p></div> : kind === 'length' ? <>{LENGTH[value]}</> : kind === 'turn' ? <div className="ex"><TurnDemo kind={value} inks={s.inks} /></div> : <div className="six one"><StyleDemo kind={value} s={s} /></div>;

/** The extras a lesson can have, shown as they are switched on and off. */
export const ExtrasExample = ({ s }: { s: Pick<Settings, 'quotes' | 'code' | 'takeaways' | 'check'> }) => <Page eye="Example lesson"><p>Yeast eats the sugar in flour and gives off gas.</p>
  {s.quotes && <p className="xq">“Watch the dough, not the clock.”</p>}{s.code && <pre>rise = yeast + warmth + time</pre>}{s.takeaways && <ul className="ticks"><li>Yeast makes gas</li><li>Dough traps it</li></ul>}{s.check && <p className="xc"><b>Quick check</b> What makes the gas?</p>}</Page>;

const blank = sampleIssue('short').lessons[0]!;
const one = (topic: string, title: string, body: string, quote: string, takeaways: string[], question: string, answer: string) => ({ ...blank, topic, title, body, quote, takeaways, question, answer });
/** A first taste of each starter magazine, ready before any AI is connected. */
const TASTE: Record<string, Pick<Issue, 'title' | 'length' | 'lessons'>> = {
  'science-shorts': { title: 'Why the sky is blue', length: 'short', lessons: [one('Science', 'Why the sky is blue', 'Sunlight looks white, but it is every colour mixed together.\n\nAir scatters blue light far more than red. So when you look up, blue reaches your eyes from every direction. At sunset the light crosses much more air. Most of the blue is scattered away before it gets to you, and the reds are left.', 'You are looking at scattered sunlight.', ['Sunlight holds every colour.', 'Air scatters blue the most.'], 'Why are sunsets red?', 'The light crosses more air, so most of the blue is scattered away first.')] },
  'history-bites': { title: 'The great molasses flood', length: 'short', lessons: [one('History', 'The great molasses flood', 'On a mild January day in 1919, a giant tank burst in Boston. It was full of molasses.\n\nA brown wave rolled through the streets faster than people could run. It knocked over buildings and killed 21 people. The tank had leaked for years, and its owners had painted it brown to hide the leaks. The long court case that followed made building rules stricter.', 'They painted the tank brown to hide the leaks.', ['Small warnings came years before.', 'The case led to stricter building rules.'], 'What did the owners do about the leaks?', 'They painted the tank brown, so the leaks were harder to see.')] },
  'good-habits': { title: 'Three small wins', length: 'bites', lessons: [
    { ...one('Habits', 'Make it two minutes', 'Start a new habit with a version so small that you cannot say no. One page. One stretch. It can grow later.', '', [], '', ''), kind: 'fact' },
    { ...one('Focus', 'Phone', '', '', [], 'What is the easiest way to check your phone less?', 'Leave it in another room. Distance works better than willpower.'), kind: 'question' },
    { ...one('Money', 'Pay yourself first', 'Move a little into savings on the day you are paid, before you spend any of it.', '', [], '', ''), kind: 'fact' }] },
};
export const taste = (id: string, length: string): Issue => ({ ...sampleIssue(length), ...TASTE[id] });
