import { expect, test } from "bun:test";
import type { EventResponse } from "../src/domain/app-types";
import { clubTimestamp } from "../src/domain/event-time";
import { eventAtCapacity } from "../src/domain/response-index";

test("capacity counts confirmed players and reserved places once per practice", (): void => {
	const reply: EventResponse = {
		eventId: "one",
		personId: "a",
		attendance: "unmarked",
		response: "going",
	};
	const responses: EventResponse[] = [
		reply,
		reply,
		{ ...reply, eventId: "two", personId: "b" },
		{ ...reply, personId: "c", response: "waiting" },
		{ ...reply, personId: "d", seriesExpected: true, response: "unavailable" },
	];
	expect(eventAtCapacity(responses, "one")).toBe(false);
	expect(eventAtCapacity(responses, "one", 2)).toBe(true);
	expect(eventAtCapacity(responses, "one", 3)).toBe(false);
	expect(eventAtCapacity(responses, "two", 2)).toBe(false);
	expect(eventAtCapacity([], "one", 0)).toBe(true);
	expect(
		eventAtCapacity([...responses, { ...reply, personId: "e" }], "one", 3),
	).toBe(true);
});
test("repeated clock lookups respect date, zone, time and rejected DST gaps", (): void => {
	for (const zone of [
		"America/Toronto",
		"America/Chicago",
		"America/Toronto",
	]) {
		const hour = zone === "America/Toronto" ? 17 : 18;
		expect(clubTimestamp("2026-12-21", "12:00", zone)).toBe(
			Date.UTC(2026, 11, 21, hour),
		);
		expect(clubTimestamp("2026-12-22", "12:30", zone)).toBe(
			Date.UTC(2026, 11, 22, hour, 30),
		);
		expect(() => clubTimestamp("2026-03-08", "02:30", zone)).toThrow();
	}
});
