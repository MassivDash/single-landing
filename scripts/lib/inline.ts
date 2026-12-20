/**
 * Pure helpers for turning Vite's multi-file output into one HTML document.
 * Kept free of I/O so they are unit-tested (inline.test.ts).
 */

/**
 * Make code safe to inline: it must not close its own tag early, and (for scripts) must not
 * contain `<!--`, which can push the HTML parser into the "double-escaped" script state.
 * `<\/` and `<\x21` mean the same as `</` and `<!` inside JS strings, templates and regexes
 * (`\x21` rather than `\!`, which is a SyntaxError in unicode-mode regexes).
 */
export function escapeTag(code: string, tag: 'script' | 'style'): string {
  const closed = code.replace(new RegExp(`</(${tag})`, 'gi'), '<\\/$1');
  return tag === 'script' ? closed.replaceAll('<!--', '<\\x21--') : closed;
}

const attr = (tag: string, name: string): string | undefined =>
  new RegExp(`\\s${name}\\s*=\\s*["']?([^"'\\s>]+)`, 'i').exec(tag)?.[1];

/** Insert `fragment` just before the last </body>, or append it when there is none. */
export function insertBeforeBodyEnd(html: string, fragment: string): string {
  const end = html.toLowerCase().lastIndexOf('</body>');
  return end === -1 ? html + fragment : html.slice(0, end) + fragment + html.slice(end);
}

export type ReadAsset = (href: string) => string;

/**
 * Replace every <link rel="stylesheet"> with an inline <style> at the same position,
 * and every <script src> with an inline script moved to the end of <body>.
 */
export function inlineAssets(html: string, read: ReadAsset): string {
  const scripts: string[] = [];

  let out = html.replace(/<noscript>\s*(<link[^>]*>)\s*<\/noscript>/gi, '');

  out = out.replace(/<link\b[^>]*>/gi, (tag) => {
    const rel = attr(tag, 'rel');
    const href = attr(tag, 'href');
    if (rel === 'stylesheet' && href) return `<style>${escapeTag(read(href), 'style')}</style>`;
    // Preload/modulepreload hints are meaningless when nothing is fetched.
    if (rel === 'preload' || rel === 'modulepreload') return '';
    return tag;
  });

  out = out.replace(/<script\b[^>]*\bsrc\s*=[^>]*>\s*<\/script>/gi, (tag) => {
    const src = attr(tag, 'src');
    if (!src) return tag;
    const type = attr(tag, 'type') === 'module' ? ' type="module"' : '';
    scripts.push(`<script${type}>${escapeTag(read(src), 'script')}</script>`);
    return '';
  });

  return insertBeforeBodyEnd(out, scripts.join(''));
}
