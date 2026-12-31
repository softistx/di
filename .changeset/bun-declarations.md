---
'@softistx/di': patch
'@softistx/di-hono': patch
---

The type declarations now resolve under `moduleResolution: "nodenext"` (and
`node16`), not only `bundler`: their relative imports carry the `.js` extension.
Declaration maps (`.d.ts.map`) are no longer published.
