---
name: delivering-batches
description: Plans and runs a large batch of Perfect Design work with several agents, from one complete backlog through scoped worktree tasks and a serial landing queue to one combined review. Use when the user asks to fix all open items, close an audit backlog, work through many components at once, or prepare a release with more than two parallel tasks. Not for one component (use developing-components), for finding the gaps (use auditing-components) or for the tag and npm steps (use releasing-components).
---

# Delivering a batch

`collab` runs the tasks. The global skill `coordinating-agent-branches` holds its commands. This skill holds what is specific to this repository.

## 1. Collect the whole backlog first
The user wants one complete delivery, not a new list of gaps after each release.
- Read the newest `reports/component-audit-*.md`, the "left alone" notes of earlier workers, documented limits in `*.docs.ts`, known-defect lists in `src/__tests__` (`KNOWN`, `KNOWN_NOOP`, `UNDECLARED`), open issues, Dependabot alerts and `pnpm outdated -r`.
- Confirm each item in the code. Reports contain errors: some items are already fixed, some name the wrong component.
- Give each item a task, or a recorded reason why it is not built. Tell the user about each item that is not built.

## 2. Slice
- One task owns whole component folders. Two tasks that need one file run in sequence.
- Land shared helpers, tokens and types on `main` before the first task starts.
- `labelKeys.ts`, group barrels and `ConfigProvider.docs.ts` are `shared` in `.collab.yaml`. Expect small conflicts there and keep both sides.
- Workers do not commit generated files. The lead runs `pnpm generate:llms` after the last landing.
- Changes that touch most folders, for example a new text helper, run last and alone.

## 3. Brief each worker
- Name the worktree, the scope, the findings, the shared helpers and the rule files to read.
- Ask for a failing test before each fix, and for one line per finding: fixed, dropped or not done, with the reason.
- Ask for each behaviour change that an app can notice. These lines become the upgrade notes.
- Tell the worker to run only its folders and `src/__tests__` with `--maxWorkers=2`. The landing runs the full suite.
- Tell the worker to write files with the Write tool. A heredoc in a compound command can raise a permission prompt that nobody sees.

## 4. Land
- Land one task at a time. Each landing runs the full suite on the rebased tree.
- Do not start another full suite during a landing. More than one overloads the machine and causes false timeouts.
- After an update to a queued task, run `collab unsubmit`, sync and submit again.
- Make a commit depend on the test result (`tests && git commit`). Do not chain them with `;`.

## 5. Check the combined result
Tasks that pass alone can fail together. On the combined tree:
1. Run `pnpm generate:llms` and `pnpm check:examples`.
2. Get one independent review of the full diff. Ask it for defects between tasks, changed defaults and missing docs.
3. Run `validating-components` at level 3, with all engines and the packs `workbench` and `terminal`.
4. Empty the known-defect lists that the batch fixed.
5. Write the changelog from the worker reports. Check that each named prop exists.

## Report
State what is on `main`, what is pushed and what is released as three separate facts. List each item that is not built, with its reason. Correct an earlier wrong statement in plain words.
