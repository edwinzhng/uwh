import type { ClubEvent, EventResponse, Member } from "./app-types";
import { attendancePercent, attendedSession } from "./attendance-metrics";
import {
	type AttendanceMonth,
	type AttendanceReportRow,
	attendanceReportDetails,
	monthPoint,
} from "./attendance-report";

export type AttendanceSort = "highest" | "lowest" | "declining" | "name";
export type AttendanceBand = "all" | "high" | "low" | "declining";
export type AttendanceDashboardRow = Omit<AttendanceReportRow, "cells"> & {
	trend?: number;
	window: number;
	recent?: number;
	previous?: number;
	unmarked: number;
	monthly: AttendanceMonth[];
};
export type AttendancePlayer = Pick<
	AttendanceDashboardRow,
	| "id"
	| "name"
	| "attended"
	| "attendedCount"
	| "total"
	| "unmarked"
	| "trend"
	| "window"
>;
export const attendancePlayer = (
	row: AttendanceDashboardRow,
): AttendancePlayer => ({
	id: row.id,
	name: row.name,
	attended: row.attended,
	attendedCount: row.attendedCount,
	total: row.total,
	unmarked: row.unmarked,
	trend: row.trend,
	window: row.window,
});

export type AttendanceDashboard = {
	rows: AttendanceDashboardRow[];
	available: number;
	attended: number;
	recorded: number;
	rate?: number;
	coverage?: number;
	declining: number;
	players: number;
	points: { date: string; value: number }[];
};
export const attendanceDay = (event: ClubEvent): number =>
	new Date(`${event.date}T12:00:00Z`).getUTCDay();

const orderEvents = (events: ClubEvent[]): ClubEvent[] =>
	events
		.slice()
		.sort(
			(a, b) =>
				a.date.localeCompare(b.date) ||
				a.start.localeCompare(b.start) ||
				a.id.localeCompare(b.id),
		);
export const rosterDashboard = (
	members: Member[],
	events: ClubEvent[],
	responses: EventResponse[],
	now: number,
): AttendanceDashboard => {
	const ordered = orderEvents(events);

	return attendanceDashboard(
		members
			.map((member) => orderedRow(member, ordered, responses, now))
			.filter((row) => row.total > 0),
	);
};
export const dashboardRow = (
	member: Member,
	events: ClubEvent[],
	responses: EventResponse[],
	now: number,
): AttendanceDashboardRow =>
	orderedRow(member, orderEvents(events), responses, now);
const orderedRow = (
	member: Member,
	ordered: ClubEvent[],
	responses: EventResponse[],
	now: number,
): AttendanceDashboardRow => {
	const {
		row: { cells, ...row },
		monthly,
	} = attendanceReportDetails(member, ordered, responses, [], now);
	const eligible = cells.filter((cell) => cell.attendance !== undefined);
	const window = Math.min(4, Math.floor(eligible.length / 2));
	const rate = (items: typeof cells): number | undefined =>
		attendancePercent(
			items.filter(
				(item) =>
					item.attendance !== undefined && attendedSession(item.attendance),
			).length,
			items.length,
		);
	const recent = window >= 2 ? rate(eligible.slice(-window)) : undefined;
	const previous =
		window >= 2 ? rate(eligible.slice(-window * 2, -window)) : undefined;
	return {
		...row,
		monthly,
		unmarked: row.total - row.recorded,
		window,
		recent,
		previous,
		trend:
			recent !== undefined && previous !== undefined
				? recent - previous
				: undefined,
	};
};
export const attendanceDashboard = (
	rows: AttendanceDashboardRow[],
): AttendanceDashboard => {
	const available = rows.reduce((sum, row) => sum + row.total, 0);
	const attended = rows.reduce((sum, row) => sum + row.attendedCount, 0);
	const recorded = rows.reduce((sum, row) => sum + row.recorded, 0);
	const byMonth = new Map<string, AttendanceMonth>();
	for (const row of rows) {
		for (const { date, attended, available } of row.monthly) {
			const month = byMonth.get(date) ?? { date, attended: 0, available: 0 };
			month.attended += attended;
			month.available += available;
			byMonth.set(date, month);
		}
	}
	return {
		rows,
		available,
		attended,
		recorded,
		rate: attendancePercent(attended, available),
		coverage: attendancePercent(recorded, available),
		declining: rows.filter((row) => row.trend !== undefined && row.trend < 0)
			.length,
		players: rows.filter((row) => row.total > 0).length,
		points: [...byMonth.values()]
			.sort((a, b) => a.date.localeCompare(b.date))
			.map(monthPoint),
	};
};
export const attendanceDashboardRows = <Row extends AttendancePlayer>(
	rows: Row[],
	sort: AttendanceSort,
	band: AttendanceBand,
	search: string,
): Row[] => {
	const term = search.trim().toLowerCase();
	return rows
		.filter(
			(row) =>
				row.name.toLowerCase().includes(term) &&
				(band === "all" ||
					(band === "high" && (row.attended ?? -1) >= 80) ||
					(band === "low" && row.attended !== undefined && row.attended < 50) ||
					(band === "declining" && row.trend !== undefined && row.trend < 0)),
		)
		.sort((a, b) => {
			const key = sort === "declining" ? "trend" : "attended";
			const left = a[key];
			const right = b[key];
			return sort === "name"
				? a.name.localeCompare(b.name)
				: left === undefined && right !== undefined
					? 1
					: right === undefined && left !== undefined
						? -1
						: left !== undefined && right !== undefined && left !== right
							? (left - right) * (sort === "highest" ? -1 : 1)
							: a.name.localeCompare(b.name);
		});
};
