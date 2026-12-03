import { defineConfig } from 'vitest/config';
import { sharedAlias } from './vite.shared.ts';
export default defineConfig({
  resolve: { alias: sharedAlias },
  test: { include: ['apps/*/src/**/*.test.ts', 'packages/*/src/**/*.test.ts'] },
});
