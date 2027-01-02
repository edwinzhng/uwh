import { describe, expect, test } from "bun:test";
import { convexTest } from "convex-test";
import { api } from "../convex/_generated/api";
import schema from "../convex/schema";
import {
	applyPipelineCheck,
	pipelineMemberDone,
	pipelineQuiet,
	pipelineTrialDay,
	presentPipelineRow,
} from "../src/domain/pipeline";
import { restoreFetchAfterSuite } from "./fixtures/convex-globals";

restoreFetchAfterSuite();

const base = {
	id: "p1",
	name: "Maya Chen",
	guest: false,
	contacted: false,
	trialing: false,
	registered: false,
	paid: false,
	waiver: false,
	member: false,
	lastTickedAt: 1,
	createdAt: 1,
};

describe("pipeline checklist rules", () => {
	test("keeps Contacted before Trialing and ticks Member from the last three boxes", () => {
		expect(() =>
			applyPipelineCheck(base, "trialing", true, "2027-01-02"),
		).toThrow("Mark Contacted first.");
		const contacted = applyPipelineCheck(base, "contacted", true, "2027-01-02");
		const trialing = applyPipelineCheck(
			contacted,
			"trialing",
			true,
			"2027-01-02",
		);
		expect(trialing.trialStart).toBe("2027-01-02");
		expect(pipelineTrialDay(trialing.trialStart, "2027-01-06")).toBe(5);
		const registered = applyPipelineCheck(
			trialing,
			"registered",
			true,
			"2027-01-06",
		);
		const paid = applyPipelineCheck(registered, "paid", true, "2027-01-06");
		expect(pipelineMemberDone(paid)).toBe(false);
		const waiver = applyPipelineCheck(paid, "waiver", true, "2027-01-06");
		expect(waiver.member).toBe(true);
		expect(() =>
			applyPipelineCheck(
				{ ...base, guest: true },
				"contacted",
				true,
				"2027-01-02",
			),
		).toThrow("Guest rows only use Waiver.");
		expect(
			applyPipelineCheck({ ...base, guest: true }, "waiver", true, "2027-01-02")
				.member,
		).toBe(true);
	});

	test("marks a row quiet after more than 14 days without activity", () => {
		expect(pipelineQuiet("2026-12-19", "2027-01-02")).toBe(false);
		expect(pipelineQuiet("2026-12-18", "2027-01-02")).toBe(true);
		const row = presentPipelineRow(
			{ ...base, lastTickedAt: Date.parse("2026-12-18T12:00:00Z") },
			"2027-01-02",
			["2026-12-30"],
			() => "2026-12-18",
		);
		expect(row.lastActivity).toBe("2026-12-30");
		expect(row.quiet).toBe(false);
	});
});

test("pipeline writes stay admin-only and tick Member automatically", async () => {
	const t = convexTest(schema, {
		"./_generated/api.js": () => import("../convex/_generated/api"),
		"./pipeline.ts": () => import("../convex/pipeline"),
	});
	const { admin, player } = await t.run(async (ctx) => {
		const adminId = await ctx.db.insert("users", {
			emailVerificationTime: Date.now(),
		});
		const playerId = await ctx.db.insert("users", {
			emailVerificationTime: Date.now(),
		});
		const clubId = await ctx.db.insert("clubs", {
			ownerId: adminId,
			name: "Test",
			reminders: false,
		});
		const sessions = await Promise.all(
			[adminId, playerId].map(async (id) => {
				const session = await ctx.db.insert("authSessions", {
					userId: id,
					expirationTime: Date.now() + 60000,
				});
				await ctx.db.insert("memberships", {
					clubId,
					userId: id,
					name: "Member",
					personId: id,
					children: [],
					coachPrograms: [],
					admin: id === adminId,
				});
				return `${id}|${session}`;
			}),
		);
		return { admin: sessions.at(0) ?? "", player: sessions.at(1) ?? "" };
	});
	const adminActor = t.withIdentity({ subject: admin });
	const playerActor = t.withIdentity({ subject: player });
	await expect(playerActor.query(api.pipeline.list, {})).resolves.toEqual([]);
	await expect(
		playerActor.mutation(api.pipeline.add, { name: "Maya Chen" }),
	).rejects.toThrow("Administrator access required.");
	const id = await adminActor.mutation(api.pipeline.add, {
		name: "Maya Chen",
		email: "maya.chen@example.test",
	});
	await adminActor.mutation(api.pipeline.setCheck, {
		id,
		check: "contacted",
		value: true,
	});
	await adminActor.mutation(api.pipeline.setCheck, {
		id,
		check: "trialing",
		value: true,
	});
	await adminActor.mutation(api.pipeline.setCheck, {
		id,
		check: "registered",
		value: true,
	});
	await adminActor.mutation(api.pipeline.setCheck, {
		id,
		check: "paid",
		value: true,
	});
	await adminActor.mutation(api.pipeline.setCheck, {
		id,
		check: "waiver",
		value: true,
	});
	const rows = await adminActor.query(api.pipeline.list, {});
	expect(rows).toHaveLength(1);
	expect(rows.at(0)?.member).toBe(true);
	expect(rows.at(0)?.done).toBe(true);
	expect(rows.at(0)?.trialDay).toBe(1);
	const guestId = await adminActor.mutation(api.pipeline.add, {
		name: "Sam Ortiz",
		guest: true,
	});
	await expect(
		adminActor.mutation(api.pipeline.setCheck, {
			id: guestId,
			check: "paid",
			value: true,
		}),
	).rejects.toThrow("Guest rows only use Waiver.");
});
