import { expect, test } from "bun:test";
import type { ClubEvent, EventResponse } from "../src/domain/app-types";
import { combinePractice } from "../src/domain/practice-consolidation";
import {
	direction,
	observations,
	playerReply,
	sections,
} from "./sporteasy-plan";

test("only explicit changes move and an initial disagreement needs review", (): void => {
	expect(direction("going", "unavailable")).toBe("review");
	expect(direction("going", "unavailable", "unanswered")).toBe("review");
	expect(direction("going", "unavailable", "going")).toBe("toApp");
	expect(direction("going", "unavailable", "unavailable")).toBe("toSportEasy");
	expect(direction("unanswered", "going")).toBe("toApp");
	expect(direction("unavailable", "unanswered")).toBe("toSportEasy");
	expect(direction("unanswered", "going", "going")).toBe("review");
	expect(direction("going", "going", "unavailable")).toBe("equal");
});
test("reject duplicate and non-RSVP observations", (): void => {
	const row = {
		date: "2026-12-20",
		start: "19:15",
		eventId: "111",
		memberId: "222",
		reply: "going",
	};
	expect(() => observations([row, row])).toThrow();
	expect(() => observations([{ ...row, reply: "present" }])).toThrow();
	expect(() => observations([{ ...row, memberId: "Alex" }])).toThrow();
});
test("split practice replies stay independent and protected records are ignored", (): void => {
	const row: EventResponse = {
		eventId: "event",
		personId: "member",
		response: "going",
		partIds: ["training"],
		declinedPartIds: ["hockey"],
		attendance: "unmarked",
	};
	expect(playerReply(row, "training")).toBe("going");
	expect(playerReply(row, "hockey")).toBe("unavailable");
	expect(playerReply({ ...row, attendance: "present" })).toBeUndefined();
	expect(playerReply({ ...row, response: "waiting" })).toBeUndefined();
	expect(playerReply({ ...row, seriesExpected: true })).toBeUndefined();
});
test("only a matched pair can produce two independent SportEasy events", (): void => {
	const training: ClubEvent = {
		id: "sporteasy:11",
		title: "Training",
		date: "2026-12-20",
		start: "19:15",
		end: "20:00",
		kind: "training",
		venue: "Pool",
		program: "program",
		description: "",
		signup: "open",
		cancelled: false,
	};
	const hockey: ClubEvent = {
		...training,
		id: "sporteasy:22",
		start: "20:00",
		end: "21:00",
		kind: "hockey",
	};
	const event = combinePractice({ training, hockey });
	expect(sections(event, new Map())).toEqual([]);
	expect(
		sections(event, new Map([[training.id, hockey]])).map((r) => [
			r.id,
			r.partId,
		]),
	).toEqual([
		[training.id, "training"],
		[hockey.id, "hockey"],
	]);
	expect(
		sections(event, new Map([[training.id, { ...hockey, start: "20:15" }]])),
	).toEqual([]);
});

import {
	markSportAttendance,
	sportAttendance,
	sportPractice,
} from "../src/domain/sporteasy-attendance";

test("Monday never syncs and non-Monday check-ins stay separate from replies", (): void => {
	const event: ClubEvent = {
		id: "sporteasy:111",
		title: "Training",
		date: "2026-12-20",
		start: "19:15",
		end: "20:00",
		kind: "training",
		venue: "Pool",
		program: "program",
		description: "",
		signup: "closed",
		cancelled: false,
	};
	expect(sportPractice(event)).toBe(true);
	expect(sportPractice({ ...event, date: "2026-12-21" })).toBe(false);
	expect(sportPractice({ ...event, program: "monday-training" })).toBe(false);
	expect(sportPractice({ ...event, cancelled: true })).toBe(false);
	expect(
		[
			"On time",
			"Late",
			"Excused",
			"Not excused",
			"Not selected",
			"Unknown",
		].map(sportAttendance),
	).toEqual(["present", "late", "absent", "absent", "absent", undefined]);
	const split = combinePractice({
		training: event,
		hockey: {
			...event,
			id: "sporteasy:222",
			kind: "hockey",
			start: "20:00",
			end: "21:00",
		},
	});
	const row: EventResponse = {
		personId: "p",
		eventId: event.id,
		response: "unavailable",
		attendance: "unmarked",
	};
	const first = markSportAttendance(split, row, "training", "late");
	const both = markSportAttendance(split, first, "hockey", "present");
	expect(both.response).toBe("unavailable");
	expect(both.attendance).toBe("late");
	expect(both.partAttendance?.map((r) => r.attendance)).toEqual([
		"late",
		"present",
	]);
	expect(() => markSportAttendance(split, row, undefined, "present")).toThrow();
	expect(direction("present", "late", "present")).toBe("toApp");
	expect(direction("late", "absent", "absent")).toBe("toSportEasy");
	expect(direction("late", "absent")).toBe("review");
});
