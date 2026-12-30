import { Btn, Fab, go } from './parts.tsx';
import { Pic } from './pics.tsx';

import { INSTALL } from './Install.tsx';

const WORDS = [['magazine', 'Magazine', 'a set of topics with its own look and schedule.'], ['issue', 'Issue', 'one edition, with a few short lessons.'], ['lesson', 'Lesson', 'one idea, about two minutes to read.'], ['plan', 'Plan', 'what is coming next. Change or skip any day.'], ['token', 'Token', 'the key that lets your AI write for you.']] as const;
const ASKED = [
  ['How do I turn the page?', 'Tap the right side for the next page and the left side to go back, or swipe. The line at the top shows how far you are. Tap Aa to change the text size, style or page turn, for one magazine or all of them.', '', ''],
  ['Why is there no new issue today?', 'Your AI writes only when it runs. Check that your AI is still set to run every day, that today is one of your publishing days, and that your key has not expired.', 'writer', 'See your AI’s last run'],
  ['How do I add a topic?', 'Open Studio, choose a magazine and tap New topic. Choose its days and any time you like. Your AI writes it on its next run, and the issue appears at that time. For a single lesson, open All upcoming issues in Studio and ask your AI once.', 'studio', 'Open Studio'],
  ['Can I have more than one magazine?', 'Yes, up to 12. Subscribe to a ready-made one or make your own. New ones start with your usual settings, and you can change any of them on its own. Each magazine is more for your AI to write, so it uses more of your AI plan.', 'add', 'Add a magazine'],
  ['Can I stop for a while?', 'Yes. Open Studio, then Magazines, pick one and tap Unsubscribe. Nothing is deleted, and you can subscribe again whenever you like.', 'studio', 'Open Magazines'],
  ['Can your AI run once if my topics have different times?', 'Yes. Set your AI to run once a day, before your earliest time. It writes the whole day, and each issue waits for its own time.', '', ''],
  ['Is my token safe?', 'It lets your AI read your topics, plan, requests, feedback and lesson titles, and add issues. It cannot open your account or delete anything you have. Treat it like a password, and stop access if it gets out.', 'writer', 'Manage access'],
  ['Can I use it like an app?', INSTALL, '', ''],
] as const;

export const Guide = () => <><div className="view editor"><h1>How Five Minutes works</h1><Pic name="loop" className="framed" alt="A loop: you choose topics, your AI writes, you read, and it starts again" />
  <div className="head"><h2>In pictures</h2></div>{WORDS.map(([p, w, about]) => <div className="word" key={p}><Pic name={p} /><p><b>{w}:</b> {about}</p></div>)}
  <div className="head"><h2>Common questions</h2></div>{ASKED.map(([q, a, to, label]) => <details className="faq" key={q}><summary>{q}</summary><p>{a}</p>{to && <button className="link" onClick={() => go(to)}>{label}</button>}</details>)}
  <Btn two onClick={() => go('setup/1')}>Go through setup again</Btn></div><Fab at="l" label="Back to Today" onClick={() => go('today')}>←</Fab></>;
