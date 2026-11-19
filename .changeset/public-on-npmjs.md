---
'@softistx/di': patch
'@softistx/di-hono': patch
---

The packages are now public on npmjs: install them with a plain `bun add @softistx/di` (and `@softistx/di-hono`), with no registry mapping, `bunfig.toml` or token. A registry that proxies npmjs keeps working. No dependency range moved: `@softistx/di-hono` still peers `@softistx/di`, `hono` and `typescript` as before.
