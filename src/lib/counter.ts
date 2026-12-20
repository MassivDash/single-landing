export interface CounterState {
  readonly count: number;
  readonly min: number;
  readonly max: number;
}

export type CounterAction = { type: 'increment' } | { type: 'decrement' } | { type: 'reset' };

export const initialCounter: CounterState = { count: 0, min: 0, max: 10 };

const clamp = (n: number, min: number, max: number): number => Math.min(max, Math.max(min, n));

/** Pure reducer: all app logic lives in functions like this so it is trivially unit-testable. */
export function counterReducer(state: CounterState, action: CounterAction): CounterState {
  switch (action.type) {
    case 'increment':
      return { ...state, count: clamp(state.count + 1, state.min, state.max) };
    case 'decrement':
      return { ...state, count: clamp(state.count - 1, state.min, state.max) };
    case 'reset':
      return { ...state, count: state.min };
  }
}
