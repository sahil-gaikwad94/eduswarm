/**
 * SubjectIcon — custom line icons per subject area, drawn as diagrams
 * (B+ tree structure, TCP sawtooth, automaton) instead of placeholder
 * glyph characters. Matched by keyword from module/title text.
 */
import type { ReactNode } from 'react';

function kindFor(text: string): string {
  const t = text.toLowerCase();
  if (t.includes('tree') || t.includes('binary') || t.includes('dbms') || t.includes('database') || t.includes('sql')) return 'tree';
  if (t.includes('tcp') || t.includes('congestion') || t.includes('network') || t.includes('socket') || t.includes('routing') || t.includes('dns') || t.includes('http')) return 'wave';
  if (t.includes('react')) return 'atom';
  if (t.includes('natural language') || t.includes('nlp') || t.includes('language model')) return 'chat';
  if (t.includes('vision') || t.includes('image classification') || t.includes('cnn')) return 'eye';
  if (t.includes('transformer') || t.includes('neural') || t.includes('deep learning') || t.includes('machine learning') || t.includes('reinforcement') || /\bml\b/.test(t) || /\brl\b/.test(t)) return 'neural';
  if (t.includes('compiler') || t.includes('parser') || t.includes('lexical') || t.includes('javascript') || t.includes('typescript') || t.includes('programming') || t.includes('python')) return 'code';
  if (t.includes('automat') || t.includes('theory') || t.includes('regular') || t.includes('grammar') || /\btoc\b/.test(t)) return 'automaton';
  if (t.includes('algorithm') || t.includes('data structure') || t.includes('dsa') || t.includes('linked') || t.includes('graph') || t.includes('stack') || t.includes('queue') || t.includes('sorting') || t.includes('searching')) return 'chain';
  if (t.includes('page') || t.includes('cache')) return 'pages';
  if (t.includes('architecture') || t.includes('computer organization') || /\bcoa\b/.test(t) || t.includes('cpu') || t.includes('processor')) return 'chip';
  if (t.includes('probability') || t.includes('statistics') || t.includes('distribution')) return 'bell';
  if (t.includes('discrete') || t.includes('math') || t.includes('algebra') || t.includes('calculus')) return 'sigma';
  if (t.includes('aptitude') || t.includes('reasoning') || t.includes('puzzle')) return 'bulb';
  if (t.includes('docker') || t.includes('devops') || t.includes('kubernetes') || t.includes('ci/cd')) return 'loop';
  if (t.includes('operating') || t.includes('process') || t.includes('deadlock') || t.includes('scheduling') || t.includes('memory') || t.includes('kernel') || t.includes('thread')) return 'window';
  return 'book';
}

