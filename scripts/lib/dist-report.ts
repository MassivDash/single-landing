/**
 * Pure analysis behind the dist gate (scripts/check-dist.ts).
 * Errors are things that break the one file when it's shared (it loads something external, or isn't
 * one file): they fail the gate. Budgets are targets, not limits: Single files are shared by email and
 * Teams rather than served, so a big report is allowed and only gets warnings.
 * 14 kB gzip is the default code target because that fits in the first TCP round trip (initcwnd = 10
 * packets). Inlined images are measured against their own targets, otherwise one photo would make the
 * code target meaningless.
 */
import { brotliCompressSync, constants, gzipSync } from 'node:zlib';

export interface Budget {
  gzipBytes: number;
  brotliBytes: number;
  criticalCssBytes: number;
  /** Total size of all inlined (base64) images. */
  imageBytes: number;
  /** Size of the largest single inlined image. */
  maxImageBytes: number;
}

export interface Report {
  rawBytes: number;
  gzipBytes: number;
  brotliBytes: number;
  criticalCssBytes: number;
  deferredCssBytes: number;
  jsBytes: number;
  imageCount: number;
  imageBytes: number;
  largestImageBytes: number;
  /** The whole file, images included: what people attach and send. */
  fileBytes: number;
  errors: string[];
  warnings: string[];
}

/** Outlook and many company mail servers reject attachments above about 20 MB. */
const EMAIL_LIMIT_BYTES = 20 * 1024 * 1024;
const MB = 1024 * 1024;

/** Tags whose `src|href|srcset|data|poster` attribute makes the browser fetch something. */
const FETCHING_TAG =
  /<(script|link|img|source|iframe|video|audio|embed|object|track|image)\b[^>]*>/gi;
