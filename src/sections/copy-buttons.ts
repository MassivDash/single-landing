import { h } from '../lib/dom.ts';

export interface CopyDeps {
  /** Missing when the page has no clipboard access (e.g. served over plain http). */
  writeText: ((text: string) => Promise<void>) | undefined;
  /** Runs `fn` after `ms` milliseconds; returns a function that cancels it. */
  later: (fn: () => void, ms: number) => () => void;
}

const RESET_MS = 2000;
const BUTTON =
  'shrink-0 cursor-pointer rounded-[5px] bg-white/10 px-3 py-1.5 font-sans text-xs font-semibold ' +
  'text-white hover:bg-white/20';

/**
 * Progressive enhancement: each `[data-copy]` command stays plain, selectable text in index.html
 * and gets a Copy button only when the browser can write to the clipboard.
 */
export function addCopyButtons(root: HTMLElement, { writeText, later }: CopyDeps): void {
  if (!writeText) return;
  const status = h('p', { role: 'status', class: 'sr-only' });
  root.append(status);

  for (const command of root.querySelectorAll<HTMLElement>('[data-copy]')) {
    const text = command.textContent.trim();
    const button = h(
      'button',
      { type: 'button', class: BUTTON, 'aria-label': `Copy command: ${text}` },
      'Copy',
    );
    let cancelReset = (): void => {};

    const show = (label: string, message: string): void => {
      button.textContent = label;
      status.textContent = message;
      cancelReset();
      cancelReset = later(() => {
        button.textContent = 'Copy';
        status.textContent = '';
      }, RESET_MS);
    };

    button.addEventListener('click', () => {
      writeText(text).then(
        () => show('Copied', 'Command copied to the clipboard.'),
        () => {
          document.getSelection()?.selectAllChildren(command);
          show('Selected', 'Could not copy. The command is selected: press Ctrl+C or ⌘C.');
        },
      );
    });
    command.after(button);
  }
}
