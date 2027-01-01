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

## You touch X, read

| You touch | Read |
| --- | --- |
| the public API, a type test, disposal, `di-hono`'s Scope or the cost of the types | `docs/agents/invariants.md` |
| a workflow, `ci.yml` or `nightly.yml` | `docs/agents/ci.md` |
| `test/consumer`, an import or declaration, `typecheck`, `verify:artifacts` or a shared root file | `docs/agents/traps.md` |
| a changeset, a publish, `publish.yml` or a file copied from another repository | `docs/agents/releasing.md` |
| a file that differs from nxgt-data's, or `newest-peers` | `docs/agents/divergences.md` |

Packages are public on npmjs: never `"private": true`, and publishing runs in `publish.yml` only.
