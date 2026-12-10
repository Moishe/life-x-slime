import { defineConfig } from 'vite';

// Production builds are published at https://moishe.github.io/life-x-slime/,
// so built asset URLs need that prefix. The dev server stays at `/` because
// the Playwright suite navigates with absolute paths.
export default defineConfig(({ command }) => ({
  base: command === 'build' ? '/life-x-slime/' : '/',
}));
