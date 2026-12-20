import { beforeEach, describe, expect, it, vi } from 'vitest';
import { addCopyButtons, type CopyDeps } from './copy-buttons.ts';

const COMMAND = 'npm create single@latest my-report';

const setup = (overrides: Partial<CopyDeps> = {}) => {
  const resets: (() => void)[] = [];
  const cancel = vi.fn();
  const deps: CopyDeps = {
    writeText: vi.fn(() => Promise.resolve()),
    later: vi.fn((fn: () => void) => {
      resets.push(fn);
      return cancel;
    }),
    ...overrides,
  };
  addCopyButtons(document.body, deps);
  const button = document.querySelector('button');
  const status = () => document.querySelector('[role="status"]')?.textContent;
  return { deps, button, status, resets, cancel };
};

describe('addCopyButtons', () => {
  beforeEach(() => {
    document.body.innerHTML = `<div><span>$</span><code data-copy>\n  ${COMMAND}\n</code></div>`;
  });

  it('adds a labelled Copy button next to each command', () => {
    const { button } = setup();
    expect(button?.textContent).toBe('Copy');
    expect(button?.type).toBe('button');
    expect(button?.getAttribute('aria-label')).toBe(`Copy command: ${COMMAND}`);
    expect(button?.previousElementSibling?.hasAttribute('data-copy')).toBe(true);
  });

  it('copies the command text, without surrounding whitespace', async () => {
    const { deps, button, status } = setup();
    button?.click();
    await vi.waitFor(() => expect(button?.textContent).toBe('Copied'));
    expect(deps.writeText).toHaveBeenCalledWith(COMMAND);
    expect(status()).toBe('Command copied to the clipboard.');
  });

  it('goes back to Copy after two seconds', async () => {
    const { deps, button, status, resets } = setup();
    button?.click();
    await vi.waitFor(() => expect(resets).toHaveLength(1));
    expect(deps.later).toHaveBeenCalledWith(expect.any(Function), 2000);
    resets[0]?.();
    expect(button?.textContent).toBe('Copy');
    expect(status()).toBe('');
  });

  it('cancels the pending reset when clicked again, so the label does not flicker', async () => {
    const { button, resets, cancel } = setup();
    button?.click();
    await vi.waitFor(() => expect(resets).toHaveLength(1));
    button?.click();
    await vi.waitFor(() => expect(resets).toHaveLength(2));
    expect(cancel).toHaveBeenCalledOnce();
  });

  it('selects the command when the clipboard refuses, so it can be copied by hand', async () => {
    const { button, status } = setup({ writeText: () => Promise.reject(new Error('denied')) });
    button?.click();
    await vi.waitFor(() => expect(button?.textContent).toBe('Selected'));
    expect(document.getSelection()?.toString().trim()).toBe(COMMAND);
    expect(status()).toBe('Could not copy. The command is selected: press Ctrl+C or ⌘C.');
  });

  it('adds nothing when the browser has no clipboard access', () => {
    const { button, status } = setup({ writeText: undefined });
    expect(button).toBeNull();
    expect(status()).toBeUndefined();
  });
});
