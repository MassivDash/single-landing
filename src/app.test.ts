import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mountApp } from './app.ts';

describe('mountApp', () => {
  beforeEach(() => {
    document.body.innerHTML = '<div><code data-copy>npm test</code></div>';
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('adds copy buttons to the commands', () => {
    mountApp(document.body, { writeText: () => Promise.resolve(), later: () => () => {} });
    expect(document.querySelector('button')?.textContent).toBe('Copy');
  });

  it('copies with the browser clipboard by default', async () => {
    const writeText = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue();
    mountApp(document.body);
    document.querySelector('button')?.click();
    await vi.waitFor(() => expect(writeText).toHaveBeenCalledWith('npm test'));
  });

  it('resets the label with a real timer, restarted by each click', async () => {
    vi.useFakeTimers();
    vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue();
    mountApp(document.body);
    const button = document.querySelector('button');
    const copy = async (): Promise<void> => {
      button?.click();
      await vi.waitFor(() => expect(button?.textContent).toBe('Copied'));
    };
    await copy();
    vi.advanceTimersByTime(1500);
    await copy();
    vi.advanceTimersByTime(1000);
    expect(button?.textContent).toBe('Copied');
    vi.advanceTimersByTime(1000);
    expect(button?.textContent).toBe('Copy');
  });

  it('adds no copy buttons when the browser has no clipboard', () => {
    vi.spyOn(navigator, 'clipboard', 'get').mockReturnValue(undefined as unknown as Clipboard);
    mountApp(document.body);
    expect(document.querySelector('button')).toBeNull();
  });
});
