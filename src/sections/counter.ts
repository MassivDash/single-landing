import { type CounterAction, counterReducer, initialCounter } from '../lib/counter.ts';
import { h } from '../lib/dom.ts';
import { card, cardTitle, code } from './ui.ts';

const btn =
  'grid size-11 place-items-center rounded-xl bg-indigo-600 text-xl font-semibold text-white ' +
  'transition hover:bg-indigo-500 active:scale-95 focus-visible:outline-2 ' +
  'focus-visible:outline-offset-2 focus-visible:outline-indigo-600 ' +
  'disabled:cursor-not-allowed disabled:opacity-30 disabled:active:scale-100';

/** Live demo of state flowing through a pure reducer (src/lib/counter.ts) into the DOM. */
export function counterSection(): HTMLElement {
  let state = initialCounter;
  const dispatch = (type: CounterAction['type']) => () => {
    state = counterReducer(state, { type });
    render();
  };

  const value = h('output', {
    class: 'w-16 text-center text-5xl font-bold tabular-nums',
    'aria-label': 'count',
  });
  const dec = h(
    'button',
    { type: 'button', class: btn, 'aria-label': 'Decrease', onclick: dispatch('decrement') },
    '−',
  );
  const inc = h(
    'button',
    { type: 'button', class: btn, 'aria-label': 'Increase', onclick: dispatch('increment') },
    '+',
  );
  const reset = h(
    'button',
    {
      type: 'button',
      class: 'text-sm text-slate-500 underline-offset-4 hover:underline',
      onclick: dispatch('reset'),
    },
    'Reset',
  );

  function render(): void {
    value.textContent = String(state.count);
    dec.disabled = state.count <= state.min;
    inc.disabled = state.count >= state.max;
  }
  render();

  return h(
    'section',
    { class: card, 'aria-labelledby': 'counter-title' },
    h('h2', { id: 'counter-title', class: cardTitle }, 'Try it'),
    h('div', { class: 'mt-4 flex items-center gap-4' }, dec, value, inc, reset),
    h(
      'p',
      { class: 'mt-4 text-sm text-slate-600 dark:text-slate-400' },
      'Edit ',
      h('code', { class: code }, 'src/sections/counter.ts'),
      ' and save: the dev server updates instantly.',
    ),
  );
}
