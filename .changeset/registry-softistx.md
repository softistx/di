---
'@softistx/di': patch
'@softistx/di-hono': patch
---

The packages are now published to the self-hosted registry `https://npm.softistx.com` (and still to GitHub Packages for 30 days from 2026-11-14). Map the `@softistx` scope in `bunfig.toml` to `https://npm.softistx.com/` with `token = "$NPM_REGISTRY_TOKEN"`.
