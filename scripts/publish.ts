#!/usr/bin/env bun
/**
 * Publishes every package whose current version is not on the registry yet,
 * in dependency order, with `bun publish`.
 *
 * This exists instead of `changeset publish` because Changesets shells out to
 * `npm publish`, and Bun is the package manager for this repository: the
 * lockfile is `bun.lock`, `bun pm pack` is what rewrites `workspace:*` into a
 * real version, and `verify:artifacts` reproduces a Bun install specifically.
 * Publishing with a different package manager than the one everything else is
 * verified against is how you ship an artifact nobody tested.
 *
 * `changeset version` still does the versioning and the changelogs — it is
 * pure bookkeeping and touches no registry. Only the publish step is ours.
 *
 * Output format: every published package prints `New tag: <name>@<version>`
 * (what `changesets/action@v1` parsed) and, when `$CHANGESETS_OUTPUT` is set,
 * appends one NDJSON `git-tag` event for `@v2`. Do not drop either without
 * checking the action version in `.github/workflows/release.yml`. The action
 * then pushes that tag, so it has to *exist*. `changeset publish` creates it;
 * announcing one without creating it fails the release after every package is
 * already on the registry, which is the worst place to fail.
 *
 * Dual publish (owner, 2026-11-14, nxgt-docker#58): every version goes to
 * npm.softistx.com (the primary, `NPM_REGISTRY_PUBLISH_TOKEN`) and, for 30
 * days, to GitHub Packages as well (`GITHUB_TOKEN`). Each registry is asked
 * on its own whether the version is there, so a run that failed half-way
 * resumes where it stopped. Credentials never touch a file: each publish gets
 * a temporary bunfig that names the token's environment variable, passed with
 * `--config=<path>`, and `publishConfig.registry` is pointed at the target for
 * the call (Bun ignores `--registry` when the manifest has one) then restored.
 * Nothing is written to `~/.npmrc`.
 *
 * `bun scripts/publish.ts --dry-run` reads both registries and runs
 * `bun publish --dry-run` for what is missing; it publishes and tags nothing.
 */

