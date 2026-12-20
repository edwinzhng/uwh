import type { ClubEvent, EventResponse } from "../src/domain/app-types";
import { partResponse } from "../src/domain/schedule-agenda";

export type Reply = "going" | "unavailable" | "unanswered";
type Status = Reply | "present" | "late" | "absent";
const validStatus = (v: unknown, attendance: boolean): v is Status =>
	attendance
		? v === "present" || v === "absent" || v === "late"
		: v === "going" || v === "unavailable" || v === "unanswered";
export type Observation = {
	eventId: string;
	memberId: string;
	date: string;
	start: string;
	reply: Status;
};
export const direction = (
	app: Status,
	sport: Status,
	common?: Status,
): "equal" | "review" | "toApp" | "toSportEasy" => {
	if (app === sport) return "equal";
	if (common === undefined)
		return app === "unanswered"
			? "toApp"
			: sport === "unanswered"
				? "toSportEasy"
				: "review";
	if (common === app && sport !== "unanswered") return "toApp";
	if (common === sport && app !== "unanswered") return "toSportEasy";
	return "review";
};
export const observationKey = (row: Observation): string =>
	[row.eventId, row.memberId, row.date, row.start].join("/");
export const observations = (
	input: unknown,
	attendance = false,
): Map<string, Observation> => {
	if (!Array.isArray(input)) throw new Error("Expected an array");
	const result = new Map<string, Observation>();
	for (const item of input) {
		const row: unknown = item;
		if (
			!row ||
			typeof row !== "object" ||
			!("eventId" in row) ||
			typeof row.eventId !== "string" ||
			!/^\d+$/.test(row.eventId) ||
			!("memberId" in row) ||
			typeof row.memberId !== "string" ||
			!/^\d+$/.test(row.memberId) ||
			!("date" in row) ||
			typeof row.date !== "string" ||
			!/^\d{4}-\d{2}-\d{2}$/.test(row.date) ||
			!("start" in row) ||
			typeof row.start !== "string" ||
			!/^\d{2}:\d{2}$/.test(row.start) ||
			!("reply" in row) ||
			!validStatus(row.reply, attendance)
		)
			throw new Error("Invalid SportEasy observation");
		const value = {
			eventId: row.eventId,
			memberId: row.memberId,
			date: row.date,
			start: row.start,
			reply: row.reply,
		} satisfies Observation;
		const key = observationKey(value);
		if (result.has(key)) throw new Error("Duplicate observation");
		result.set(key, value);
	}
	return result;
};
export const playerReply = (
	row?: EventResponse,
	partId?: string,
): Reply | undefined => {
	if (!row) return "unanswered";
	if (
		row.seriesExpected ||
		row.response === "waiting" ||
		row.attendance !== "unmarked" ||
		row.partAttendance?.some((p) => p.attendance !== "unmarked")
	)
		return undefined;
	const reply = partId ? partResponse(row, partId) : row.response;
	return reply === "waiting" ? undefined : reply;
};
export const sections = (
	event: ClubEvent,
	pairs: Map<string, ClubEvent>,
): { id: string; start: string; partId?: string }[] => {
	if (!/^sporteasy:\d+$/.test(event.id)) return [];
	const hockey = pairs.get(event.id);
	if (!event.parts?.length)
		return hockey ? [] : [{ id: event.id, start: event.start }];
	const training = event.parts.find((p) => p.id === "training");
	const game = event.parts.find((p) => p.id === "hockey");
	if (
		!hockey ||
		event.parts.length !== 2 ||
		!training ||
		!game ||
		event.date !== hockey.date ||
		training.end !== game.start ||
		game.start !== hockey.start ||
		game.end !== hockey.end ||
		event.start !== training.start ||
		event.end !== game.end
	)
		return [];
	return [
		{ id: event.id, start: training.start, partId: training.id },
		{ id: hockey.id, start: game.start, partId: game.id },
	];
};
