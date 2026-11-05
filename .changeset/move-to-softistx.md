---
'@softistx/di': minor
'@softistx/di-hono': minor
---

The packages moved from `@nxgt/di` and `@nxgt/di-hono` (npm) to `@softistx/di` and `@softistx/di-hono` on GitHub Packages, private. Nothing in the API changed: replace the names in your imports and `package.json`, and map the `@softistx` scope to `https://npm.pkg.github.com/` with a token that has `read:packages` (in `bunfig.toml`, never a committed `.npmrc`).
