import { describe, expect, it } from 'vitest';
import { linksSection } from './links.ts';

describe('linksSection', () => {
  it('renders one card per link, opening safely in a new tab', () => {
    const el = linksSection([
      { title: 'Rules', description: 'How agents work', href: 'https://example.com/rules' },
      { title: 'Build', description: 'How it builds', href: 'https://example.com/build' },
    ]);
    const anchors = [...el.querySelectorAll('a')];
    expect(anchors.map((a) => a.getAttribute('href'))).toEqual([
      'https://example.com/rules',
      'https://example.com/build',
    ]);
    expect(anchors[0]?.textContent).toContain('Rules');
    expect(anchors[0]?.textContent).toContain('How agents work');
    expect(anchors[0]?.getAttribute('rel')).toBe('noopener noreferrer');
    expect(anchors[0]?.getAttribute('target')).toBe('_blank');
  });
});
