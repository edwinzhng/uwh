import type { ClubEvent, EventResponse } from "./app-types";
import type { Attendance } from "./club";
import { aggregateAttendance, attendanceForPart } from "./practice-parts";

export const sportPractice = (event: ClubEvent): boolean =>
	/^sporteasy:\d+$/.test(event.id) &&
	!event.cancelled &&
	["training", "hockey"].includes(event.kind) &&
	event.program !== "monday-training" &&
	[0, 4, 5].includes(new Date(`${event.date}T12:00Z`).getUTCDay());

export const sportAttendance = (
	label: string,
): Exclude<Attendance, "unmarked"> | undefined => {
	if (label === "On time") return "present";
	if (label === "Late") return "late";
	if (["Excused", "Not excused", "Not selected"].includes(label))
		return "absent";
	return undefined;
};

export const markSportAttendance = (
	event: ClubEvent,
	current: EventResponse,
	partId: string | undefined,
	attendance: Attendance,
): EventResponse => {
	if (!event.parts?.length) {
		if (partId !== undefined) throw new Error("Unexpected practice part");
		return { ...current, attendance };
	}
	if (!event.parts.some((p) => p.id === partId))
		throw new Error("Invalid practice part");
	const updated = {
		...current,
		partAttendance: event.parts.map((p) => ({
			partId: p.id,
			attendance:
				p.id === partId ? attendance : attendanceForPart(current, p.id),
		})),
	};
	return { ...updated, attendance: aggregateAttendance(event, updated) };
};
