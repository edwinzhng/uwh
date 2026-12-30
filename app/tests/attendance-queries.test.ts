import { expect, test } from "bun:test";
import { convexTest } from "convex-test";
import { api } from "../convex/_generated/api";
import schema from "../convex/schema";
import type { ClubEvent } from "../src/domain/app-types";
import { restoreFetchAfterSuite } from "./fixtures/convex-globals";

restoreFetchAfterSuite();

test("home, history and standings share season dates, completed practices and household access", async (): Promise<void> => {
	const t = convexTest(schema, {
		"./_generated/api.js": () => import("../convex/_generated/api"),
		"./attendance_reports.ts": () => import("../convex/attendance_reports"),
		"./attendance.ts": () => import("../convex/attendance"),
	});
	const subject = await t.run(async (ctx) => {
		const userId = await ctx.db.insert("users", {
			emailVerificationTime: Date.now(),
		});
		const session = await ctx.db.insert("authSessions", {
			userId,
			expirationTime: Date.now() + 60000,
		});
		const clubId = await ctx.db.insert("clubs", {
			ownerId: userId,
			name: "Club",
			reminders: false,
			seasons: [
				{
					id: "2026-2027",
					name: "Test season",
					start: "2024-09-02",
					end: "2025-08-30",
				},
			],
		});
		await ctx.db.insert("memberships", {
			clubId,
			userId,
			name: "Parent",
			personId: "parent",
			children: ["child"],
			coachPrograms: [],
			admin: false,
		});
		for (const id of ["child", "other"])
			await ctx.db.insert("members", {
				clubId,
				value: {
					id,
					name: id,
					programs: ["club"],
					position: "",
					rating: 3,
					registration: "approved",
					goal: "",
					steps: 0,
				},
			});
		const practice: ClubEvent = {
			id: "practice",
			title: "Pool",
			date: "2024-09-21",
			start: "19:00",
			end: "20:30",
			timeZone: "UTC",
			arrivalMinutes: 15,
			venue: "Pool",
			program: "club",
			kind: "training",
			signup: "closed",
			description: "",
			cancelled: false,
		};
		const events: ClubEvent[] = [
			practice,
			{ ...practice, id: "tournament", kind: "tournament" },
			{ ...practice, id: "old", date: "2024-09-01" },
			{ ...practice, id: "other-season", seasonId: "elsewhere" },
			{ ...practice, id: "cancelled", cancelled: true },
			{ ...practice, id: "restricted", eligiblePersonIds: ["other"] },
			{ ...practice, id: "ongoing", end: "22:00" },
			{ ...practice, id: "later", date: "2024-11-01" },
			{ ...practice, id: "past-season", date: "2025-08-31" },
		];
		for (const event of events) {
			await ctx.db.insert("events", { clubId, value: event });
			for (const personId of ["child", "other"])
				await ctx.db.insert("responses", {
					clubId,
					value: {
						id: `${event.id}:${personId}`,
						eventId: event.id,
						personId,
						response: "going",
						attendance: "late",
					},
				});
		}
		return `${userId}|${session}`;
	});
	const actor = t.withIdentity({ subject });
	const args = {
		personId: "child",
		seasonId: "2026-2027",
		now: Date.parse("2024-09-21T21:00:00Z"),
	};
	const totals = { practices: 1, minutes: 90 };
	expect(await actor.query(api.attendance.home, args)).toEqual(totals);
	expect(await actor.query(api.attendance.summary, args)).toMatchObject({
		total: 2,
		attendedCount: 2,
		onTime: 0,
		practice: totals,
	});
	expect(await actor.query(api.attendance.competition, args)).toEqual({
		practices: { best: 2, rank: 2 },
		minutes: { best: 180, rank: 2 },
	});
	for (const query of [
		api.attendance.home,
		api.attendance.summary,
		api.attendance.competition,
	]) {
		expect(await actor.query(query, { ...args, personId: "other" })).toBeNull();
		expect(
			await actor.query(query, { ...args, seasonId: "unknown" }),
		).toBeNull();
		expect(await t.query(query, args)).toBeNull();
	}

	const filters = { seasonId: args.seasonId, now: args.now };
	await expect(
		actor.query(api.attendance_reports.overview, filters),
	).rejects.toThrow("Coach access required");
	await t.run(async (ctx) => {
		const member = await ctx.db.query("memberships").unique();
		if (!member) throw new Error("Missing membership");
		await ctx.db.patch(member._id, { coachPrograms: ["club"] });
	});
	const { rows, ...chart } = await actor.query(
		api.attendance_reports.dashboard,
		filters,
	);
	const overview = await actor.query(api.attendance_reports.overview, filters);
	expect(overview).toMatchObject(chart);
	expect(overview.rows).toHaveLength(2);
	expect(overview.events).toBe(3);
	expect(overview.rows).toContainEqual(
		expect.objectContaining({ id: "child", total: 2 }),
	);
	expect(
		(
			await actor.query(api.attendance_reports.overview, {
				...filters,
				month: "2024-09",
			})
		).events,
	).toBe(3);
	expect(
		(
			await actor.query(api.attendance_reports.overview, {
				...filters,
				month: "2025-08",
				now: Date.parse("2025-09-01"),
			})
		).events,
	).toBe(0);
	expect(rows).toMatchObject(overview.rows);
	for (const player of overview.rows) {
		expect(player).not.toHaveProperty("monthly");
		expect(player).not.toHaveProperty("points");
	}
	expect(
		(
			await actor.query(api.attendance_reports.overview, {
				...filters,
				month: "2025-02",
			})
		).rows,
	).toEqual([]);
});
