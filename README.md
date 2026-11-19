# nxgt-di

A dependency-injection container for applications built on the nxgt packages,
with typed Tokens: a missing or captive dependency fails to compile.

| Package | |
| --- | --- |
| [`@softistx/di`](packages/di) | the container: Tokens, Providers, lifetimes, Scopes, disposal. No dependency |
| [`@softistx/di-hono`](packages/di-hono) | a Hono middleware: a lazy Scope per request, disposed when the request ends, and typed values on `c.var` |

The vocabulary is in [CONTEXT.md](CONTEXT.md); the decisions behind it are in
[docs/adr/](docs/adr).

Public on npmjs; a registry that proxies npmjs keeps working.

## Develop

```sh
bun install
bun run build && bun run typecheck && bun run test
bunx biome ci
bun run verify:artifacts
```

[AGENTS.md](AGENTS.md) has the rules.
