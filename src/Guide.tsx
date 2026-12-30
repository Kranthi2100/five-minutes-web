import { Btn, Fab, go, useLib } from './parts.tsx';
import { guideOf, StarterCard } from './Subscribe.tsx';
import { Pic } from './pics.tsx';
import { Glyph } from './glyphs.tsx';

import { INSTALL } from './Install.tsx';

const WORDS = [['magazine', 'Magazine', 'a set of topics with its own look and schedule.'], ['issue', 'Issue', 'one edition, with a few short lessons.'], ['lesson', 'Lesson', 'one idea, about two minutes to read.'], ['plan', 'Plan', 'what is coming next. Change or skip any day.'], ['key', 'Key', 'what lets your AI write for you.']] as const;
const CHANGE = [['topics', 'What it is about', 'Add topics and say what you want from each.'], ['schedule', 'When it arrives', 'Days and times, for the magazine or for one topic.'], ['voice', 'How it is written', 'Voice, lesson type, length, level, language and extras.'], ['style', 'How it looks', 'Style, colours, artwork, cover, page turn and text size.']] as const;
const ASKED = [
  ['How do I turn the page?', 'Tap the right side for the next page and the left side to go back, or swipe. With Flipboard, swipe up and down instead. The line at the top shows how far you are. Tap Aa to change the text size, style or page turn, for one magazine or all of them.', '', ''],
  ['Why is there no new issue today?', 'Check that today is one of your publishing days. Five Minutes AI writes when you open the app that day, as long as you have credit left. Your own AI writes only when it runs, so check that it still runs every day and that its key has not expired.', 'writer', 'Open AI writer'],
  ['How do I add a topic?', 'Open Studio, choose a magazine and tap New topic. Choose its days and any time you like. The issue appears at that time. For a single lesson, open Ask your AI in Studio.', 'studio', 'Open Studio'],
  ['Can I have more than one magazine?', 'Yes, up to 12. Subscribe to a ready-made one or make your own. New ones start with your usual settings, and you can change any of them on its own. Each magazine is more for your AI to write, so it uses more of your AI.', 'add', 'Add a magazine'],
  ['Can I stop for a while?', 'Yes. Open Studio, choose the magazine and tap Unsubscribe at the bottom. Nothing is deleted, and you can subscribe again whenever you like.', 'studio', 'Open Studio'],
  ['What does the AI cost me?', 'Five Minutes AI comes with $5 for each person. A typical issue costs less than a cent. When it is used up, connect your own AI, such as Claude Code, which uses your own plan.', 'writer', 'See what is left'],
  ['Can your AI run once if my topics have different times?', 'Yes. Set your AI to run once a day, before your earliest time. It writes the whole day, and each issue waits for its own time.', '', ''],
  ['Is my key safe?', 'It lets your AI read your topics, plan, requests, feedback and lesson titles, and add issues. It cannot open your account or delete anything you have. Treat it like a password, and stop access if it gets out.', 'writer', 'Manage access'],
  ['Can I use it like an app?', INSTALL, '', ''],
] as const;

export const Guide = () => { const { lib } = useLib(), quick = guideOf(lib); return <><div className="view editor titled"><h1>How Five Minutes works</h1>{quick ? <button className="starter" onClick={() => go(`read/${quick.id}/0`)}><Glyph name="issue" /><span><b>Read the short version</b><small>Six tiny cards, about two minutes</small></span><span aria-hidden="true">→</span></button> : <StarterCard />}<Pic name="loop" className="framed" alt="A loop: you choose topics, your AI writes, you read, and it starts again" />
  <div className="head"><h2>What the words mean</h2></div><div className="rows">{WORDS.map(([p, w, about]) => <div className="word" key={p}><Glyph name={p} /><p><b>{w}:</b> {about}</p></div>)}</div>
  <div className="head"><h2>What you can change</h2></div><div className="rows">{CHANGE.map(([p, w, about]) => <div className="word" key={p}><Glyph name={p} /><p><b>{w}:</b> {about}</p></div>)}</div><button className="link" onClick={() => go('studio')}>Open Studio and choose a magazine</button>
  <div className="head"><h2>Common questions</h2></div><div className="rows">{ASKED.map(([q, a, to, label]) => <details className="faq" key={q}><summary>{q}</summary><p>{a}</p>{to && <button className="link" onClick={() => go(to)}>{label}</button>}</details>)}</div>
  <Btn two className="wide" onClick={() => go('setup/1')}>Go through setup again</Btn></div><Fab at="l" label="Back to Today" onClick={() => go('today')}>←</Fab></>; };
