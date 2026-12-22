import type { AppData, Member } from "./app-types";
import { attendancePercent } from "./attendance-metrics";
import { effectiveAttendance } from "./effective-attendance";
import { groupBy } from "./group-by";
import { practiceTotals, seasonAttendanceEntries } from "./home-attendance";

export type AttendancePoint = {
	label: string;
	onTime: number;
	late: number;
	absent: number;
	unmarked: number;
};
export const attendanceSummary = (
	data: AppData,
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
		attendance: "present" | "late" | "absent" | "unmarked";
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
	const recorded = records.filter(
		(record) => record.attendance !== "unmarked",
	).length;
	const onTime = records.filter(
		(record) => record.attendance === "present",
	).length;
	const attended =
		onTime + records.filter((record) => record.attendance === "late").length;
	const byMonth = groupBy(records, (record) => record.date.slice(0, 7));
	const months = [...byMonth.keys()];
	return {
		practice: practiceTotals(records),
		attended: attendancePercent(attended, records.length),
		attendedCount: attended,
		onTimeCount: onTime,
		onTime: attended ? Math.round((onTime / attended) * 100) : undefined,
		recorded,
		total: records.length,
		records,
		points: months.map((month) => {
			const entries = byMonth.get(month) ?? [];
			return {
				label: new Intl.DateTimeFormat("en", {
					month: "short",
					year: months.length > 12 ? "2-digit" : undefined,
					timeZone: "UTC",
				}).format(new Date(`${month}-01T12:00:00Z`)),
				onTime: entries.filter((entry) => entry.attendance === "present")
					.length,
				late: entries.filter((entry) => entry.attendance === "late").length,
				absent: entries.filter((entry) => entry.attendance === "absent").length,
				unmarked: entries.filter((entry) => entry.attendance === "unmarked")
					.length,
			};
		}),
	};
};
