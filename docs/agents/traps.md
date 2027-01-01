# Traps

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
  alxia's (see `docs/agents/divergences.md`).
