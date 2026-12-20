import { addCopyButtons, type CopyDeps } from './sections/copy-buttons.ts';

const browserDeps = (): CopyDeps => ({
  writeText: navigator.clipboard ? (text) => navigator.clipboard.writeText(text) : undefined,
  later: (fn, ms) => {
    const id = setTimeout(fn, ms);
    return () => clearTimeout(id);
  },
});

/**
 * The page's content is static HTML (for crawlers and instant paint); the app only enhances it.
 * Composes the enhancements and injects browser dependencies; holds no logic of its own.
 */
export function mountApp(root: HTMLElement, deps: CopyDeps = browserDeps()): void {
  addCopyButtons(root, deps);
}
