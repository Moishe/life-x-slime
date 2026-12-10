# GitHub Pages deploy — design

## Intent
Publish the app at https://moishe.github.io/life-x-slime/ so it is usable on the web,
(because the Moishe.github.io site has a custom domain, GitHub serves it at
https://www.moishelettvin.com/life-x-slime/ and redirects the github.io URL there),
built and deployed automatically from this repo whenever `main` changes.

## Goals
- Every push to `main` builds and deploys the current app.
- No build output committed to git.
- Local dev server and the existing test suites keep working.

## Non-goals
- Custom domain or copying into the Moishe.github.io site.
- Running GPU or Playwright suites in CI (runners have no WebGPU).

## Constraints
- The app is served under the `/life-x-slime/` subpath, so built asset URLs must be
  prefixed. Nothing in `src/` uses absolute URLs; shaders are inlined via `?raw`.
- Webcam capture needs a secure origin; GitHub Pages serves HTTPS.

## Approaches
1. **GitHub Actions workflow deploying to Pages (chosen).** Builds on push, uploads
   `dist/`, deploys with the official Pages actions. No artifacts in git.
2. `gh-pages` branch pushed by a script. Puts build output in history and needs a
   manual step per deploy. Rejected.

## Decisions
- Add `vite.config.ts` that sets `base: '/life-x-slime/'` for `vite build` only. The
  dev server keeps `/` so the Playwright suite, which navigates with absolute paths,
  is untouched.
- Add `.github/workflows/deploy.yml`: on push to `main`, `npm ci`, typecheck, unit
  tests, build, upload `dist/`, deploy.
- Test: a unit test runs `vite build` to a temp dir and asserts the emitted
  `index.html` references assets under `/life-x-slime/`.
- Enable Pages on the repo via the GitHub API with source "GitHub Actions".

## Left to the builder
- Exact action versions and Node version in the workflow.
