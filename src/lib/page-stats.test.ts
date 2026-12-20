import { describe, expect, it } from 'vitest';
import { countNetworkRequests } from './page-stats.ts';

describe('countNetworkRequests', () => {
  it('counts nothing for an empty list', () => {
    expect(countNetworkRequests([])).toBe(0);
  });

  it('ignores data: and blob: URLs, which never touch the network', () => {
    const entries = [{ name: 'data:image/png;base64,AA' }, { name: 'blob:https://x/1' }];
    expect(countNetworkRequests(entries)).toBe(0);
  });

  it('counts http(s) and relative requests', () => {
    const entries = [
      { name: 'https://cdn.example/a.js' },
      { name: '/src/main.ts' },
      { name: 'data:,' },
    ];
    expect(countNetworkRequests(entries)).toBe(2);
  });
});
