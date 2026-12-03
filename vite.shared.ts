import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

const r = (p: string) => fileURLToPath(new URL(p, import.meta.url));

export const sharedAlias = {
  '@ui': r('./packages/ui/src/index.ts'),
  '@tokens': r('./packages/design-tokens'),
};

export function appConfig(app: string) {
  return defineConfig({
    root: r(`./apps/${app}`),
    base: './',
    plugins: [react()],
    resolve: { alias: sharedAlias },
    publicDir: r(`./apps/${app}/public`),
    build: { outDir: r(`./dist/${app}`), emptyOutDir: true },
    server: { host: true },
  });
}
