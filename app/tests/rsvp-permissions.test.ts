import { afterEach, beforeEach, expect, setSystemTime, test } from "bun:test";
import { convexTest } from "convex-test";
import { api } from "../convex/_generated/api";
import schema from "../convex/schema";
import { initialAppData, previewAccounts } from "../src/demo/app-data";
import { reduceApp } from "../src/domain/app-reducer";
import { eventResponse } from "../src/domain/app-rules";
import type { Account, ClubEvent } from "../src/domain/app-types";
import { restoreFetchAfterSuite } from "./fixtures/convex-globals";

restoreFetchAfterSuite();

const account = (id: string): Account => {
	const found = previewAccounts.find((entry) => entry.id === id);
	if (!found) throw new Error(`Missing fixture ${id}`);
	return found;
};
const player: Account = {
	id: "jordan",
	name: "Jordan Lee",
	personId: "jordan",
	children: [],
	coachPrograms: [],
	admin: false,
};
const admin = account("morgan");
const coach = account("casey");
const parent = account("jamie");
const respond = (
	actor: Account,
	personId: string,
	response: "going" | "unavailable",
	eventId = "club-thu",
) =>
	reduceApp(initialAppData, actor, {
		type: "respond",
		eventId,
		personId,
		response,
	});

beforeEach((): void => {
	setSystemTime(new Date("2026-09-08T18:00:00Z"));
});
afterEach((): void => {
	setSystemTime();
});

test("admins can set another member RSVP", (): void => {
	const next = respond(admin, "jordan", "unavailable");
	expect(eventResponse(next, "club-thu", "jordan").response).toBe(
		"unavailable",
	);
	expect(eventResponse(next, "club-thu", "casey").response).toBe("going");
});

test("coaches can set another member RSVP", (): void => {
	const next = respond(coach, "jordan", "unavailable");
	expect(eventResponse(next, "club-thu", "jordan").response).toBe(
		"unavailable",
	);
});

test("regular members cannot change another member RSVP", (): void => {
	expect(() => respond(player, "casey", "unavailable")).toThrow(
		"You don’t have access to this action.",
	);
	expect(eventResponse(initialAppData, "club-thu", "casey").response).toBe(
		"going",
	);
});

test("parents can still change a linked child RSVP", (): void => {
	const next = respond(parent, "sam", "unavailable");
	expect(eventResponse(next, "club-thu", "sam").response).toBe("unavailable");
	expect(() => respond(parent, "jordan", "unavailable")).toThrow(
		"You don’t have access to this action.",
	);
});

test("members still cannot RSVP after signup closes, while staff can", (): void => {
	const closed = {
		...initialAppData,
		events: initialAppData.events.map((event) =>
			event.id === "club-thu"
				? { ...event, signup: "closed" as const, closesAt: 1 }
				: event,
		),
	};
	expect(() =>
		reduceApp(closed, player, {
			type: "respond",
			eventId: "club-thu",
			personId: "jordan",
			response: "unavailable",
		}),
	).toThrow("Signup is not open.");
	const next = reduceApp(closed, coach, {
		type: "respond",
		eventId: "club-thu",
		personId: "jordan",
		response: "unavailable",
	});
	expect(eventResponse(next, "club-thu", "jordan").response).toBe(
		"unavailable",
	);
});

test("staff can mark a series commitment unavailable without the member form", (): void => {
	const committed = {
		...initialAppData,
		responses: [
			...initialAppData.responses.filter(
				(entry) =>
					!(entry.eventId === "club-thu" && entry.personId === "jordan"),
			),
			{
				eventId: "club-thu",
				personId: "jordan",
				response: "going" as const,
				attendance: "unmarked" as const,
				seriesExpected: true,
			},
		],
	};
	expect(() =>
		reduceApp(committed, player, {
			type: "respond",
			eventId: "club-thu",
			personId: "jordan",
			response: "unavailable",
		}),
	).toThrow("Use the series attendance form and provide a reason.");
	expect(() =>
		reduceApp(
			committed,
			{ ...coach, personId: "jordan" },
			{
				type: "respond",
				eventId: "club-thu",
				personId: "jordan",
				response: "unavailable",
			},
		),
	).toThrow("Use the series attendance form and provide a reason.");
	const next = reduceApp(committed, admin, {
		type: "respond",
		eventId: "club-thu",
		personId: "jordan",
		response: "unavailable",
	});
	expect(eventResponse(next, "club-thu", "jordan").response).toBe(
		"unavailable",
	);
});

