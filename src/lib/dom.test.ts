import { beforeEach, describe, expect, it, vi } from 'vitest';
import { $, h } from './dom.ts';

describe('$', () => {
  beforeEach(() => {
    document.body.innerHTML = '<p id="x">hi</p>';
  });

  it('returns the matching element', () => {
    expect($('#x').textContent).toBe('hi');
  });

  it('throws when nothing matches', () => {
    expect(() => $('#missing')).toThrow('Element not found: #missing');
  });
});

describe('h', () => {
  it('sets string, number and boolean attributes', () => {
    const el = h('input', { type: 'text', tabindex: 2, required: true, disabled: false });
    expect(el.getAttribute('type')).toBe('text');
    expect(el.getAttribute('tabindex')).toBe('2');
    expect(el.hasAttribute('required')).toBe(true);
    expect(el.hasAttribute('disabled')).toBe(false);
  });

  it('wires on* attributes as event listeners', () => {
    const onclick = vi.fn();
    h('button', { onclick }).click();
    expect(onclick).toHaveBeenCalledOnce();
  });

  it('appends text and node children', () => {
    const el = h('p', {}, 'a', h('b', {}, 'c'));
    expect(el.outerHTML).toBe('<p>a<b>c</b></p>');
  });
});