import { appendFile, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { $ } from 'bun';

/** One NDJSON event `changesets/action@v2` reads from `$CHANGESETS_OUTPUT`. */
export function changesetsGitTagEvent(
	packageName: string,
	tag: string,
): string {
	return `${JSON.stringify({ type: 'git-tag', tag, packageName })}\n`;
}

export async function appendChangesetsOutput(
	outputPath: string,
	packageName: string,
	tag: string,
): Promise<void> {
	await appendFile(outputPath, changesetsGitTagEvent(packageName, tag));
}

const ROOT = new URL('..', import.meta.url).pathname.replace(/\/$/, '');

/** A registry a version is published to, and the variable holding its token. */
export type Registry = { label: string; url: string; tokenEnv: string };

/** Primary, then GitHub Packages (kept for 30 days from 2026-11-14). Both are private. */
export const REGISTRIES: readonly [Registry, Registry] = [
	{
		label: 'npm.softistx.com',
		url: 'https://npm.softistx.com',
		tokenEnv: 'NPM_REGISTRY_PUBLISH_TOKEN',
	},
	{
		label: 'GitHub Packages',
		url: 'https://npm.pkg.github.com',
		tokenEnv: 'GITHUB_TOKEN',
	},
];

export type Pkg = {
	name: string;
	version: string;
	dir: string;
	deps: Set<string>;
};

export async function readPackages(root: string = ROOT): Promise<Pkg[]> {
	const pkgs: Pkg[] = [];
	for (const rel of [
		...new Bun.Glob('packages/*/package.json').scanSync(root),
	].sort()) {
		const m = await Bun.file(join(root, rel)).json();
		if (m.private) continue;
		const deps = new Set<string>();
		for (const field of ['dependencies', 'peerDependencies']) {
			for (const dep of Object.keys(m[field] ?? {})) {
				if (dep.startsWith('@softistx/')) deps.add(dep);
			}
		}
		pkgs.push({
			name: m.name,
			version: m.version,
			dir: join(root, rel.replace(/\/package\.json$/, '')),
			deps,
		});
	}
	return pkgs;
}

/** Dependencies first, so a consumer is never on the registry before its dependency. */
export function inDependencyOrder(pkgs: Pkg[]): Pkg[] {
	const byName = new Map(pkgs.map((p) => [p.name, p]));
	const done = new Set<string>();
	const order: Pkg[] = [];
	while (order.length < pkgs.length) {
		const ready = pkgs.filter(
			(p) =>
				!done.has(p.name) &&
				[...p.deps].every((d) => !byName.has(d) || done.has(d)),
		);
		if (ready.length === 0) {
			const stuck = pkgs.filter((p) => !done.has(p.name)).map((p) => p.name);
			throw new Error(`dependency cycle between: ${stuck.join(', ')}`);
		}
		for (const p of ready) {
			order.push(p);
			done.add(p.name);
		}
	}
	return order;
}

/**
 * Already on this registry at this exact version? Then there is nothing to do.
 * Neither registry is asked for a per-version document, so this reads the
 * package's document and looks the version up. Only a 404 means "never
 * published"; a 401 or 403 is a token problem and throws rather than letting
 * `bun publish` try a version that may exist.
 */
export async function isPublished(
	name: string,
	version: string,
	registry: Registry,
	fetcher: typeof fetch = fetch,
): Promise<boolean> {
	const token = process.env[registry.tokenEnv];
	if (!token) {
		throw new Error(
			`${registry.tokenEnv} is unset: it authenticates the ${registry.label} reads and publishes`,
		);
	}
	const res = await fetcher(`${registry.url}/${name.replace('/', '%2F')}`, {
		headers: { authorization: `Bearer ${token}` },
	});
	if (res.status === 404) return false;
	if (!res.ok) {
		throw new Error(
			`${name}: ${registry.label} answered ${res.status} (a 401 or 403 means the token lacks packages access)`,
		);
	}
	const doc = (await res.json().catch(() => null)) as {
		versions?: Record<string, unknown>;
	} | null;
	return doc?.versions?.[version] !== undefined;
}

/**
 * The bunfig `bun publish --config=<path>` reads for one registry. It names the
 * token's variable, never its value, so no secret is written to disk.
 */
export function bunfigFor(registry: Registry): string {
	return (
		'[install.scopes]\n' +
		`"@softistx" = { url = "${registry.url}/", token = "$${registry.tokenEnv}" }\n`
	);
}

/**
 * `bun publish` of one package to one registry. Bun 1.4.4 ignores `--registry`
 * when the manifest has `publishConfig.registry`, so that field is pointed at
 * the target while the call runs and restored whatever happens.
 */
export async function publishTo(
	pkg: Pkg,
	registry: Registry,
	dryRun: boolean,
): Promise<{ ok: boolean; output: string }> {
	const manifestPath = join(pkg.dir, 'package.json');
	const original = await readFile(manifestPath, 'utf8');
	const manifest = JSON.parse(original) as {
		publishConfig?: Record<string, unknown>;
	};
	const dir = await mkdtemp(join(tmpdir(), 'publish-'));
	try {
		const config = join(dir, 'bunfig.toml');
		await writeFile(config, bunfigFor(registry), { mode: 0o600 });
		manifest.publishConfig = {
			...manifest.publishConfig,
			registry: registry.url,
		};
		await writeFile(manifestPath, `${JSON.stringify(manifest, null, '\t')}\n`);
		const flags = dryRun ? ['--dry-run'] : [];
		const result =
			await $`bun publish --config=${config} --registry=${registry.url} ${flags}`
				.cwd(pkg.dir)
				.quiet()
				.nothrow();
		return {
			ok: result.exitCode === 0,
			output: `${result.stdout.toString()}${result.stderr.toString()}`,
		};
	} finally {
		await writeFile(manifestPath, original);
		await rm(dir, { recursive: true, force: true });
	}
}

async function main(): Promise<void> {
	const dryRun = process.argv.includes('--dry-run');
	const packages = inDependencyOrder(await readPackages());
	let published = 0;
	let failed = 0;
	const changesetsOutput = process.env['CHANGESETS_OUTPUT'];

	for (const pkg of packages) {
		let sent = 0;
		let broken = false;
		for (const registry of REGISTRIES) {
			if (await isPublished(pkg.name, pkg.version, registry)) {
				console.log(
					`  skip      ${pkg.name}@${pkg.version} on ${registry.label} (already published)`,
				);
				continue;
			}
			const { ok, output } = await publishTo(pkg, registry, dryRun);
			if (ok) {
				sent++;
				console.log(
					`  ${dryRun ? 'dry run  ' : 'published'} ${pkg.name}@${pkg.version} on ${registry.label}`,
				);
			} else {
				broken = true;
				console.error(
					`  FAILED    ${pkg.name}@${pkg.version} on ${registry.label}`,
				);
				console.error(
					output
						.trim()
						.split('\n')
						.map((l) => `            ${l}`)
						.join('\n'),
				);
			}
		}
		if (broken) {
			failed++;
			continue;
		}
		if (sent === 0 || dryRun) continue;
		published++;

		// `changesets/action` pushes this tag straight after, so create it
		// here the way `changeset publish` would. `--force` because a re-run
		// after a partial failure must not stop on a tag it already made.
		const tag = `${pkg.name}@${pkg.version}`;
		const tagged = await $`git tag --force ${tag}`.cwd(ROOT).quiet().nothrow();
		if (tagged.exitCode !== 0) {
			console.error(`  warning   could not tag ${tag}`);
			console.error(`            ${tagged.stderr.toString().trim()}`);
		}

		// v1 parsed this stdout line; keep it so a leftover runner still
		// creates GitHub releases. v2 reads `$CHANGESETS_OUTPUT` instead.
		console.log(`New tag: ${tag}`);
		if (changesetsOutput) {
			await appendChangesetsOutput(changesetsOutput, pkg.name, tag);
		}
	}

	console.log(
		`\n${published} published, ${failed} failed, ` +
			`${packages.length - published - failed} already up to date.`,
	);

	if (failed > 0) {
		console.error(
			'\nA publish failed. A 401 or 403 means $NPM_REGISTRY_PUBLISH_TOKEN or\n' +
				'$GITHUB_TOKEN (`packages: write`) lacks access. See AGENTS.md.',
		);
		process.exit(1);
	}
}

if (import.meta.main) {
	await main();
}
