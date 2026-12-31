/** Where every package is published: npmjs, public, and nowhere else. */

export type Registry = {
	/** Label for logs. */
	label: string;
	url: string;
	/** Environment variable holding the token that reads and publishes. */
	tokenEnv: string;
};

/**
 * The one registry (owner, 2026-11-19): every `@softistx/*` package is public
 * on npmjs and published from `publish.yml` with the org secret `NPM_TOKEN`.
 * npm.softistx.com and GitHub Packages receive nothing any more.
 */
export const NPMJS: Registry = {
	label: 'npmjs',
	url: 'https://registry.npmjs.org',
	tokenEnv: 'NPM_TOKEN',
};

export type Pkg = {
	name: string;
	version: string;
	dir: string;
	deps: Set<string>;
};

/** The wording of the answers that say the version is already there or staged. */
export const ALREADY_THERE =
	/previously staged version|cannot publish over|previously published/i;

/**
 * npm answers E409 "Cannot publish over previously staged version" when the
 * version was just published and is not yet visible (several tag runs of one
 * commit), and E403 "You cannot publish over the previously published
 * versions" once it is: the version is there, not a failure. A 403 for a
 * missing right says neither and still fails.
 */
export function isAlreadyPublishedError(output: string): boolean {
	return (
		/E409|409 Conflict|E403|403 Forbidden/i.test(output) &&
		ALREADY_THERE.test(output)
	);
}

/** What a `bun publish` run counts as: an "already there" answer is a skip, never a failure. */
export function publishVerdict(
	ok: boolean,
	output: string,
): 'published' | 'skipped' | 'failed' {
	if (ok) return 'published';
	return isAlreadyPublishedError(output) ? 'skipped' : 'failed';
}
