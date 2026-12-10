# GitHub Pages Deploy Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Publish the app at https://moishe.github.io/life-x-slime/ via a GitHub Actions workflow that builds and deploys on every push to `main`.

**Architecture:** A `vite.config.ts` prefixes asset URLs with `/life-x-slime/` for production builds only. A workflow runs typecheck, unit tests and the build on `ubuntu-latest`, uploads `dist/`, and deploys with the official Pages actions. Pages is enabled on the repo with the "GitHub Actions" source.

**Tech Stack:** Vite 6, Vitest 3, GitHub Actions (`actions/checkout`, `actions/setup-node`, `actions/configure-pages`, `actions/upload-pages-artifact`, `actions/deploy-pages`).

**Spec:** `docs/superpowers/specs/2026-12-09-github-pages-deploy-design.md`

## Global Constraints

- Base path is exactly `/life-x-slime/`.
- Dev server and Playwright suite keep serving at `/`.
- GPU and Playwright suites do not run in CI.
- No build output committed.

## Review Focus

- A fresh clone with no `dist/`: the build test must create its own output dir and not depend on a prior build. Covered in Task 1 by building into a temp dir.
- `npm run dev` after the config lands: the app must still load at `http://localhost:5173/`. Verified in Task 1 by a dev-server smoke check.
- The workflow must not run on pushes to other branches. Covered by the `on.push.branches: [main]` trigger in Task 2.
- A failing unit test must block the deploy. Covered by ordering test before build in one job in Task 2.
- Webcam capture on the deployed site needs HTTPS. Pages provides it; verified by loading the live URL in Task 3.

---

### Task 1: Vite base path for production builds

**Files:**
- Create: `vite.config.ts`
- Test: `tests/unit/build-base.test.ts`

**Interfaces:**
- Produces: `vite build` emits `dist/index.html` whose script and stylesheet URLs start with `/life-x-slime/assets/`.

- [ ] **Step 1: Write the failing test**

```ts
import { describe, it, expect } from 'vitest';
import { build } from 'vite';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

describe('production build', () => {
  it('serves assets under the GitHub Pages base path', async () => {
    const outDir = await mkdtemp(join(tmpdir(), 'life-x-slime-build-'));
    try {
      await build({ logLevel: 'silent', build: { outDir, emptyOutDir: true } });
      const html = await readFile(join(outDir, 'index.html'), 'utf8');
      const urls = [...html.matchAll(/(?:src|href)="([^"]+)"/g)].map((m) => m[1]).filter((u) => !u.startsWith('data:'));
      expect(urls.length).toBeGreaterThan(0);
      for (const u of urls) expect(u).toMatch(/^\/life-x-slime\/assets\//);
    } finally {
      await rm(outDir, { recursive: true, force: true });
    }
  }, 60_000);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run --project unit tests/unit/build-base.test.ts`
Expected: FAIL, URLs begin with `/assets/`.

- [ ] **Step 3: Create `vite.config.ts`**

`defineConfig(({ command }) => ({ base: command === 'build' ? '/life-x-slime/' : '/' }))` with a comment explaining the dev server stays at `/` for the Playwright suite.

- [ ] **Step 4: Run tests to verify they pass**

Run: `npm run typecheck && npm test`
Expected: all unit tests PASS, output pristine.

- [ ] **Step 5: Dev server smoke check**

Run: `npx vite --port 5199 --strictPort` in the background, then `curl -s http://localhost:5199/ | grep -c '/src/main.ts'`
Expected: `1`. Stop the server.

- [ ] **Step 6: Commit**

```bash
git add vite.config.ts tests/unit/build-base.test.ts docs/superpowers
git commit -m "Serve production builds under /life-x-slime/"
```

### Task 2: Deploy workflow

**Files:**
- Create: `.github/workflows/deploy.yml`

**Interfaces:**
- Consumes: `npm run typecheck`, `npm test`, `npm run build` producing `dist/`.

- [ ] **Step 1: Write the workflow**

Trigger `on: push: branches: [main]` plus `workflow_dispatch`. Permissions `contents: read`, `pages: write`, `id-token: write`. Concurrency group `pages`, no cancel-in-progress. One job `deploy` on `ubuntu-latest` with environment `github-pages` and `url: ${{ steps.deployment.outputs.page_url }}`. Steps: checkout v7, setup-node v7 with `node-version: 24` and `cache: npm`, `npm ci`, `npm run typecheck`, `npm test`, `npm run build`, configure-pages v6, upload-pages-artifact v5 with `path: dist`, deploy-pages v5 with `id: deployment`. Use current majors built for Node 24: deploy-pages v4 cannot find the uploaded artifact when the runner forces it onto Node 24.

- [ ] **Step 2: Validate the YAML**

Run: `node -e "require('yaml')"` is not available; instead `npx --yes yaml-lint .github/workflows/deploy.yml` or `python3 -c "import yaml,sys; yaml.safe_load(open('.github/workflows/deploy.yml'))"`
Expected: no error.

- [ ] **Step 3: Commit**

```bash
git add .github/workflows/deploy.yml
git commit -m "Deploy to GitHub Pages from main"
```

### Task 3: Enable Pages, push, verify

- [ ] **Step 1: Enable Pages with the Actions source**

Run: `gh api -X POST repos/Moishe/life-x-slime/pages -f build_type=workflow`
Expected: JSON with `"build_type": "workflow"`.

- [ ] **Step 2: Push**

Run: `git push origin main`

- [ ] **Step 3: Watch the run**

Run: `gh run watch $(gh run list --workflow deploy.yml --limit 1 --json databaseId --jq '.[0].databaseId') --exit-status`
Expected: exit 0.

- [ ] **Step 4: Verify the live site**

Run: `curl -sI https://moishe.github.io/life-x-slime/ | head -1` and `curl -s https://moishe.github.io/life-x-slime/ | grep -o 'src="[^"]*"'`
Expected: `HTTP/2 200` and a script URL under `/life-x-slime/assets/`.
