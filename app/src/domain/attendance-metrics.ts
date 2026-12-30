import type { ClubEvent, Member, Season } from "./app-types";
import { addDays } from "./calendar-dates";
import type { Attendance } from "./club";
import { clubDate, clubTimestamp } from "./event-time";

export const attendanceRange = (
	season: Season,
	now: number,
	month?: string,
): { start: string; end: string } | undefined => {
	const latest = addDays(clubDate(Math.trunc(now), "UTC"), 1);
	const monthStart = month ? `${month}-01` : season.start;
	const monthEnd = month ? `${month}-31` : season.end;
	const start = monthStart > season.start ? monthStart : season.start;
	const last = monthEnd < season.end ? monthEnd : season.end;
	const end = latest < last ? latest : last;
	return start <= end ? { start, end } : undefined;
};
export const completedAttendanceEvent = (
	event: ClubEvent,
	now: number,
): boolean =>
	!event.cancelled &&
	event.kind !== "social" &&
	event.kind !== "meeting" &&
	clubTimestamp(event.endDate ?? event.date, event.end, event.timeZone) <= now;

export const attendancePercent = (
	attended: number,
	available: number,
): number | undefined =>
	available ? Math.round((attended / available) * 100) : undefined;
export const availableAttendanceEvent = (
	member: Member,
	event: ClubEvent,
	now: number,
): boolean =>
	!member.mergedInto &&
	(event.eligiblePersonIds
		? event.eligiblePersonIds.includes(member.id)
		: member.programs.length > 0 &&
			(event.program === "all" || member.programs.includes(event.program))) &&
	completedAttendanceEvent(event, now);

export const practiceCount = (count: number): string =>
	`${count} ${count === 1 ? "practice" : "practices"}`;

export const attendedSession = (attendance: Attendance): boolean =>
	attendance === "present" || attendance === "late";

type Counts = Record<Attendance, number>;
const counts = (): Counts => ({ present: 0, late: 0, absent: 0, unmarked: 0 });
export const attendanceMetrics = ({
	present,
	late,
	absent,
	unmarked,
}: Counts): {
	attendedCount: number;
	recorded: number;
	total: number;
	attended: number | undefined;
	onTime: number | undefined;
} => {
	const attendedCount = present + late;
	const recorded = attendedCount + absent;
	const total = recorded + unmarked;
	return {
		attendedCount,
		recorded,
		total,
		attended: attendancePercent(attendedCount, total),
		onTime: attendancePercent(present, attendedCount),
	};
};
export const attendanceBreakdown = (
	records: readonly { date: string; attendance: Attendance }[],
): {
	totals: ReturnType<typeof attendanceMetrics>;
	onTimeCount: number;
	months: Map<string, Counts>;
} => {
	const all = counts();
	const months = new Map<string, Counts>();
	for (const { date, attendance } of records) {
		const month = date.slice(0, 7);
		const current = months.get(month) ?? counts();
		current[attendance]++;
		all[attendance]++;
		months.set(month, current);
	}
	return { totals: attendanceMetrics(all), onTimeCount: all.present, months };
};
