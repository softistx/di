# CI and the nightly run

CI runs the same, in this order, with no service container.

CI stays light (owner, 2026-11-05). `ci.yml` is one job on pull requests only:
Biome, `lint:promises`, build, typecheck, tests, `verify:artifacts` and the changeset check.
There are two packages and `di-hono` peers `di`, so a change to either is the
whole workspace: no affected selection (`scripts/affected.ts`), the job runs
everything. `nightly.yml` (07:23 UTC on `develop`, and `workflow_dispatch`)
holds what installs outside the lock: `newest-peers` (restore-only Bun cache,
`save-cache: 'false'`), beside `full`, which runs on the lock and is the one
job that **saves** the Bun cache, so each night warms the cache develop's pull
requests restore. `alert` opens or updates one "Nightly run failed" issue, and
closes it on the next green run.