const memberValue = (id: string, name: string) => ({
	id,
	name,
	programs: ["club"],
	position: "Player",
	rating: 3,
	registration: "approved" as const,
	goal: "",
	steps: 0,
});

test("club.respond lets coaches and admins change another member and keeps going silent", async (): Promise<void> => {
	const t = convexTest(schema, {
		"./_generated/api.js": () => import("../convex/_generated/api"),
		"./club.ts": () => import("../convex/club"),
		"./notifications.ts": () => import("../convex/notifications"),
	});
	const event: ClubEvent = {
		id: "practice",
		title: "Thursday practice",
		date: "2027-06-10",
		start: "19:45",
		end: "21:00",
		venue: "Pool",
		program: "club",
		kind: "training",
		signup: "open",
		opensAt: Date.now() - 60_000,
		closesAt: Date.now() + 86_400_000,
		description: "",
		cancelled: false,
	};
	const subjects = await t.run(async (ctx) => {
		const clubId = await ctx.db.insert("clubs", {
			ownerId: await ctx.db.insert("users", {
				emailVerificationTime: Date.now(),
			}),
			name: "Test",
			reminders: false,
		});
		await ctx.db.insert("events", { clubId, value: event });
		for (const person of [
			memberValue("admin", "Admin"),
			memberValue("coach", "Coach"),
			memberValue("player", "Player"),
			memberValue("parent", "Parent"),
			memberValue("child", "Child"),
			memberValue("other", "Other"),
		])
			await ctx.db.insert("members", { clubId, value: person });
		const roles = [
			{
				personId: "admin",
				children: [] as string[],
				coachPrograms: [] as string[],
				admin: true,
			},
			{
				personId: "coach",
				children: [] as string[],
				coachPrograms: ["club"],
				admin: false,
			},
			{
				personId: "player",
				children: [] as string[],
				coachPrograms: [] as string[],
				admin: false,
			},
			{
				personId: "parent",
				children: ["child"],
				coachPrograms: [] as string[],
				admin: false,
			},
		];
		const created: Record<string, string> = {};
		for (const role of roles) {
			const userId = await ctx.db.insert("users", {
				emailVerificationTime: Date.now(),
			});
			const session = await ctx.db.insert("authSessions", {
				userId,
				expirationTime: Date.now() + 60_000,
			});
			await ctx.db.insert("memberships", {
				clubId,
				userId,
				name: role.personId,
				personId: role.personId,
				children: role.children,
				coachPrograms: role.coachPrograms,
				admin: role.admin,
			});
			created[role.personId] = `${userId}|${session}`;
		}
		return created;
	});
	const actor = (personId: string) =>
		t.withIdentity({ subject: subjects[personId] ?? "" });
	const apply = (
		personId: string,
		target: string,
		response: "going" | "unavailable",
	) =>
		actor(personId).mutation(api.club.apply, {
			action: {
				type: "respond",
				eventId: "practice",
				personId: target,
				response,
			},
		});
	await apply("admin", "other", "going");
	await apply("coach", "player", "unavailable");
	await expect(apply("player", "other", "going")).rejects.toThrow(
		"You don’t have access to this action.",
	);
	await apply("parent", "child", "unavailable");
	await expect(apply("parent", "other", "going")).rejects.toThrow(
		"You don’t have access to this action.",
	);
	const saved = await t.run(async (ctx) => ({
		responses: await ctx.db.query("responses").collect(),
		jobs: await ctx.db.query("pushJobs").collect(),
	}));
	expect(
		saved.responses.find((row) => row.value.personId === "other")?.value
			.response,
	).toBe("going");
	expect(
		saved.responses.find((row) => row.value.personId === "player")?.value
			.response,
	).toBe("unavailable");
	expect(
		saved.responses.find((row) => row.value.personId === "child")?.value
			.response,
	).toBe("unavailable");
	expect(saved.jobs.some((job) => job.topic === "rsvpNo")).toBe(true);
	expect(
		saved.jobs.filter((job) => job.topic !== "rsvpNo" && job.kind === "events"),
	).toEqual([]);
});
