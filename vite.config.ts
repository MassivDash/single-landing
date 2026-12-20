import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vitest/config';

// Vite produces a normal multi-file build in .build/.
// scripts/bundle.ts then extracts critical CSS and inlines everything into dist/index.html.
export default defineConfig({
  plugins: [tailwindcss()],
  build: {
    outDir: '.build',
    emptyOutDir: true,
    target: 'es2022',
    cssCodeSplit: false,
    // Inline every imported asset (images, fonts) as a data: URI.
    assetsInlineLimit: () => true,
    modulePreload: false,
    reportCompressedSize: false,
    rollupOptions: {
      output: { codeSplitting: false },
    },
  },
  test: {
    environment: 'happy-dom',
    include: ['src/**/*.test.ts', 'scripts/**/*.test.ts'],
    passWithNoTests: false,
    restoreMocks: true,
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts', 'scripts/lib/**/*.ts'],
      // Entry points are wiring only (no logic) and are exercised by `npm run build`.
      exclude: ['**/*.test.ts', 'src/main.ts'],
      reporter: ['text-summary', 'text', 'html'],
      // Project rule: every file must stay at or above 80%. Raise, never lower.
      thresholds: { perFile: true, lines: 80, functions: 80, branches: 80, statements: 80 },
    },
  },
});
