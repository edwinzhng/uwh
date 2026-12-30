import type { AppData, Member } from "./app-types";
import { attendanceBreakdown } from "./attendance-metrics";
import type { Attendance } from "./club";
import { displayMonth } from "./date-display";
import { effectiveAttendance } from "./effective-attendance";
import { practiceTotals, seasonAttendanceEntries } from "./home-attendance";

export type AttendancePoint = {
	label: string;
	onTime: number;
	late: number;
	absent: number;
	unmarked: number;
};
export const attendanceSummary = (
	data: Pick<AppData, "events" | "responses">,
	member: Member,
	seasonId: string,
	now: number,
): {
	points: AttendancePoint[];
	practice: ReturnType<typeof practiceTotals>;
	attended?: number;
	onTime?: number;
	onTimeCount: number;
	attendedCount: number;
	recorded: number;
	total: number;
	records: {
		id: string;
		title: string;
		date: string;
		practiceMinutes?: number;
		attendance: Attendance;
	}[];
} => {
	const records = seasonAttendanceEntries(data, member, seasonId, now)
		.sort((a, b) => a.event.date.localeCompare(b.event.date))
		.map(({ event, response, practiceMinutes }) => ({
			id: event.id,
			title: event.title,
			date: event.date,
			practiceMinutes,
			attendance: effectiveAttendance(event, response, undefined, now),
		}));
	const { totals, onTimeCount, months } = attendanceBreakdown(records);
	return {
		practice: practiceTotals(records),
		...totals,
		onTimeCount,
		records,
		points: Array.from(
			months,
			([month, { present, late, absent, unmarked }]) => ({
				label: displayMonth(month, months.size > 12 ? "2-digit" : undefined),
				onTime: present,
				late,
				absent,
				unmarked,
			}),
		),
	};
};
