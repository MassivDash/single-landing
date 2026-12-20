/**
 * Files uploaded next to dist/index.html (they can't live inside it): crawler hints and the
 * link-preview image. See README → "Publish".
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const SITE = 'https://single.spaceout.pl/';
const read = (name: string): string => readFileSync(`extras/${name}`, 'utf8');

describe('robots.txt', () => {
  it('lets every crawler in and names the sitemap', () => {
    expect(read('robots.txt')).toBe(`User-agent: *\nAllow: /\n\nSitemap: ${SITE}sitemap.xml\n`);
  });
});

describe('sitemap.xml', () => {
  const xml = new DOMParser().parseFromString(read('sitemap.xml'), 'application/xml');

  it('is a sitemaps.org urlset', () => {
    expect(xml.documentElement.tagName).toBe('urlset');
    expect(xml.documentElement.getAttribute('xmlns')).toBe(
      'http://www.sitemaps.org/schemas/sitemap/0.9',
    );
  });

  it('lists exactly the canonical page, with a valid last-modified date', () => {
    expect([...xml.getElementsByTagName('loc')].map((l) => l.textContent)).toEqual([SITE]);
    expect(xml.getElementsByTagName('lastmod')[0]?.textContent).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});

describe('og-image.png', () => {
  const png = readFileSync('extras/og-image.png');

  it('is a 1200×630 PNG, the size Open Graph and X large cards expect', () => {
    expect(png.subarray(1, 4).toString('ascii')).toBe('PNG');
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1200, 630]);
  });

  it('stays small enough for preview crawlers to fetch quickly', () => {
    expect(png.length).toBeLessThan(300_000);
  });
});
