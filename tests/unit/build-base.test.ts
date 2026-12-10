import { describe, it, expect } from 'vitest';
import { build } from 'vite';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// The app is published at https://moishe.github.io/life-x-slime/, so a
// production build must reference its assets under that base path.
describe('production build', () => {
  it('serves assets under the GitHub Pages base path', async () => {
    const outDir = await mkdtemp(join(tmpdir(), 'life-x-slime-build-'));
    try {
      await build({ logLevel: 'silent', build: { outDir, emptyOutDir: true } });
      const html = await readFile(join(outDir, 'index.html'), 'utf8');
      const urls = [...html.matchAll(/(?:src|href)="([^"]+)"/g)]
        .map((m) => m[1])
        .filter((u) => !u.startsWith('data:'));
      expect(urls.length).toBeGreaterThan(0);
      for (const u of urls) expect(u).toMatch(/^\/life-x-slime\/assets\//);
    } finally {
      await rm(outDir, { recursive: true, force: true });
    }
  }, 60_000);
});
