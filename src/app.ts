import { docLinks } from './data/links.ts';
import { h } from './lib/dom.ts';
import { countNetworkRequests } from './lib/page-stats.ts';
import { counterSection } from './sections/counter.ts';
import { linksSection } from './sections/links.ts';
import { statsSection } from './sections/stats.ts';

export interface AppDeps {
  countRequests: () => number;
}

const browserDeps: AppDeps = {
  countRequests: () => countNetworkRequests(performance.getEntriesByType('resource')),
};

/** Composes the sections; holds no logic of its own. */
export function mountApp(root: HTMLElement, deps: AppDeps = browserDeps): () => void {
  root.replaceChildren(
    h(
      'div',
      { class: 'grid gap-6' },
      h(
        'div',
        { class: 'grid gap-6 sm:grid-cols-2' },
        counterSection(),
        statsSection(deps.countRequests()),
      ),
      linksSection(docLinks),
    ),
  );
  return () => root.replaceChildren();
}
