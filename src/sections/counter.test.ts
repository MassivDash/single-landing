import { describe, expect, it } from 'vitest';
import { counterSection } from './counter.ts';

const setup = () => {
  const el = counterSection();
  const [dec, inc, reset] = [...el.querySelectorAll('button')];
  const count = () => el.querySelector('output')?.textContent;
  return { el, dec, inc, reset, count };
};

describe('counterSection', () => {
  it('starts at 0 with decrement disabled', () => {
    const { count, dec } = setup();
    expect(count()).toBe('0');
    expect(dec?.disabled).toBe(true);
  });

  it('updates on click and resets', () => {
    const { count, dec, inc, reset } = setup();
    inc?.click();
    inc?.click();
    dec?.click();
    expect(count()).toBe('1');
    reset?.click();
    expect(count()).toBe('0');
  });

  it('disables increment at the maximum', () => {
    const { inc } = setup();
    for (let i = 0; i < 10; i++) inc?.click();
    expect(inc?.disabled).toBe(true);
  });

  it('tells the developer which file to edit', () => {
    expect(setup().el.textContent).toContain('src/sections/counter.ts');
  });
});
