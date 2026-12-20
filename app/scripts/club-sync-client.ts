export const clubId = "m17bzc1vg3bsa7he5211prte058e8yyb";
export const production = async <T>(...args: string[]): Promise<T> => {
	const run = Bun.spawn(
		["bunx", "convex", "run", "--deployment", "brainy-albatross-874", ...args],
		{ cwd: `${import.meta.dir}/..`, stdout: "pipe", stderr: "pipe" },
	);
	const [code, out, error] = await Promise.all([
		run.exited,
		new Response(run.stdout).text(),
		new Response(run.stderr).text(),
	]);
	if (code !== 0)
		throw new Error(
			`Production operation failed: ${error.split("\n").at(0)?.slice(0, 100)}`,
		);
	return JSON.parse(out);
};
export const reconcile = async (
	entries: object[],
	dryRun: boolean,
): Promise<string[]> => {
	const results: string[] = [];
	for (const batch of Array.from(
		{ length: Math.ceil(entries.length / 48) },
		(_, i) => entries.slice(i * 48, i * 48 + 48),
	)) {
		const outcomes = await production<string[]>(
			"club_rsvp_sync:reconcile",
			JSON.stringify({ clubId, entries: batch, dryRun }),
		);
		if (outcomes.length !== batch.length) throw new Error("Incomplete results");
		results.push(...outcomes);
	}
	return results;
};
export const counts = (values: string[]): Record<string, number> =>
	Object.fromEntries(
		Object.entries(Object.groupBy(values, (v) => v)).map(([key, group]) => [
			key,
			group?.length ?? 0,
		]),
	);
