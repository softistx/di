# Declared divergences

## Declared divergences from nxgt-data

- `tsconfig.base.json` is nxgt-data's strict one (not nxgt-telemetry's, which
  still carries `experimentalDecorators`: this library's premise is that it does
  not need them).
- `ci.yml` and `nightly.yml`: no service caches, no `push` trigger, no
  affected selection (two coupled packages: a change to either is the whole
  workspace), a 15-minute timeout against nxgt-data's 25 since there are no
  services to start. The `newest-peers` job lives in `nightly.yml`; it is
  nxgt-data's minus the service steps, and `scripts/newest-peers.ts` and its
  spec are byte copies of nxgt-data's. The job rewrites every manifest that
  installs a peer to the newest end of its range (`hono` `^4.8.0` in
  `@softistx/di-hono`, `typescript` `^6.0.3`), deletes `bun.lock`, installs,
  then builds, typechecks, tests and verifies the artifacts. Run on
  2026-10-06 it resolved hono 4.13.13 and TypeScript 6.0.3 and passed. It is
  informational, not a required check: an upstream release can turn it red
  with no change here. Run the script on a throwaway checkout, never commit
  what it writes. It leaves out Biome and the changeset check.
- No `check-nxgt-versions`, `meilisearch`, `redis` or `seaweedfs` scripts: they
  serve nxgt-data's servers and packages.
- `typecheck` adds `typecheck:consumer`.
- `.github/workflows/deprecate.yml` is nxgt-telemetry's, with its name regex
  widened to `@(nxgt|softistx)/` so that the `@softistx` packages can be
  deprecated too (nxgt-data has none). `nxgt-versions.yml` is dropped along with
  `check-nxgt-versions`. The CI timeout is 15 minutes, against nxgt-data's 25,
  since there are no services to start.
- The artifact probe and the verify temp folder are named `nxgt-di-*`
  (`scripts/artifacts/install.ts`, `scripts/verify-artifacts.ts`), not
  `nxgt-data-*`.
- `scripts/artifacts/consumer.ts` and `consumer.spec.ts` are alxia's, without
  its list of known upstream failures; `verify-artifacts.ts` runs it last.
