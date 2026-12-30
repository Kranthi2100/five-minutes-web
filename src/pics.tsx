/// <reference types="vite/client" />
const files = import.meta.glob<string>('./pics/*.jpg', { eager: true, query: '?url', import: 'default' });
/** An illustration kept in the app. Leave `alt` empty when the words beside it already say the same. */
export const Pic = ({ name, alt = '', className = '' }: { name: string; alt?: string; className?: string }) => <img className={`pic ${className}`} src={files[`./pics/${name}.jpg`]} alt={alt} decoding="async" />;

const line = (y: number, w = 40, x = 10, c = '#8a8d98') => <path key={`${x}.${y}`} d={`M${x} ${y}h${w}`} stroke={c} strokeWidth="3" />;
const R = '#b80a0a', B = '#1d4ed8', K = '#1c1e1f';
const PAGES: Record<string, React.ReactNode> = {
  tutorial: [18, 36, 54].map((y, i) => <g key={y}><rect x="10" y={y} width="10" height="10" fill={[R, B, K][i]} />{line(y + 3, 26, 25)}{line(y + 9, 18, 25)}</g>),
  'deep dive': [18, 25, 32, 39, 46, 53, 60, 67].map(y => <g key={y}>{line(y, 18)}{line(y, 18, 32)}</g>),
  flashcard: <><rect x="10" y="18" width="40" height="50" fill="none" stroke={K} strokeWidth="2" /><circle cx="30" cy="38" r="10" fill={B} /><text x="30" y="43" textAnchor="middle" fontSize="14" fontWeight="800" fill="#fff">?</text>{line(58, 24, 18)}</>,
  quiz: [20, 37, 54].map((y, i) => <g key={y}><rect x="10" y={y} width="40" height="12" fill="none" stroke={i ? '#8a8d98' : R} strokeWidth="2" /><circle cx="17" cy={y + 6} r="2.5" fill={i ? '#8a8d98' : R} />{line(y + 6, 22, 23)}</g>),
  lab: <><rect x="10" y="18" width="40" height="36" fill={K} />{line(26, 16, 15, '#ff8a7d')}{line(34, 24, 15, '#8fb0ff')}{line(42, 18, 15, '#fff')}{line(63, 30)}</>,
  'case study': <><rect x="10" y="18" width="40" height="18" fill={B} /><circle cx="20" cy="27" r="6" fill={R} /><path d="M14 44v26" stroke={K} strokeWidth="2" />{[45, 57, 69].map(y => <g key={y}><circle cx="14" cy={y} r="3.5" fill={R} />{line(y, 26, 23)}</g>)}</>,
  recap: [22, 36, 50, 64].map(y => <g key={y}><path d={`M10 ${y}l4 4 7-8`} fill="none" stroke={R} strokeWidth="3" />{line(y, 24, 26)}</g>),
};
/** A small drawing of how a lesson layout is built. */
export const PageThumb = ({ kind }: { kind: string }) => <svg className="thumb" viewBox="0 0 60 78" aria-hidden="true"><rect width="60" height="78" fill="#fff" /><path d="M10 10h28" stroke={K} strokeWidth="5" />{PAGES[kind]}</svg>;

/** Large, plain, straight-edged planes behind every menu and settings page. They stay still and pale, so words are easy to read over them. */
export const Backdrop = () => <svg className="backdrop" viewBox="0 0 430 900" preserveAspectRatio="none" aria-hidden="true">
  <path d="M210 0h220v330z" fill="#f6ecd8" opacity=".7" /><path d="M0 560l290 340H0z" fill="#f6ecd8" opacity=".7" />
</svg>;
