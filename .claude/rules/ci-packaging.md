---
paths:
  - ".github/**"
  - "scripts/**"
  - "package.json"
  - "pnpm-workspace.yaml"
  - "packages/ui/package.json"
  - "packages/ui/vite.config.ts"
  - "packages/ui/tsconfig*.json"
---

# CI, dependencies and the published package

## The package
- The source passing its checks does not prove the package. Run `pnpm check:consumer` after a change to the build, the exports, a generic prop or a peer range. It installs the packed library in a strict app.
- Run it with `--peers min` and `--peers latest`. An app can already have a newer peer than this repository. CI blocks on the oldest peers and only warns on the newest.
- A peer range states what works. Before you use a newer peer feature, raise the range or make the feature optional and document the version.
- Each exported path needs a module, types and a `default` condition. A new CSS file or entry goes into `exports` and into `scripts/fixtures/consumer/`.
- The declarations must compile with `nodenext`, `exactOptionalPropertyTypes` and without `skipLibCheck`.

## Dependencies
- Runtime dependencies are fixed (`AGENTS.md`). For a development dependency, take a version that is at least 7 days old.
- After an update of reka-ui, run the full suite and the browser behaviour tests. Its minor versions change focus timing and add props, and `docs-contract` fails until the docs list these props.
- Run `pnpm generate:llms` after an update that adds a prop or an export.

## Workflows
- Pin each action to a commit. Give write access only to the job that needs it.
- Do not run the same check twice. A check that does not depend on the locale runs in the UTC job only.
- Each job has a timeout. Use separate concurrency groups for CI, Pages and releases, or one run cancels another.
- A failed npm publish must fail the run.
- A split of a stage over more runners makes the wait shorter. It does not save CI minutes.

## Scripts
- Resolve paths from the script file or its own tsconfig. A path into the main checkout makes a script in a worktree check the wrong code, and in CI check nothing.
- A check that finds no input must fail. After you write a check, break the code on purpose and see the check fail.
- Generated files (`design-system.md` has the list) are regenerated, never merged by hand. A stale `docs/src/generated/exports.json` shows as "Cannot find name" in `pnpm check:examples`.
- `playwright install` deletes the browsers of other projects. Set `PLAYWRIGHT_SKIP_BROWSER_GC=1` first.
