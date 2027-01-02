import type { EventResponse } from "./app-types";

export const attendanceBoardSections = [
	"going",
	"unanswered",
	"unavailable",
] as const;

export type AttendanceBoardSection = (typeof attendanceBoardSections)[number];

export const attendanceBoardLabels = {
	going: "Going",
	unanswered: "No reply",
	unavailable: "Unavailable",
} as const satisfies Record<AttendanceBoardSection, string>;

export const attendanceBoardSection = (
	response: EventResponse["response"],
): AttendanceBoardSection =>
	response === "going" || response === "waiting"
		? "going"
		: response === "unavailable"
			? "unavailable"
			: "unanswered";
