/**
 * Vite's index.html + its assets -> one minified, self-contained HTML document.
 *
 * 1. Critical CSS: beasties picks the rules the static HTML shell uses -> <style> in <head>.
 * 2. Full CSS -> <style> at the end of <body>: parsed after the shell has painted, but before the
 *    (deferred) module script renders anything. It is the FULL sheet, not "full minus critical":
 *    splitting one @layer across two sheets changes rule order inside the layer (e.g. `p-4` would
 *    beat `md:p-8`). The duplicate costs ~150 B gzipped; a wrong cascade costs a bug.
 * 3. JS bundle -> inline <script type="module"> at the end of <body>.
 * 4. Minify the HTML.
 *
 * Before any of that, CSS for elements that appear nowhere in the HTML or JS, and variables
 * nothing reads, are dropped (see purge.ts), so the file only carries styles the page can use.
 */
import Beasties from 'beasties';
import { minify } from 'html-minifier-terser';
import { splitCss } from './critical.ts';
import { escapeTag, inlineAssets, insertBeforeBodyEnd, type ReadAsset } from './inline.ts';
import { purgeUnusedElements, purgeUnusedVariables, usedTokens } from './purge.ts';

export interface SingleFileOptions {
  /** Split critical CSS into <head>. When false, all CSS goes in <head>. */
  critical: boolean;
}

const STYLESHEET = /<link\b[^>]*\brel=["']?stylesheet["']?[^>]*>/gi;
const STYLE = /<style>([\s\S]*?)<\/style>/gi;
/** Virtual root so beasties resolves hrefs back to our in-memory reader. */
const ROOT = '/__single_file__';

class InMemoryBeasties extends Beasties {
  readonly #read: ReadAsset;
  constructor(read: ReadAsset) {
    super({
      path: ROOT,
      publicPath: '/',
      preload: 'body', // the moved <link> is stripped afterwards; CSS is placed by us
      pruneSource: false, // its pruning loses rules nested in @layer; see critical.ts
      mergeStylesheets: true,
      inlineFonts: true,
      keyframes: 'critical',
      compress: true,
      logLevel: 'warn',
    });
    this.#read = read;
  }
  override readFile(filename: string): string {
    return this.#read(filename.slice(ROOT.length));
  }
}

async function splitCriticalCss(html: string, read: ReadAsset): Promise<string> {
  const fullCss = [...html.matchAll(STYLESHEET)]
    .map(([tag]) => /\bhref=["']?([^"'\s>]+)/i.exec(tag)?.[1])
    .filter((href): href is string => !!href)
    .map(read)
    .join('\n')
    .trim();
  if (!fullCss) return html;
  if (!/<\/head>/i.test(html))
    throw new Error('No </head> in the document: cannot place critical CSS');

  const processed = (await new InMemoryBeasties(read).process(html)).replace(STYLESHEET, '');
  const headEnd = processed.search(/<\/head>/i);
  const head = processed.slice(0, headEnd);
  const beastiesCss = [...head.matchAll(STYLE)].map((m) => m[1] ?? '').join('');
  const { critical } = splitCss(fullCss, beastiesCss);

  const withCritical = `${head.replace(STYLE, '')}<style>${escapeTag(critical, 'style')}</style>${processed.slice(headEnd)}`;
  return insertBeforeBodyEnd(withCritical, `<style>${escapeTag(fullCss, 'style')}</style>`);
}

export async function toSingleFile(
  html: string,
  read: ReadAsset,
  { critical }: SingleFileOptions,
): Promise<string> {
  const scripts = [...html.matchAll(/<script\b[^>]*\bsrc=["']?([^"'\s>]+)/gi)].map((m) =>
    read(m[1] ?? ''),
  );
  const used = usedTokens(html, ...scripts);
  const readPurged: ReadAsset = (href) =>
    href.endsWith('.css')
      ? purgeUnusedVariables(purgeUnusedElements(read(href), used), html, ...scripts)
      : read(href);

  const css = critical ? await splitCriticalCss(html, readPurged) : html;
  return minify(inlineAssets(css, readPurged), {
    collapseWhitespace: true,
    removeComments: true,
    removeRedundantAttributes: true,
    removeScriptTypeAttributes: true,
    removeStyleLinkTypeAttributes: true,
    removeAttributeQuotes: true,
    useShortDoctype: true,
    collapseBooleanAttributes: true,
    decodeEntities: true,
    sortAttributes: true,
    sortClassName: true,
    minifyCSS: false, // already minified by Lightning CSS / beasties
    minifyJS: false, // already minified by Vite
  });
}
