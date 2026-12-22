import type { TeamPlan } from "./app-types";
import { lineupPeople, lineupSnapshot, saveLineupDraft } from "./lineup";

export const reconcileLineupAttendance = (
	plan: TeamPlan,
	attendees: string[],
	expectedRevision: number,
): TeamPlan => {
	if (plan.coachingStale)
		throw new Error("Player details changed. Regenerate teams before editing.");
	if (expectedRevision !== (plan.revision ?? 0))
		throw new Error("This lineup changed. Reopen it before saving or undoing.");
	const present = new Set(attendees);
	const previous = plan.draftLineup ?? lineupSnapshot(plan);
	const included = new Set(lineupPeople(previous));
	const excluded = attendees.filter((id) => !included.has(id));
	const groupFor = (personId: string): string =>
		plan.separateYouth
			? (previous.positions.find((entry) => entry.personId === personId)
					?.ageGroup ??
				plan.assignments?.find((entry) => entry.personId === personId)
					?.ageGroup ??
				"adult")
			: "combined";
	const retained = {
		...previous,
		excludedPersonIds: excluded,
		black: previous.black.filter((id) => present.has(id)),
		white: previous.white.filter((id) => present.has(id)),
		blackBench: previous.blackBench.filter((id) => present.has(id)),
		whiteBench: previous.whiteBench.filter((id) => present.has(id)),
		positions: previous.positions.filter((entry) =>
			present.has(entry.personId),
		),
		fieldSlots: previous.fieldSlots?.filter((entry) =>
			present.has(entry.personId),
		),
		rotationSlots: previous.rotationSlots?.filter((entry) =>
			present.has(entry.personId),
		),
		captains: previous.captains?.filter((entry) => present.has(entry.personId)),
		referees: previous.referees?.filter((entry) => present.has(entry.personId)),
	};
	const black = new Set(previous.black);
	for (const departed of previous.fieldSlots ?? []) {
		if (present.has(departed.personId)) continue;
		const side = black.has(departed.personId) ? "black" : "white";
		const bench = side === "black" ? "blackBench" : "whiteBench";
		const group = groupFor(departed.personId);
		const replacement = retained.rotationSlots?.find(
			(entry) =>
				entry.slot === departed.slot &&
				retained[bench].includes(entry.personId) &&
				groupFor(entry.personId) === group,
		);
		if (!replacement) continue;
		retained[side].push(replacement.personId);
		retained[bench] = retained[bench].filter(
			(id) => id !== replacement.personId,
		);
		retained.fieldSlots?.push(replacement);
		retained.rotationSlots = retained.rotationSlots?.filter(
			(entry) => entry.personId !== replacement.personId,
		);
	}
	return saveLineupDraft(
		{ ...plan, attendees, excludedPersonIds: excluded },
		retained,
		expectedRevision,
	);
};
