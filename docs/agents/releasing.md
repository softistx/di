# Releasing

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
