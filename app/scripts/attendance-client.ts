import { clubId, production } from "./club-sync-client";
export const syncAttendance = async (
	entries: object[],
	dryRun: boolean,
): Promise<string[]> => {
	const results: string[] = [];
	for (const group of Array.from(
		{ length: Math.ceil(entries.length / 160) },
		(_, i) => entries.slice(i * 160, i * 160 + 160),
	)) {
		const output = await production<string[]>(
			"sport_attendance:reconcile",
			JSON.stringify({ clubId, entries: group, dryRun }),
		);
		if (output.length !== group.length)
			throw new Error("Incomplete attendance result");
		results.push(...output);
	}
	return results;
};
