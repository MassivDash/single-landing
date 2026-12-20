import { describe, expect, it } from 'vitest';
import { counterReducer, initialCounter } from './counter.ts';

describe('counterReducer', () => {
  it('increments', () => {
    expect(counterReducer(initialCounter, { type: 'increment' }).count).toBe(1);
  });

  it('clamps at min and max', () => {
    expect(counterReducer(initialCounter, { type: 'decrement' }).count).toBe(0);
    const atMax = { ...initialCounter, count: 10 };
    expect(counterReducer(atMax, { type: 'increment' }).count).toBe(10);
  });

  it('resets to min', () => {
    expect(counterReducer({ ...initialCounter, count: 7 }, { type: 'reset' }).count).toBe(0);
  });

  it('does not mutate state', () => {
    const state = Object.freeze({ ...initialCounter });
    expect(() => counterReducer(state, { type: 'increment' })).not.toThrow();
  });
});