const PATHS: Record<string, ReactNode> = {
  tree: (<>
    <circle cx="12" cy="5" r="2.1" />
    <circle cx="6" cy="12" r="2.1" />
    <circle cx="12" cy="12" r="2.1" />
    <circle cx="18" cy="12" r="2.1" />
    <circle cx="3.8" cy="19" r="1.9" />
    <circle cx="8.6" cy="19" r="1.9" />
    <circle cx="15.4" cy="19" r="1.9" />
    <circle cx="20.2" cy="19" r="1.9" />
    <path d="M11 6.9L7 10.2M13 6.9l4 3.3M12 7.1v2.8M5.2 13.8l-1 3.4M6.8 13.8l1 3.4M11.2 13.8l-1.6 3.4M12.8 13.8l1.6 3.4M18.8 13.8l1 3.4M17.2 13.8l-1 3.4" opacity="0.65" />
  </>),
  wave: (<>
    <path d="M3 16.5h4l3-8 4 6 3-9 4 4" />
    <path d="M3 20.5h18" opacity="0.45" />
    <path d="M17.5 3.5l3 3-3 3" opacity="0.7" />
  </>),
  window: (<>
    <rect x="4" y="4.5" width="16" height="15" rx="2.5" />
    <path d="M4 9.5h16" />
    <circle cx="7" cy="7" r="0.9" fill="currentColor" stroke="none" />
    <circle cx="10.2" cy="7" r="0.9" fill="currentColor" stroke="none" opacity="0.55" />
    <path d="M8 13.5h8M8 16.5h5" opacity="0.7" />
  </>),
  chain: (<>
    <circle cx="5" cy="12" r="2.4" />
    <circle cx="19" cy="12" r="2.4" />
    <circle cx="12" cy="6" r="2.4" />
    <circle cx="12" cy="18" r="2.4" />
    <path d="M7 10.6l3-2.6M14 10.6l3-2.6M7 13.4l3 2.6M14 13.4l3 2.6" />
  </>),
  automaton: (<>
    <circle cx="7.5" cy="12" r="3.8" />
    <circle cx="16.5" cy="12" r="3.8" />
    <path d="M11.3 12h1.4M14.8 10.8l1.7 1.2-1.7 1.2" />
    <path d="M7.5 5.2c2.4-2 6.6-2 9 0" opacity="0.55" />
  </>),
  code: (<>
    <path d="M8 7l-5 5 5 5M16 7l5 5-5 5" />
    <path d="M13.5 4.5l-3 15" opacity="0.6" />
  </>),
  pages: (<>
    <rect x="8" y="3.5" width="12" height="17" rx="2" />
    <path d="M5 20.5h13" opacity="0.45" />
    <path d="M12 8h4.5M12 11.5h4.5M12 15h3" opacity="0.7" />
  </>),
  neural: (<>
    <circle cx="6" cy="7" r="1.7" fill="currentColor" stroke="none" />
    <circle cx="6" cy="17" r="1.7" fill="currentColor" stroke="none" opacity="0.65" />
    <circle cx="12" cy="5" r="1.7" fill="currentColor" stroke="none" />
    <circle cx="12" cy="12" r="1.7" fill="currentColor" stroke="none" />
    <circle cx="12" cy="19" r="1.7" fill="currentColor" stroke="none" opacity="0.65" />
    <circle cx="18" cy="9" r="1.7" fill="currentColor" stroke="none" />
    <circle cx="18" cy="15" r="1.7" fill="currentColor" stroke="none" />
    <path d="M7.5 7.5L10.3 5.6M7.5 8L10.3 11M7.5 16L10.3 13M13.7 6.3L16.3 8M13.7 12h2.6M13.7 17.7L16.3 15.7" opacity="0.5" />
  </>),
  atom: (<>
    <circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none" />
    <ellipse cx="12" cy="12" rx="9.5" ry="4" />
    <ellipse cx="12" cy="12" rx="9.5" ry="4" transform="rotate(60 12 12)" />
    <ellipse cx="12" cy="12" rx="9.5" ry="4" transform="rotate(120 12 12)" />
  </>),
  chat: (<>
    <path d="M5 4h14a1 1 0 011 1v10a1 1 0 01-1 1H9.5L4 20v-1.5V5a1 1 0 011-1z" transform="translate(0 0)" />
    <path d="M8 9h8M8 12.5h5" opacity="0.65" />
  </>),
  eye: (<>
    <path d="M2.5 12S6 5.5 12 5.5S21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" />
    <circle cx="12" cy="12" r="3.2" />
  </>),
  loop: (<>
    <path d="M7 8.5C4.8 8.5 3 10.1 3 12s1.8 3.5 4 3.5c3.5 0 6.5-7 10-7 2.2 0 4 1.6 4 3.5s-1.8 3.5-4 3.5c-3.5 0-6.5-7-10-7z" />
  </>),
  bell: (<>
    <path d="M4 19c4 0 5-9.5 8-9.5S17 19 20 19" />
    <path d="M12 9.5v9" strokeDasharray="2.5 2.5" opacity="0.6" />
    <path d="M3 20.5h18" opacity="0.45" />
  </>),
  sigma: (<>
    <path d="M17.5 4.5H7.5L13 12l-5.5 7.5h10" />
  </>),
  bulb: (<>
    <path d="M9.5 18h5M10.6 21h2.8" />
    <path d="M12 3a6 6 0 00-3.6 10.8c.7.6 1.1 1.3 1.1 2.2h5c0-.9.4-1.6 1.1-2.2A6 6 0 0012 3z" />
  </>),
  chip: (<>
    <rect x="7" y="7" width="10" height="10" rx="2" />
    <rect x="10.4" y="10.4" width="3.2" height="3.2" rx="0.8" />
    <path d="M9.5 7V4M12 7V4M14.5 7V4M9.5 20v-3M12 20v-3M14.5 20v-3M7 9.5H4M7 12H4M7 14.5H4M20 9.5h-3M20 12h-3M20 14.5h-3" />
  </>),
  book: (<>
    <path d="M12 5.2C10 3.6 7.5 3.2 4 3.2v16c3.5 0 6 .4 8 2 2-1.6 4.5-2 8-2v-16c-3.5 0-6 .4-8 2z" />
    <path d="M12 5.2v16" />
  </>),
};

export function SubjectIcon({
  module, title = '', className, style,
}: {
  module?: string;
  title?: string;
  className?: string;
  style?: React.CSSProperties;
}) {
  const kind = kindFor(`${module ?? ''} ${title}`);
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      style={style}
      aria-hidden="true"
    >
      {PATHS[kind]}
    </svg>
  );
}
