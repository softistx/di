# AGENTS.md

Instructions for any coding agent working in `di`.

## What this repository is

A dependency-injection container for **applications** built on the nxgt
packages, published under `@softistx/*`, public on npmjs and nowhere else (owner,
2026-11-19).
Applications are its only consumers: no `@nxgt/*` library package depends on it.

`@softistx/di` and `@softistx/di-hono` were `@nxgt/di` and `@nxgt/di-hono`,
public on npm. On 2026-11-04 they moved to `@softistx`; the old names on npm
are deprecated and get no new release. The `@softistx` names are public on
npmjs since their first `publish.yml` release.

| package | what it is |
| --- | --- |
| `@softistx/di` | the core: typed Tokens, a Container whose type grows with each `provide`, lifetimes, Scopes, Slots, disposal. **No dependency at all**, and no `reflect-metadata` |
| `@softistx/di-hono` | a Hono middleware: a lazy Scope per request on `c.var.scope`, disposed in `finally`, and `expose` to put resolved values on `c.var` |

The vocabulary (Token, Provider, Container, Scope, Slot, Captive dependency...)
is in [CONTEXT.md](./CONTEXT.md); use those words. The decisions are in
[docs/adr/](./docs/adr): typed Tokens rather than decorators (0001), and the
Token's name as the type-level key (0002). A change that contradicts one needs a
new ADR, not a quiet edit.

It is **Bun-first**: ESM, tested with `bun test`, no Bun-only API in the library.

## Layering

