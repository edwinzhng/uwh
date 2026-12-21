import { canReadProgress } from "./app-rules";
import type { Account, Member } from "./app-types";
import {
	type FitnessSummary,
	fitnessLowerIsBetter,
	formatFitnessValue,
} from "./fitness";
import {
	type FitnessResult,
	type FitnessState,
	type FitnessTest,
	type FitnessTrend,
	fitnessSummary,
} from "./fitness-model";

export const fitnessHistoryLimit = 100;
export const fitnessHistoryLabel = `Latest ${fitnessHistoryLimit} results`;
type HistoryResult = Pick<
	FitnessResult,
	"sessionId" | "date" | "value" | "notes"
>;
export const fitnessResultsFor = (
	state: FitnessState,
	testId: string,
	personId: string,
	seasonId?: string,
): FitnessResult[] =>
	state.results.filter(
		(entry) =>
			entry.personId === personId &&
			entry.testId === testId &&
			(!seasonId || entry.seasonId === seasonId),
	);
export const newestResultFirst = (a: FitnessResult, b: FitnessResult): number =>
	b.date.localeCompare(a.date) || b.sessionId.localeCompare(a.sessionId);
export const fitnessHistory = (
	newestFirst: readonly HistoryResult[],
): Pick<PersonalFitnessRow, "history" | "limited"> => ({
	history: newestFirst
		.slice(0, fitnessHistoryLimit)
		.map(({ sessionId, date, value, notes }) => ({
			sessionId,
			date,
			value,
			notes,
		})),
	limited: newestFirst.length > fitnessHistoryLimit,
});
export const fitnessTrend = (
	newestFirst: readonly Pick<FitnessResult, "date" | "value">[],
): Pick<FitnessTrend, "points" | "limited"> => ({
	points: newestFirst
		.slice(0, fitnessHistoryLimit)
		.reverse()
		.map(({ date, value }) => ({ date, value })),
	limited: newestFirst.length > fitnessHistoryLimit,
});
export type PersonalFitnessRow = {
	test: FitnessTest;
	history: HistoryResult[];
	stats?: FitnessSummary;
	limited: boolean;
};

export const personalFitnessRows = (
	state: FitnessState,
	account: Account,
	person: Member,
	seasonId?: string,
): PersonalFitnessRow[] => {
	if (!canReadProgress(account, person)) return [];
	return state.tests
		.map((test) => {
			const results = fitnessResultsFor(
				state,
				test._id,
				person.id,
				seasonId,
			).sort(newestResultFirst);
			return {
				test,
				...fitnessHistory(results),
				stats: fitnessSummary(test.unit, results, fitnessLowerIsBetter(test)),
			};
		})
		.filter((row) => row.history.length > 0);
};

export const fitnessChange = (
	row: PersonalFitnessRow,
):
	| {
			value: string;
			direction: "up" | "down" | "equal";
			improved: boolean;
	  }
	| undefined => {
	const latest = row.history.at(0);
	const previous = row.history.at(1);
	if (!latest || !previous || row.test.unit === "pass_fail") return;
	const delta = latest.value - previous.value;
	return {
		value: `${formatFitnessValue(row.test.unit, Math.abs(delta))}${row.test.unit === "distance" ? " m" : ""}`,
		direction: delta === 0 ? "equal" : delta > 0 ? "up" : "down",
		improved: fitnessLowerIsBetter(row.test) ? delta < 0 : delta > 0,
	};
};

export const latestIsPersonalBest = (row: PersonalFitnessRow): boolean => {
	const latest = row.history.at(0);
	return (
		row.test.unit !== "pass_fail" &&
		latest !== undefined &&
		row.stats?.best !== undefined &&
		latest.value === row.stats.best
	);
};
