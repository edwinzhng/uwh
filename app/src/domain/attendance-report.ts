import type { ClubEvent, EventResponse, Member } from "./app-types";
import {
	attendanceBreakdown,
	attendanceMetrics,
	attendancePercent,
	availableAttendanceEvent,
} from "./attendance-metrics";
import type { Attendance } from "./club";
import { effectiveAttendance } from "./effective-attendance";
import { indexedEventResponse } from "./response-index";

export type AttendanceFlag = "addition" | "cancellation";
export type ReportFlag = {
	eventId: string;
	personId: string;
	kind: AttendanceFlag;
};
export type AttendanceReportRow = {
	id: string;
	name: string;
	attended?: number;
	onTime?: number;
	attendedCount: number;
	recorded: number;
	total: number;
	additions: number;
	cancellations: number;
	cells: { eventId: string; attendance?: Attendance; flag?: AttendanceFlag }[];
	points: { date: string; value: number }[];
};

export const attendanceReportDetails = (
	member: Member,
	events: ClubEvent[],
	responses: EventResponse[],
	flags: ReportFlag[],
	now: number,
): { row: AttendanceReportRow; monthly: AttendanceMonth[] } => {
	const flagsByEvent = new Map(
		flags
			.filter((row) => row.personId === member.id)
			.map((row) => [row.eventId, row.kind]),
	);
	const records: { date: string; attendance: Attendance }[] = [];
	const cells = events.map((event) => {
		const flag = flagsByEvent.get(event.id);
		const attendance = availableAttendanceEvent(member, event, now)
			? effectiveAttendance(
					event,
					indexedEventResponse(responses, event.id, member.id),
					undefined,
					now,
				)
			: undefined;
		if (attendance !== undefined)
			records.push({ date: event.date, attendance });
		return { eventId: event.id, attendance, flag };
	});
	const { totals, months } = attendanceBreakdown(records);
	const monthly = Array.from(months, ([month, counts]) => {
		const { total, attendedCount } = attendanceMetrics(counts);
		return { date: `${month}-01`, available: total, attended: attendedCount };
	});
	return {
		monthly,
		row: {
			id: member.id,
			name: member.name,
			...totals,
			additions: cells.filter((cell) => cell.flag === "addition").length,
			cancellations: cells.filter((cell) => cell.flag === "cancellation")
				.length,
			cells,
			points: monthly.map(monthPoint),
		},
	};
};

export type AttendanceMonth = {
	date: string;
	available: number;
	attended: number;
};
export const monthPoint = ({
	date,
	attended,
	available,
}: AttendanceMonth): { date: string; value: number } => ({
	date,
	value: attendancePercent(attended, available) ?? 0,
});
export const attendanceReportRow = (
	...args: Parameters<typeof attendanceReportDetails>
): AttendanceReportRow => attendanceReportDetails(...args).row;
