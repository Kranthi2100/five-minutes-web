import { useState } from 'react';

const ios = /iPhone|iPad/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export const INSTALL = `Yes. ${ios ? 'In Safari, tap Share, then “Add to Home Screen”.' : 'On an iPhone, open it in Safari, tap Share, then “Add to Home Screen”. On Android, open Chrome’s menu and choose “Add to Home screen”.'} It opens full screen, without the address bar. You may need to sign in once more there.`;

/** Suggests the home screen on phones, until it is closed or already installed. */
export function Install() {
  const [show, setShow] = useState(() => { try { return matchMedia('(pointer: coarse)').matches && !matchMedia('(display-mode: standalone)').matches && !localStorage.getItem('install-tip'); } catch { return false; } });
  if (!show) return null;
  return <div className="help tip"><img src="/icon-192.png" alt="" /><p><b>Read it full screen</b><br />{ios ? 'Tap Share, then “Add to Home Screen”.' : 'Open your browser’s menu, then “Add to Home screen”.'}</p><button aria-label="Close this tip" onClick={() => { setShow(false); try { localStorage.setItem('install-tip', '1'); } catch { /* private mode */ } }}>✕</button></div>;
}