const FETCHING_ATTR = /\s(src|href|srcset|data|poster)\s*=\s*["']?([^"'\s>]+)/gi;
const attr = (tag: string, name: string): string | undefined =>
  new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i')
    .exec(tag)
    ?.slice(1)
    .find((v) => v !== undefined);
const CSS_URL = /url\(\s*["']?([^"')]+)["']?\s*\)/gi;
const isInline = (url: string): boolean => url.startsWith('data:') || url.startsWith('#');

/**
 * <link> relations that only describe the page (for crawlers and share previews): the browser
 * never fetches their href, so an absolute URL there keeps the file self-contained.
 */
const METADATA_RELS = new Set(['canonical']);
const isMetadataLink = (name: string, tag: string): boolean => {
  const rels = (attr(tag, 'rel') ?? '').toLowerCase().split(/\s+/).filter(Boolean);
  return (
    name.toLowerCase() === 'link' && rels.length > 0 && rels.every((r) => METADATA_RELS.has(r))
  );
};

/**
 * Only classic scripts block rendering. A `type` that is neither empty, "module" nor a JavaScript
 * MIME type (e.g. application/ld+json) makes a data block, which the browser never runs.
 */
const isClassicScript = (tag: string): boolean => {
  const type = (attr(tag, 'type') ?? '').trim().toLowerCase();
  return type === '' || /(java|ecma|j|live)script/.test(type);
};

const IMAGE = /data:image\/[\w.+-]+;base64,[A-Za-z0-9+/=]+/g;

const bodyOf = (re: RegExp, html: string): string[] =>
  [...html.matchAll(re)].map((m) => m[1] ?? '');

export function analyze(html: string, budget: Budget): Report {
  const errors: string[] = [];
  const warnings: string[] = [];
  const headEnd = html.search(/<\/head>|<body/i);
  const head = headEnd === -1 ? html : html.slice(0, headEnd);
  const rest = headEnd === -1 ? '' : html.slice(headEnd);

  const styleRe = /<style[^>]*>([\s\S]*?)<\/style>/gi;
  const criticalCss = bodyOf(styleRe, head).join('');
  const deferredCss = bodyOf(styleRe, rest).join('');
  const js = bodyOf(/<script[^>]*>([\s\S]*?)<\/script>/gi, html).join('');

  for (const [tag, name = ''] of html.matchAll(FETCHING_TAG)) {
    if (isMetadataLink(name, tag)) continue;
    for (const [, attrName, url = ''] of tag.matchAll(FETCHING_ATTR)) {
      if (!isInline(url)) errors.push(`External resource: <${name} ${attrName}="${url}">`);
    }
  }
  for (const url of bodyOf(CSS_URL, criticalCss + deferredCss)) {
    if (!isInline(url)) errors.push(`External CSS url(): ${url}`);
  }
  if ([...head.matchAll(/<script\b[^>]*>/gi)].some(([tag]) => isClassicScript(tag))) {
    errors.push('Render-blocking classic <script> in <head>');
  }
  if (!criticalCss) errors.push('No critical CSS found in <head>');

  const images = [...html.matchAll(IMAGE)].map(([uri]) => uri);
  const unique = new Set(images);
  for (const uri of unique) {
    const times = images.filter((i) => i === uri).length;
    if (times > 1) {
      warnings.push(
        `Image inlined ${times} times (${uri.length} B each): embed it once with <img>, not as a CSS background`,
      );
    }
  }

  const buf = Buffer.from(html.replace(IMAGE, ''));
  const report: Report = {
    rawBytes: buf.length,
    gzipBytes: gzipSync(buf, { level: 9 }).length,
    brotliBytes: brotliCompressSync(buf, {
      params: { [constants.BROTLI_PARAM_QUALITY]: 11 },
    }).length,
    criticalCssBytes: Buffer.byteLength(criticalCss),
    deferredCssBytes: Buffer.byteLength(deferredCss),
    jsBytes: Buffer.byteLength(js),
    imageCount: unique.size,
    imageBytes: images.reduce((sum, uri) => sum + uri.length, 0),
    largestImageBytes: Math.max(0, ...images.map((uri) => uri.length)),
    fileBytes: Buffer.byteLength(html),
    errors,
    warnings,
  };

  const over = (label: string, actual: number, limit: number, hint = ''): void => {
    if (actual > limit) warnings.push(`${label} ${actual} B > budget ${limit} B${hint}`);
  };
  over('gzip', report.gzipBytes, budget.gzipBytes);
  over('brotli', report.brotliBytes, budget.brotliBytes);
  over('critical CSS', report.criticalCssBytes, budget.criticalCssBytes);
  over(
    'largest image',
    report.largestImageBytes,
    budget.maxImageBytes,
    ' (compress it: WebP/AVIF, smaller dimensions)',
  );
  over('images', report.imageBytes, budget.imageBytes);
  if (report.fileBytes > EMAIL_LIMIT_BYTES) {
    warnings.push(
      `The file is ${(report.fileBytes / MB).toFixed(1)} MB: many email systems reject attachments over 20 MB. ` +
        'Share it through Teams, OneDrive or SharePoint instead.',
    );
  }
  return report;
}

/** dist/ must hold exactly one file: index.html. */
export function checkFiles(files: readonly string[]): string[] {
  return files.length === 1 && files[0] === 'index.html'
    ? []
    : [`dist/ must contain only index.html, found: ${files.join(', ') || '(nothing)'}`];
}

const kb = (n: number): string => `${(n / 1024).toFixed(2).padStart(7)} kB`;
const mb = (n: number): string => `${(n / MB).toFixed(2).padStart(7)} MB`;
const list = (items: readonly string[]): string => `  - ${items.join('\n  - ')}`;

function verdict(r: Report): string {
  const warned = r.warnings.length
    ? `⚠ warnings (the file still works; make it smaller if you can):\n${list(r.warnings)}\n\n`
    : '';
  if (r.errors.length) return `${warned}✖ dist check failed:\n${list(r.errors)}`;
  return `${warned}✔ dist/index.html is a single self-contained file${r.warnings.length ? '' : ' within budget'}`;
}

export function formatReport(r: Report, budget: Budget): string {
  const lines = [
    `file         ${mb(r.fileBytes)}  (what you share)`,
    `code raw     ${kb(r.rawBytes)}`,
    `code gzip    ${kb(r.gzipBytes)}  (budget ${kb(budget.gzipBytes).trim()})`,
    `code brotli  ${kb(r.brotliBytes)}  (budget ${kb(budget.brotliBytes).trim()})`,
    `critical css ${kb(r.criticalCssBytes)}  (budget ${kb(budget.criticalCssBytes).trim()})`,
    `body css     ${kb(r.deferredCssBytes)}  (full sheet, end of <body>)`,
    `js           ${kb(r.jsBytes)}`,
    `images       ${kb(r.imageBytes)}  (${r.imageCount} inlined, largest ${kb(r.largestImageBytes).trim()}; ` +
      `budget ${kb(budget.imageBytes).trim()} total, ${kb(budget.maxImageBytes).trim()} each)`,
    '',
    verdict(r),
  ];
  return lines.join('\n');
}
