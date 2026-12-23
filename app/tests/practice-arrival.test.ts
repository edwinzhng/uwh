import { expect, test } from "bun:test";
import { programReminder } from "../convex/notification_event_changes";
import { initialAppData, primaryAccount } from "../src/demo/app-data";
import { createOccurrences, validateEvent } from "../src/domain/app-rules";
import type { EventDraft } from "../src/domain/app-types";
import {
	calendarEventSlots,
	personalCalendarEvents,
} from "../src/domain/calendar-export";
import {
	coachingPartMinutes,
	practiceCoachingDuration,
} from "../src/domain/coaching-hours";
import { editedOccurrences, eventDraft } from "../src/domain/event-recurrence";
import { clubTimestamp } from "../src/domain/event-time";
import { homeAttendance } from "../src/domain/home-attendance";
import { arrivalLabel, arrivalTime } from "../src/domain/practice-arrival";
import {
	practiceWidgetProps,
	practiceWidgetSnapshot,
} from "../src/domain/practice-widget";
import { defaultProgramRsvp, saveProgram } from "../src/domain/programs";

const draft: EventDraft = {
	date: "2026-10-01",
	title: "Thursday practice",
	venue: "Pool",
	kind: "training",
	program: "club",
	description: "",
	start: "20:00",
	end: "21:30",
	arrivalMinutes: 15,
	repeat: "weekly",
	occurrences: 3,
	parts: [
		{
			id: "training",
			title: "Training",
			kind: "training",
			start: "20:00",
			end: "20:30",
		},
		{
			id: "hockey",
			title: "Hockey",
			kind: "hockey",
			start: "20:30",
			end: "21:30",
		},
	],
};
const now = Date.parse("2026-09-28T15:00:00Z");
const events = createOccurrences("test", draft);
const event = events.at(0);
if (!event) throw new Error("Missing event");
test("only the first calendar slot includes early arrival, even if a player selects hockey alone", (): void => {
	expect(validateEvent(draft)).toBeUndefined();
	expect(arrivalLabel(event)).toBe("Arrive by 7:45 PM");
	expect(practiceCoachingDuration(event)).toBe(90);
	expect(coachingPartMinutes(event)).toBe(90);
	expect(coachingPartMinutes(event, ["training"])).toBe(30);
	expect(coachingPartMinutes(event, ["hockey"])).toBe(60);
	const slots = calendarEventSlots(event);
	expect(slots.at(0)?.start).toBe(clubTimestamp(event.date, "19:45"));
	expect(slots.at(0)?.description).toContain("8–8:30pm");
	expect(slots.at(1)?.start).toBe(clubTimestamp(event.date, "20:30"));
	const hockey = personalCalendarEvents(
		[event],
		[
			{
				personId: "sam",
				eventId: event.id,
				response: "going",
				partIds: ["hockey"],
				attendance: "unmarked",
			},
		],
		"sam",
		["club"],
		false,
		now,
	);
	expect(hockey).toHaveLength(1);
	expect(hockey.at(0)?.start).toBe(slots.at(1)?.start);
	expect(hockey.at(0)?.description).not.toContain("Arrive by");
});
test("arrival is visible on the widget and excluded from player time", (): void => {
	const person = initialAppData.members.find(
		(m) => m.id === primaryAccount.personId,
	);
	if (!person) throw new Error("Missing person");
	const data = {
		...initialAppData,
		events: [
			{ ...event, eligiblePersonIds: [person.id], seasonId: "2026-2027" },
		],
		responses: [
			{
				eventId: event.id,
				personId: person.id,
				response: "going" as const,
				attendance: "present" as const,
			},
		],
	};
	expect(
		homeAttendance(
			data,
			person,
			"2026-2027",
			Date.parse("2026-10-03T12:00:00Z"),
		),
	).toEqual({ practices: 1, minutes: 90 });
	expect(
		practiceWidgetProps(
			practiceWidgetSnapshot(data, primaryAccount, person.id, now),
			"",
		).details,
	).toContain("Arrive by 7:45 PM");
});
test("series edits change arrival independently of pool hours and registration", (): void => {
	const saved = eventDraft(event);
	expect(saved.arrivalMinutes).toBe(15);
	const updated = editedOccurrences(
		events,
		event,
		{ ...saved, arrivalMinutes: 5 },
		"series",
		now,
	);
	expect(updated.map(arrivalTime)).toEqual(["19:55", "19:55", "19:55"]);
	expect(updated.map((e) => e.closesAt)).toEqual(events.map((e) => e.closesAt));
	const cleared = editedOccurrences(
		events,
		event,
		{ ...saved, arrivalMinutes: 0 },
		"single",
		now,
	);
	expect(cleared.map(arrivalTime)).toEqual(["20:00", "19:45", "19:45"]);
	expect(cleared.map(practiceCoachingDuration)).toEqual([90, 90, 90]);
});
test("weekly Monday sessions arrive five minutes early with no reduction in pool time", (): void => {
	const data = saveProgram(
		{ ...initialAppData, events: [], responses: [], programs: undefined },
		{
			id: "monday",
			name: "Monday",
			kind: "training",
			status: "active",
			archived: false,
			seasonId: "2026-2027",
			rsvp: { ...defaultProgramRsvp(), closeTime: "20:30" },
			schedule: {
				startDate: "2026-10-05",
				endDate: "2026-10-12",
				weekday: 1,
				venue: "Pool",
				arrivalMinutes: 5,
				start: "20:30",
				end: "22:00",
			},
		},
		0,
		[],
		now,
	);
	expect(data.events.map(arrivalTime)).toEqual(["20:25", "20:25"]);
	expect(data.events.map(practiceCoachingDuration)).toEqual([90, 90]);
	for (const practice of data.events)
		expect(calendarEventSlots(practice).at(0)?.start).toBe(
			clubTimestamp(practice.date, "20:25"),
		);
});
test("arrival rejects invalid offsets, previous-day arrivals and non-practices", (): void => {
	for (const arrivalMinutes of [-5, 1.5, NaN, 90])
		expect(validateEvent({ ...draft, arrivalMinutes })).toBeDefined();
	expect(
		validateEvent({ ...draft, parts: undefined, start: "00:10" }),
	).toContain("same day");
	expect(
		validateEvent({ ...draft, parts: undefined, kind: "meeting" }),
	).toContain("practices");
	expect(arrivalLabel({ start: "09:00" })).toBeUndefined();
	expect(arrivalLabel({ start: "09:00", arrivalMinutes: 15 })).toBe(
		"Arrive by 8:45 AM",
	);
});
test("a changed arrival supersedes the old reminder even with the same RSVP cutoff", (): void => {
	const practice = {
		...event,
		programRsvp: { ...defaultProgramRsvp(), reminderDays: 1 },
		closesAt: clubTimestamp(event.date, "19:00"),
	};
	const reminder = programReminder("club", practice);
	expect(reminder?.at).toBe(clubTimestamp("2026-09-30", "19:45"));
	expect(
		programReminder("club", { ...practice, arrivalMinutes: 5 })?.key,
	).not.toBe(reminder?.key);
	expect(
		programReminder("club", { ...practice, cancelled: true }),
	).toBeUndefined();
});
