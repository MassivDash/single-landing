/**
 * Build gate (CLI wiring only; logic lives in lib/dist-report.ts).
 * Fails if dist/ is not exactly one self-contained HTML file; the package.json "budget" only warns.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { analyze, type Budget, checkFiles, formatReport } from './lib/dist-report.ts';

const dist = resolve('dist');
const { budget } = JSON.parse(readFileSync('package.json', 'utf8')) as { budget: Budget };
const report = analyze(readFileSync(join(dist, 'index.html'), 'utf8'), budget);
report.errors.unshift(...checkFiles(readdirSync(dist, { recursive: true }).map(String)));

console.warn(formatReport(report, budget));
if (report.errors.length) process.exit(1);
