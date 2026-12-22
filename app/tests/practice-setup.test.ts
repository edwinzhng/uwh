import { expect, test } from "bun:test";
import { initialAppData } from "../src/demo/app-data";
import { supportsLineup } from "../src/domain/event-lineups";
import { attendingCount } from "../src/domain/response-index";
import {
	initialPracticeDates,
	initialSeasons,
	nextSeasonDraft,
} from "../src/domain/seasons";

test("an annual season suggests the following year without changing existing seasons", (): void => {
	const draft = nextSeasonDraft(initialSeasons);
	expect(draft).toEqual({
		name: "2027–2028",
		start: "2027-09-01",
		end: "2028-08-31",
	});
	expect(nextSeasonDraft([])).toBeUndefined();
	expect(
		nextSeasonDraft([
			{ id: "spring", name: "Spring", start: "2027-03-01", end: "2027-05-31" },
		]),
	).toBeUndefined();
});
test("new practices start inside a future season and stop at the season boundary", (): void => {
	const season = {
		id: "2027",
		name: "Fall",
		start: "2027-09-01",
		end: "2027-10-31",
	};
	expect(initialPracticeDates("2026-12-22", season)).toEqual({
		startDate: "2027-09-01",
		endDate: "2027-09-29",
		weekday: 3,
	});
	expect(initialPracticeDates("2027-10-24", season)).toEqual({
		startDate: "2027-10-24",
		endDate: "2027-10-31",
		weekday: 7,
	});
});
test("a game supports a lineup but training-only or cancelled practices do not", (): void => {
	const event = initialAppData.events.find((entry) => entry.id === "club-thu");
	if (!event) throw Error("Missing practice");
	expect(supportsLineup(event)).toBe(true);
	expect(
		supportsLineup({
			...event,
			kind: "training",
			parts: event.parts?.filter((part) => part.kind === "training"),
		}),
	).toBe(false);
	expect(supportsLineup({ ...event, kind: "hockey", parts: undefined })).toBe(
		true,
	);
	expect(supportsLineup({ ...event, cancelled: true })).toBe(false);
});
test("schedule and home count each attending player once per event", (): void => {
	const reply = {
		eventId: "game",
		personId: "one",
		response: "going",
		attendance: "unmarked",
	} as const;
	const replies = [
		reply,
		reply,
		{ ...reply, personId: "two" },
		{ ...reply, eventId: "other" },
		{ ...reply, personId: "three", response: "waiting" as const },
	];
	expect(attendingCount(replies, "game")).toBe(2);
	expect(attendingCount(replies, "missing")).toBe(0);
});
