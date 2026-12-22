import type { Season } from "./app-types";
import { addDays, validDate } from "./calendar-dates";

export const initialSeasons: Season[] = [
	{
		id: "2026-2027",
		name: "2026–2027",
		start: "2026-09-01",
		end: "2027-08-31",
	},
];
export const defaultSeasonId = "2026-2027";

type SeasonDates = Pick<Season, "name" | "start" | "end">;
export const nextSeasonDraft = (
	seasons: readonly Season[],
): SeasonDates | undefined => {
	const latest = [...seasons].sort((a, b) => b.end.localeCompare(a.end)).at(0);
	if (!latest || !validDate(latest.end) || !validDate(latest.start))
		return undefined;
	const start = addDays(latest.end, 1);
	const year = Number(start.slice(0, 4));
	if (
		start !== `${Number(latest.start.slice(0, 4)) + 1}${latest.start.slice(4)}`
	)
		return undefined;
	const following = `${year + 1}${start.slice(4)}`;
	if (!validDate(following)) return undefined;
	const end = addDays(following, -1);
	return {
		start,
		end,
		name:
			start.slice(0, 4) === end.slice(0, 4)
				? String(year)
				: `${year}–${year + 1}`,
	};
};

export const initialPracticeDates = (
	today: string,
	season?: Season,
): { startDate: string; endDate: string; weekday: number } => {
	const startDate =
		season && (season.start > today || season.end < today)
			? season.start
			: today;
	const end = addDays(startDate, 28);
	return {
		startDate,
		endDate: season && season.end < end ? season.end : end,
		weekday: new Date(`${startDate}T12:00:00Z`).getUTCDay() || 7,
	};
};
