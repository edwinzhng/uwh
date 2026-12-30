import type { AppData, ClubEvent, EventResponse, Member } from "./app-types";
import {
	attendedSession,
	availableAttendanceEvent,
} from "./attendance-metrics";
import { effectiveAttendance } from "./effective-attendance";
import { clubTimestamp } from "./event-time";
import { practiceEvent } from "./event-types";
import { indexedEventResponse } from "./response-index";
import { defaultSeasonId } from "./seasons";

export const formatPoolTime = (minutes: number): string => {
	const hours = Math.floor(minutes / 60);
	const remainder = minutes % 60;
	return remainder ? `${hours}h ${remainder}m` : `${hours}h`;
};

const attendedPracticeMinutes = (
	event: ClubEvent,
	response: EventResponse | undefined,
	now: number,
): number | undefined => {
	if (!practiceEvent(event)) return undefined;
	const intervals = event.parts?.length
		? event.parts
		: [{ start: event.start, end: event.end, id: undefined }];
	const attended = intervals.filter((part) => {
		const mark = effectiveAttendance(event, response, part.id, now);
		return attendedSession(mark);
	});
	if (!attended.length) return undefined;
	return attended.reduce(
		(total, part) =>
			total +
			Math.max(
				0,
				(clubTimestamp(event.endDate ?? event.date, part.end, event.timeZone) -
					clubTimestamp(event.date, part.start, event.timeZone)) /
					60000,
			),
		0,
	);
};

export const practiceTotals = (
	entries: readonly { practiceMinutes?: number }[],
): { practices: number; minutes: number } =>
	entries.reduce<{ practices: number; minutes: number }>(
		(total, { practiceMinutes: value }) =>
			value === undefined
				? total
				: { practices: total.practices + 1, minutes: total.minutes + value },
		{ practices: 0, minutes: 0 },
	);

export const seasonAttendanceEntries = (
	data: Pick<AppData, "events" | "responses">,
	member: Member,
	seasonId: string,
	now: number,
): {
	event: ClubEvent;
	response?: EventResponse;
	practiceMinutes?: number;
}[] => {
	return data.events
		.filter(
			(event) =>
				(event.seasonId ?? defaultSeasonId) === seasonId &&
				availableAttendanceEvent(member, event, now),
		)
		.map((event) => {
			const response = indexedEventResponse(
				data.responses,
				event.id,
				member.id,
			);
			return {
				event,
				response,
				practiceMinutes: attendedPracticeMinutes(event, response, now),
			};
		});
};

export const homeAttendance = (
	data: Pick<AppData, "events" | "responses">,
	member: Member,
	seasonId: string,
	now: number,
): ReturnType<typeof practiceTotals> =>
	practiceTotals(seasonAttendanceEntries(data, member, seasonId, now));
