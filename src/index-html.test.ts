/**
 * The landing page keeps all its text in the static index.html, so crawlers and link previews see
 * it without running JS. These tests pin the SEO and accessibility contract of that markup.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const SITE = 'https://single.spaceout.pl/';
const doc = new DOMParser().parseFromString(readFileSync('index.html', 'utf8'), 'text/html');
const all = (selector: string): Element[] => [...doc.querySelectorAll(selector)];
const content = (selector: string): string =>
  doc.querySelector(selector)?.getAttribute('content') ?? '';
const text = (el: Element | null): string => el?.textContent?.replace(/\s+/g, ' ').trim() ?? '';

describe('head metadata', () => {
  it('declares English', () => {
    expect(doc.documentElement.getAttribute('lang')).toBe('en');
  });

  it('has a precise title that fits in search results', () => {
    expect(doc.title).toMatch(/^Single: /);
    expect(doc.title.length).toBeLessThanOrEqual(60);
  });

  it('has a meta description of snippet length', () => {
    const description = content('meta[name="description"]');
    expect(description.length).toBeGreaterThanOrEqual(120);
    expect(description.length).toBeLessThanOrEqual(160);
  });

  it('names the canonical URL', () => {
    expect(doc.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe(SITE);
  });

  it('describes the page for Open Graph and Twitter link previews', () => {
    expect(content('meta[property="og:type"]')).toBe('website');
    expect(content('meta[property="og:url"]')).toBe(SITE);
    expect(content('meta[property="og:site_name"]')).toBe('Single');
    expect(content('meta[property="og:locale"]')).toBe('en_US');
    expect(content('meta[property="og:title"]')).not.toBe('');
    expect(content('meta[property="og:description"]')).not.toBe('');
    expect(content('meta[name="twitter:title"]')).toBe(content('meta[property="og:title"]'));
  });

  it('points link previews at the large image hosted next to the page', () => {
    const image = `${SITE}og-image.png`;
    expect(content('meta[property="og:image"]')).toBe(image);
    expect(content('meta[property="og:image:type"]')).toBe('image/png');
    expect(content('meta[property="og:image:width"]')).toBe('1200');
    expect(content('meta[property="og:image:height"]')).toBe('630');
    expect(content('meta[property="og:image:alt"]')).not.toBe('');
    expect(content('meta[name="twitter:card"]')).toBe('summary_large_image');
    expect(content('meta[name="twitter:image"]')).toBe(image);
  });
});

describe('structured data', () => {
  const blocks = all('script[type="application/ld+json"]');
  const graph = (): { '@type': string; [key: string]: unknown }[] =>
    JSON.parse(blocks[0]?.textContent ?? '{}')['@graph'] ?? [];
  const node = (type: string) => graph().find((n) => n['@type'] === type);

  it('ships one JSON-LD block in <head>', () => {
    expect(blocks).toHaveLength(1);
    expect(blocks[0]?.parentElement?.tagName).toBe('HEAD');
  });

  it('describes the website', () => {
    expect(node('WebSite')).toMatchObject({ url: SITE, name: 'Single', inLanguage: 'en' });
  });

  it('describes Single as free, MIT-licensed software with its source and package', () => {
    expect(node('SoftwareApplication')).toMatchObject({
      name: 'Single',
      url: SITE,
      applicationCategory: 'DeveloperApplication',
      license: 'https://opensource.org/licenses/MIT',
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
      featureList: expect.arrayContaining([expect.stringMatching(/Excel, CSV and JSON/)]),
      sameAs: [
        'https://github.com/MassivDash/single',
        'https://www.npmjs.com/package/create-single',
      ],
    });
  });
});

describe('document outline', () => {
  it('has exactly one h1', () => {
    expect(all('h1')).toHaveLength(1);
  });

  it('never skips a heading level', () => {
    const levels = all('h1, h2, h3, h4, h5, h6').map((h) => Number(h.tagName[1]));
    const skips = levels.filter((level, i) => i > 0 && level > (levels[i - 1] ?? 0) + 1);
    expect(skips).toEqual([]);
  });

  it('has banner, navigation, main and contentinfo landmarks', () => {
    expect(all('body > header')).toHaveLength(1);
    expect(all('header nav[aria-label]')).toHaveLength(1);
    expect(all('main')).toHaveLength(1);
    expect(all('body > footer')).toHaveLength(1);
  });

  it('labels every section with its own heading', () => {
    const sections = all('main section');
    expect(sections.length).toBeGreaterThanOrEqual(6);
    for (const section of sections) {
      const heading = doc.getElementById(section.getAttribute('aria-labelledby') ?? '');
      expect(heading?.tagName, section.id).toMatch(/^H[12]$/);
      expect(section.contains(heading)).toBe(true);
    }
  });

  it('points every in-page link at an element that exists', () => {
    const targets = all('a[href^="#"]').map((a) => a.getAttribute('href')?.slice(1) ?? '');
    expect(targets.length).toBeGreaterThan(0);
    expect(targets.filter((id) => !doc.getElementById(id))).toEqual([]);
  });
});

describe('content', () => {
  const commands = all('[data-copy]').map(text);

  it('shows the start command and the skill installer as copyable commands', () => {
    expect(commands).toContain('npm create single@latest my-report');
    expect(commands).toContain(
      'curl -fsSL https://raw.githubusercontent.com/MassivDash/single/main/skills/install.sh | bash',
    );
  });

  it('lists the four templates with their gzipped demo sizes', () => {
    const rows = all('#templates tbody tr').map((tr) =>
      [...tr.children].map((cell) => text(cell)).filter((_, i) => i !== 1),
    );
    expect(rows).toEqual([
      ['vanilla', '7 kB'],
      ['svelte', '24 kB'],
      ['vue', '32 kB'],
      ['react', '73 kB'],
    ]);
    expect(all('#templates thead th[scope="col"]')).toHaveLength(3);
    expect(all('#templates tbody th[scope="row"]')).toHaveLength(4);
  });

  it('links to the template repo, the CLI repo and the npm package', () => {
    const hrefs = all('a[href]').map((a) => a.getAttribute('href'));
    expect(hrefs).toEqual(
      expect.arrayContaining([
        'https://github.com/MassivDash/single',
        'https://github.com/MassivDash/create-single',
        'https://www.npmjs.com/package/create-single',
      ]),
    );
  });

  it('uses only https for external links', () => {
    const external = all('a[href]')
      .map((a) => a.getAttribute('href') ?? '')
      .filter((href) => !href.startsWith('#'));
    expect(external.filter((href) => !href.startsWith('https://'))).toEqual([]);
  });

  it('explains that only the data a report shows goes into the file', () => {
    const how = text(doc.getElementById('how'));
    expect(how).toContain('Your spreadsheet, minus what nobody should see');
    expect(how).toContain('npm run data');
    expect(how).toMatch(/view source/i);
    expect(how).toMatch(/Excel, CSV (and|or) JSON/);
  });

  it('includes the data rule among the agent rules', () => {
    expect(text(doc.getElementById('rules'))).toContain('Only the data the report shows');
  });

  it('describes size budgets as targets that warn, never as a limit that fails the build', () => {
    const page = text(doc.body);
    expect(page).toContain('Size targets, never a cap');
    expect(page).toContain('20 MB');
    expect(page).not.toMatch(/build fails|fails the build/i);
  });

  it('credits spaceout.pl and the MIT license in the footer', () => {
    expect(text(doc.querySelector('body > footer'))).toMatch(/Single by spaceout\.pl.*MIT/);
  });

  it('shows the Single cover illustration in the hero, sized so nothing jumps while loading', () => {
    const cover = doc.querySelector('section[aria-labelledby="hero-title"] img');
    expect(cover?.getAttribute('src')).toBe('./src/assets/single-cover.webp');
    expect(cover?.getAttribute('alt')).toMatch(/lithograph/i);
    expect(cover?.getAttribute('width')).toBe(cover?.getAttribute('height'));
  });

  it('gives every image an accessible name or hides it from assistive tech', () => {
    const unnamed = all('svg, img').filter(
      (el) =>
        !el.getAttribute('aria-label') &&
        el.getAttribute('aria-hidden') !== 'true' &&
        !el.hasAttribute('alt'),
    );
    expect(unnamed).toEqual([]);
  });
});
