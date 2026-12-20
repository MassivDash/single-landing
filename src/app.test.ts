import { beforeEach, describe, expect, it } from 'vitest';
import { mountApp } from './app.ts';

describe('mountApp', () => {
  let root: HTMLElement;

  beforeEach(() => {
    document.body.innerHTML = '<div id="app"></div>';
    root = document.querySelector<HTMLElement>('#app') ?? document.body;
  });

  it('composes the counter, stats and links sections', () => {
    mountApp(root, { countRequests: () => 0 });
    expect(root.querySelector('output')?.textContent).toBe('0');
    expect([...root.querySelectorAll('dd')].map((d) => d.textContent)).toEqual(['1', '0']);
    expect(root.querySelectorAll('a').length).toBeGreaterThan(0);
  });

  it('measures requests with the browser Performance API by default', () => {
    mountApp(root);
    expect(root.querySelectorAll('dd')[1]?.textContent).toMatch(/^\d+$/);
  });

  it('unmounts cleanly', () => {
    const unmount = mountApp(root, { countRequests: () => 0 });
    unmount();
    expect(root.childElementCount).toBe(0);
  });
});
