# @softistx/di-hono

## 0.2.3

### Patch Changes

- [#46](https://github.com/softistx/di/pull/46) [`ee766c4`](https://github.com/softistx/di/commit/ee766c45a28518c5f9fd7cb96dae32c9e448b65f) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The type declarations now resolve under `moduleResolution: "nodenext"` (and
  `node16`), not only `bundler`: their relative imports carry the `.js` extension.
  Declaration maps (`.d.ts.map`) are no longer published.
- Updated dependencies [[`ee766c4`](https://github.com/softistx/di/commit/ee766c45a28518c5f9fd7cb96dae32c9e448b65f)]:
  - @softistx/di@0.3.3

## 0.2.2

### Patch Changes

- [#39](https://github.com/softistx/di/pull/39) [`735bd07`](https://github.com/softistx/di/commit/735bd07f4285c2389d5efeb37ac53d40bd2e1bd9) Thanks [@SteveGT96](https://github.com/SteveGT96)! - publish publicly on npmjs
- Updated dependencies [[`735bd07`](https://github.com/softistx/di/commit/735bd07f4285c2389d5efeb37ac53d40bd2e1bd9)]:
  - @softistx/di@0.3.2

## 0.2.1

### Patch Changes

- [#23](https://github.com/softistx/nxgt-di/pull/23) [`ac0fbad`](https://github.com/softistx/nxgt-di/commit/ac0fbad45c430cc2e3d7f7908a9ee1f8f66e2046) Thanks [@SteveGT96](https://github.com/SteveGT96)! - The packages are now public on npmjs: install them with a plain `bun add @softistx/di` (and `@softistx/di-hono`), with no registry mapping, `bunfig.toml` or token. A registry that proxies npmjs keeps working. No dependency range moved: `@softistx/di-hono` still peers `@softistx/di`, `hono` and `typescript` as before.
- Updated dependencies [[`ac0fbad`](https://github.com/softistx/nxgt-di/commit/ac0fbad45c430cc2e3d7f7908a9ee1f8f66e2046)]:
  - @softistx/di@0.3.1

## 0.2.0

### Minor Changes

- [`3575c9c`](https://github.com/softistx/nxgt-di/commit/3575c9cfc94f37749dc44ee8cdd6b3e7c31af12a) - The packages moved from `@nxgt/di` and `@nxgt/di-hono` (npm) to `@softistx/di` and `@softistx/di-hono` on GitHub Packages, private. Nothing in the API changed: replace the names in your imports and `package.json`, and map the `@softistx` scope to `https://npm.pkg.github.com/` with a token that has `read:packages` (in `bunfig.toml`, never a committed `.npmrc`).

### Patch Changes

- Updated dependencies [[`3575c9c`](https://github.com/softistx/nxgt-di/commit/3575c9cfc94f37749dc44ee8cdd6b3e7c31af12a)]:
  - @softistx/di@0.3.0

## 0.1.0

### Minor Changes

- [#8](https://github.com/softistx/nxgt-di/pull/8) [`16f68de`](https://github.com/softistx/nxgt-di/commit/16f68defed22b47e922f94e327933131a8fa8b06) Thanks [@SteveGT96](https://github.com/SteveGT96)! - First public release, published together with `@nxgt/di` 0.2.0, which its peer range requires.

- [#6](https://github.com/softistx/nxgt-di/pull/6) [`7909928`](https://github.com/softistx/nxgt-di/commit/7909928167299db68da4f09c2b1fc0b67c9c69be) Thanks [@SteveGT96](https://github.com/SteveGT96)! - A Hono middleware for `@nxgt/di`. `di(container, { slots })` gives each request a lazy Scope on `c.var.scope`, created on its first `resolve` and disposed of once the request ends, whether the handler returned or threw; a disposal failure goes to `onDisposeError` and never replaces the response. `deps.expose({ key: Token })` resolves Tokens in the request's Scope and sets them on `c.var`, each checked against the Container at compile time. `DiEnv` types an app that is declared rather than chained. `ScopeNotMountedError` (`DI_SCOPE_NOT_MOUNTED`) reports an `expose` whose `di` is not mounted.

### Patch Changes

- Updated dependencies [[`82fbf8b`](https://github.com/softistx/nxgt-di/commit/82fbf8ba9d1dd7cd30018cdfba641b15e5ba929f)]:
  - @nxgt/di@0.2.0
