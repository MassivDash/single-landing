import { h } from '../lib/dom.ts';
import { card, cardTitle, code } from './ui.ts';

const stat = (label: string, value: string, tone: string): HTMLElement =>
  h(
    'div',
    {},
    h('dt', { class: 'text-sm text-slate-500 dark:text-slate-400' }, label),
    h('dd', { class: `text-4xl font-bold tabular-nums ${tone}` }, value),
  );

/** What this page cost to load: one file, and how many network requests after it. */
export function statsSection(requests: number): HTMLElement {
  const ok = requests === 0;
  const note = ok
    ? h('span', {}, 'Everything is inside this one file.')
    : h(
        'span',
        {},
        'The dev server loads modules separately. Run ',
        h('code', { class: code }, 'npm run build'),
        ' and open dist/index.html to see 0.',
      );

  return h(
    'section',
    { class: card, 'aria-labelledby': 'stats-title' },
    h('h2', { id: 'stats-title', class: cardTitle }, 'This page'),
    h(
      'dl',
      { class: 'mt-4 grid grid-cols-2 gap-4' },
      stat('Files', '1', 'text-slate-900 dark:text-white'),
      stat(
        'Network requests',
        String(requests),
        ok ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400',
      ),
    ),
    h('p', { class: 'mt-4 text-sm text-slate-600 dark:text-slate-400' }, note),
  );
}
