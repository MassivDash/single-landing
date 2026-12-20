import { describe, expect, it } from 'vitest';
import { statsSection } from './stats.ts';

const values = (el: HTMLElement) => [...el.querySelectorAll('dd')].map((d) => d.textContent);

describe('statsSection', () => {
  it('shows one file and zero requests for the built page', () => {
    const el = statsSection(0);
    expect(values(el)).toEqual(['1', '0']);
    expect(el.textContent).toContain('Everything is inside this one file.');
  });

  it('explains a non-zero count (the dev server loads modules separately)', () => {
    const el = statsSection(3);
    expect(values(el)).toEqual(['1', '3']);
    expect(el.textContent).toContain('npm run build');
  });
});