`@softistx/di` depends on nothing. `@softistx/di-hono` depends on it as a peer
(`workspace:^`), and on Hono as a peer (`^4.8.0`, with `hono` pinned exactly
as a devDependency, as nxgt-telemetry's `telemetry-hono` does). Never the other
way round, and never a cycle: `@softistx/di` names no integration, except that
`DiErrorCode` lists each integration's codes (`DI_SCOPE_NOT_MOUNTED`) so their
errors can extend `DiError`. Siblings depend on each other by `workspace:^`.

`@alxia/di` is built in the alxia repository, not here.

## Invariants

Each of these is a promise in the public API, and a spec or a type test proves
it. A change that weakens one is a breaking change, even when every spec stays
green.

- **A promised compile error has a type test, and the test has a probe.**
  The API promises that these fail to compile: a missing Token, a Provider
  declared before its dependencies, an unfilled Slot, a duplicate Token name, a
  Captive dependency (a transient counts by its declared `bound`), and `use` of
  a Module whose requirements are missing. Each `@ts-expect-error` needs a
  positive case beside it showing the same code compiles when it is correct.
  Without one, it can pass for the wrong reason.
- **No decorators and no `reflect-metadata`** (ADR 0001). Applications compile
  with `experimentalDecorators`, so a decorator-based API breaks there.
- **`get` and `resolve` always return a Promise.** That includes a Slot and a
  cached singleton. A synchronous fast path in the public types would break
  every caller the day a factory becomes async.
- **Disposal runs in reverse creation order and includes transients.** Whoever
  resolved a value owns it. Disposing twice does nothing, and resolving after
  disposal rejects. A Scope's disposal never touches singletons. When a
  Provider names no `dispose`, the value's `Symbol.asyncDispose` is called, and
  failing that its `Symbol.dispose`.
- **A factory that fails is not cached, and concurrent resolves share one
  in-flight promise.**
- **`override` never mutates.** It returns a new Container, and the original
  resolves exactly as before.
- **`@softistx/di-hono`'s Scope is lazy and always disposed of.** A request that
  resolves nothing creates no Scope and never calls `slots`; one that does has
  its Scope disposed of after `next()`, whether the handler returned or threw,
  and a disposal failure goes to `onDisposeError`, never into the response.
  `expose` finds the Scope of its own `di` only (a `WeakMap` keyed by the
  Context), never whatever is on `c.var.scope`.
- **The type checker stays affordable.** `packages/di/test/types/stress.ts`
  (60 Providers mixing every lifetime, Slots and two Modules) must not hit
  TS2589. Its cost when slice 4 landed: 92,089 instantiations (`tsc
  --extendedDiagnostics` on that file alone, from a temp tsconfig extending
  `tsconfig.base.json` with `noEmit`). A change that raises it by more than
  about 20% says why in its commit.

## The green bar

```sh
bun install
bunx biome ci
bun run lint:promises    # no un-awaited promise, above all an assertion
bun run build            # before typecheck: every `exports` points at dist/
bun run typecheck        # packages, scripts, and test/consumer, with bun check
bun run test
bun run verify:artifacts # packs, installs and imports every declared subpath
bun run changeset:status # on a branch cut from develop
```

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

## Traps

- **The type tests run twice.** `packages/*/test/types` is typechecked by each
  package under the strict `tsconfig.base.json`, and again by
  `test/consumer/tsconfig.json`, an application's looser config
  (`experimentalDecorators`, `emitDecoratorMetadata`, `noImplicitAny: false`, no
  `exactOptionalPropertyTypes`). A conditional type that resolves under one and
  not the other is the bug this catches. Do not add the strict flags to the
  consumer config.
- **Order and captive checks on an annotated factory need `strictFunctionTypes`.**
  A factory whose parameter is annotated with a `Resolver` is checked through
  function-parameter variance. Every consumer app compiles with `strict: true`,
  and so does `test/consumer`. Under `strictFunctionTypes: false` an annotation
  can claim a Token that is provided later. The captive refusal still holds, but
  provide order does not. Do not remove `strict` from the consumer config.
- **`@softistx/di-hono` runs against `@softistx/di`'s `dist/`.** Its specs and type
  tests import `@softistx/di` through the workspace link, whose `exports` point at
  `dist/`. After changing `packages/di/src`, run `bun run build` before testing
  `di-hono`, or it tests the previous build.
- **Source imports carry no extension** (`'./token'`, never `'./token.js'`).
  Consumers may resolve as a bundler does or under `nodenext`: `build.ts` emits
  the declarations with `Bun.build({ dts: true })`, which adds the `.js` Node
  needs, fails on a relative specifier left without one, and removes the
  `.aot.ts` files `dts` writes beside the JavaScript. No declaration maps ship,
  and there is no `tsconfig.build.json`: what ships is what the entry points
  reach.
- **`typecheck` is `bun check --no-script`** (the root `check` script is Biome
  and would shadow the built-in). `typescript` stays a devDependency for
  editors, `tsconfig` and the artifact checks that run `tsc` as a consumer does.
- **A package is public from its first commit: never `"private": true`;
  `accessProblems` refuses it.**
- **The skeleton is nxgt-data's.** The shared root files are byte-for-byte
  copies; fix a drift in nxgt-data first. The `diff` loop is in the
  `nxgt-monorepo:lay-out-a-library-monorepo` skill.
- **A build that exits 0 is not evidence the artifact loads.**
  `bun run verify:artifacts` packs every package, installs the tarballs as a
  consumer does, and runs these stages in order, stopping at the first that
  fails (`scripts/verify-artifacts.ts` only sequences them; each lives in
  `scripts/artifacts/`, one module per responsibility, a spec beside each pure
  one): `packages.ts` reads the workspace, `tarball.ts` a tarball's entries,
  `manifest.ts` its dependency fields, `registry.ts` asks npmjs, then `stale.ts`,
  `install.ts`, `load.ts`, `classes.ts`, `imports.ts` (which `declarations.ts`
  serves), `types.ts` (with `resolve-types.ts`), `load.ts` again for the bins,
  `emit.ts` and `consumer.ts`.
  - `manifest.ts` rejects a `link:`, `file:` or `workspace:` a consumer cannot
    resolve, a required peer on no registry, an exact pin on a sibling, a
    package listing itself, a licence other than MIT or no `LICENSE`, a `files`
    entry the tarball holds nothing under, test code shipped (`tarball.ts` also refuses a `.aot.ts`), and a scoped
    package whose `publishConfig` is not
    `{ registry: "https://registry.npmjs.org", access: "public" }`. `siblings.ts` holds the
    sibling-range rule: a sibling range must be exactly the one its
    `workspace:` spec produces beside the sibling's version in the workspace,
    which is what a stale `bun.lock` gets wrong. `@softistx/di-hono`'s `workspace:^`
    peer on `@softistx/di` passes it with the current `bun.lock`.
  - `imports.ts` fails a built import (the `.js` through Bun's scanner, the
    `.d.ts` through `declarations.ts`) of a package the manifest does not
    declare in `dependencies`, `peerDependencies` or `optionalDependencies`;
    a sibling listed only as a devDependency loads in the install and fails
    for a consumer. `types.ts` fails a declaration import whose types do not
    reach a consumer (the package's own, or an `@types` package it declares).
  - `emit.ts` emits the declarations of each package's `test/declarations/*.ts`
    against the install under a consumer's strict settings (TS2883 when an
    inferred type names one the entry does not export), under `bundler` and
    under `nodenext`.
  - `consumer.ts` type-checks one consumer of every declared subpath with
    `skipLibCheck: false`, under `nodenext` and `bundler`. An error in a
    `@softistx` package or in the probe fails; one inside a third-party package
    is counted and printed.
  - An unbuilt package stops at the first stage with `<package>: no dist/`.
  These modules and their specs, and `verify-artifacts.ts`, follow nxgt-data's;
  fix a shared defect in nxgt-data first. `consumer.ts` and its spec are
  alxia's (see below).

## Releases: public on npmjs, through `publish.yml`

- **Every package is public on npmjs and nowhere else** (owner, 2026-11-19):
  `publishConfig` is `{ "registry": "https://registry.npmjs.org", "access":
  "public" }`, held by `verify:artifacts` (`accessProblems`), and
  `.changeset/config.json` says `public`. Never published to npm.softistx.com
  or GitHub Packages, and never to two registries (dual publishing once gave
  one version different bytes per registry). There is no `bunfig.toml` and no
  `.npmrc`: dependencies install from npmjs, and there is no token on the
  laptop, so publishing is for CI. A registry that proxies npmjs keeps working
  for consumers.
- **`publish.yml` is the one workflow that publishes**, with the org secret
  `NPM_TOKEN` (no `environment`, no repository secret), on `push: tags` (`v*`,
  `**@*`), `release: published` and `workflow_dispatch`, with concurrency group
  `publish-<sha>`. It refuses a commit that is not an ancestor of `develop`,
  builds, runs `verify:artifacts`, then `scripts/publish.ts`. Its
  `save-cache: 'false'` on every `setup` use stops the cache post-save from
  hanging. `release.yml` only opens the Version PR (`chore: version
  packages`); merging it publishes nothing. A release: merge the Version PR,
  then from an up-to-date `develop` run `bunx changeset tag && git push
  --follow-tags` (or `gh release create <pkg>@<ver> --verify-tag`); a tag
  pushed by `GITHUB_TOKEN` triggers nothing. Push the tags in small groups
  (GitHub fires nothing when more than 3 tags are pushed at once). Its
  `close-issues` job closes the issues the published versions fixed.
- **`bun publish`, not `changeset publish`.** `scripts/publish.ts` (with
  `scripts/publish/*`) packs each package once, publishes that tarball in
  dependency order, and skips a version already on npmjs (`isPublished`: a 404
  means not published, any other failure throws). An E409 "previously staged"
  and a 403 "previously published" count as published. After a publish the tarball's sha512 is compared with
  npmjs's `dist.integrity` (a difference warns). Each publish gets a throwaway
  bunfig that reads `$NPM_TOKEN`; nothing is written to `~/.npmrc`.
  `PUBLISH_DRY_RUN=1` adds `--dry-run`: a dry run needs no token (it reads
  npmjs anonymously), makes no git tag and writes no `$GITHUB_OUTPUT`; a real
  run fails fast without `$NPM_TOKEN`. A real run writes `published` and
  `published-packages` to `$GITHUB_OUTPUT`. After a first publish, check each
  version with `npm view <name> version --registry https://registry.npmjs.org`.
  Before a package's first public publish, `npm pack --dry-run` must show no
  secret, no private app name and no licensed asset.
- Workflows run on `${{ fromJSON(vars.CI_RUNNER_LIBS || '"ubuntu-latest"') }}`
  and set up Node 24.

`scripts/publish.ts`, `scripts/publish/*` and `.github/workflows/publish.yml`
are verbatim copies of nxgt-core's, which is canonical (see "Copied from elsewhere").
Local differences: the retry described in the next paragraph and in the
"Copied from elsewhere" table, and the 403 "previously published" answer counted
as published (`targets.ts`, as nxgt-data does).

A transient npmjs failure ("Failed to save packument", a 5xx or 429 status, a
dropped or refused connection) is retried: 3 attempts in all, waits of 10 s
and 30 s (`scripts/publish/retry.ts`). The registry is asked again before each
retry and once after the last attempt, so a publish that landed counts as
published. A 401, 403, 404 or 409 is never retried (a 403 "previously
published" is already a success).

### Copied from elsewhere

| Files | Canonical source | Notes |
| --- | --- | --- |
| `scripts/publish.ts`, `scripts/publish/*` (specs included) and `.github/workflows/publish.yml` | nxgt-core's copy is canonical (the nxgt-http and nxgt-mail copies drift from it in comments, and nxgt-mail also has a docs-pinning step) | Copies, with the local differences of the retry (row below) and of the 403 answer (last re-copied from nxgt-core abb0ef3); change nxgt-core's first, then every copy. `close-released-issues-copy.spec.ts` is not copied: it reads nxgt-core's `plugins/` folder. |
| `scripts/publish/retry.ts` and `retry.spec.ts` | nxgt-data's copy (softistx/nxgt-data#461; also nxgt-janus#1032, nxgt-core#461, nxgt-http#209) | Byte copies: the retry of a transient npmjs failure, not shared since each repository releases on its own; a fix to one belongs in the others. `package.ts` wires it in (`Deps.sleep`); that file, `package.spec.ts` and `package.retry.spec.ts` follow nxgt-core's. |
| `scripts/close-released-issues.ts`, `-lib.ts`, `-git.ts` and `.spec.ts` | `plugins/nxgt-issues/scripts/release/` in the plugins repository; nxgt-core holds the same | Byte-for-byte copies (no copy spec: the plugin is not in this repository; compare by hand with `cmp` against nxgt-core's). Run by the `close-issues` job of `publish.yml` after a publish. |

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
