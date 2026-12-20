import type { DocLink } from '../data/links.ts';
import { h } from '../lib/dom.ts';
import { card } from './ui.ts';

const linkCard = ({ title, description, href }: DocLink): HTMLElement =>
  h(
    'a',
    {
      href,
      target: '_blank',
      rel: 'noopener noreferrer',
      class: `${card} group block transition hover:-translate-y-0.5 hover:border-indigo-400 hover:shadow-md dark:hover:border-indigo-500`,
    },
    h(
      'span',
      { class: 'flex items-center justify-between font-semibold' },
      title,
      h(
        'span',
        { class: 'text-indigo-500 transition group-hover:translate-x-1', 'aria-hidden': 'true' },
        '→',
      ),
    ),
    h('span', { class: 'mt-2 block text-sm text-slate-600 dark:text-slate-400' }, description),
  );

export function linksSection(links: readonly DocLink[]): HTMLElement {
  return h(
    'nav',
    { class: 'grid gap-4 sm:grid-cols-3', 'aria-label': 'Documentation' },
    ...links.map(linkCard),
  );
}
