/**
 * Post-build CLI (I/O wiring only; logic lives in lib/single-file.ts):
 * .build/ (Vite output) -> dist/index.html.
 *
 * CRITICAL=0 npm run build  -> skip the critical CSS split; all CSS goes in <head>.
 */
import { readFileSync } from 'node:fs';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join, relative, resolve } from 'node:path';
import { toSingleFile } from './lib/single-file.ts';

const BUILD = resolve('.build');
const DIST = resolve('dist');

const read = (href: string): string => {
  const file = join(BUILD, href.replace(/^\//, ''));
  if (relative(BUILD, file).startsWith('..')) throw new Error(`Asset outside build dir: ${href}`);
  return readFileSync(file, 'utf8');
};

const html = await toSingleFile(await readFile(join(BUILD, 'index.html'), 'utf8'), read, {
  critical: process.env['CRITICAL'] !== '0',
});

await rm(DIST, { recursive: true, force: true });
await mkdir(DIST, { recursive: true });
await writeFile(join(DIST, 'index.html'), html);
console.warn(`dist/index.html  ${(Buffer.byteLength(html) / 1024).toFixed(2)} kB`);
