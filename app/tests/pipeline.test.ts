import { describe, expect, test } from "bun:test";
import { convexTest } from "convex-test";
import { api } from "../convex/_generated/api";
import schema from "../convex/schema";
import {
	applyPipelineCheck,
	applyPipelineLastContact,
	applyPipelineNote,
	applyPipelineTrialStart,
	pipelineQuiet,
	pipelineStage,
	pipelineTrialOver,
	presentPipelineRow,
} from "../src/domain/pipeline";
import { restoreFetchAfterSuite } from "./fixtures/convex-globals";

restoreFetchAfterSuite();

const base = {
	id: "p1",
	name: "Maya Chen",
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
	test("keeps Contacted before Trialing and lets Member be ticked by hand", () => {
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
		expect(pipelineTrialOver(trialing.trialStart, "2027-01-16")).toBe(false);
		expect(pipelineTrialOver(trialing.trialStart, "2027-01-17")).toBe(true);
		const registered = applyPipelineCheck(
			trialing,
			"registered",
			true,
			"2027-01-06",
		);
		const paid = applyPipelineCheck(registered, "paid", true, "2027-01-06");
		const waiver = applyPipelineCheck(paid, "waiver", true, "2027-01-06");
		expect(waiver.member).toBe(false);
		expect(
			applyPipelineCheck(waiver, "member", true, "2027-01-06").member,
		).toBe(true);
		expect(applyPipelineCheck(base, "paid", true, "2027-01-02").paid).toBe(
			true,
		);
	});

	test("groups rows by stage and marks quiet after more than 14 days", () => {
		expect(pipelineQuiet("2026-12-19", "2027-01-02")).toBe(false);
		expect(pipelineQuiet("2026-12-18", "2027-01-02")).toBe(true);
		expect(pipelineStage({ ...base, quiet: false })).toBe("contacted");
		expect(pipelineStage({ ...base, trialing: true, quiet: false })).toBe(
			"trialing",
		);
		expect(pipelineStage({ ...base, registered: true, quiet: false })).toBe(
			"signing",
		);
		expect(pipelineStage({ ...base, quiet: true })).toBe("quiet");
		expect(pipelineStage({ ...base, archived: true, quiet: true })).toBe(
			"archived",
		);
		const row = presentPipelineRow(
			{ ...base, lastTickedAt: Date.parse("2026-12-18T12:00:00Z") },
			"2027-01-02",
			["2026-12-30"],
			() => "2026-12-18",
		);
		expect(row.lastActivity).toBe("2026-12-30");
		expect(row.quiet).toBe(false);
		expect(
			presentPipelineRow(
				{
					...base,
					trialing: true,
					trialStart: "2026-12-18",
					lastTickedAt: Date.parse("2027-01-01T12:00:00Z"),
				},
				"2027-01-02",
				[],
				() => "2027-01-01",
			).trialOver,
		).toBe(true);
		const quiet = presentPipelineRow(
			{
				...base,
				contacted: true,
				lastTickedAt: Date.parse("2026-12-10T12:00:00Z"),
				lastContact: "2026-12-30",
			},
			"2027-01-02",
			[],
			() => "2026-12-10",
		);
		expect(quiet.lastActivity).toBe("2026-12-30");
		expect(quiet.quiet).toBe(false);
		expect(
			presentPipelineRow(
				{
					...base,
					contacted: true,
					lastTickedAt: Date.parse("2026-12-10T12:00:00Z"),
					lastContact: "2026-12-01",
				},
				"2027-01-02",
				["2026-12-20"],
				() => "2026-12-10",
			).lastActivity,
		).toBe("2026-12-20");
	});

	test("keeps a backfilled last contact from bumping admin activity", () => {
		const quietAt = Date.parse("2026-12-10T12:00:00Z");
		const quiet = {
			...base,
			contacted: true,
			lastTickedAt: quietAt,
		};
		const ticked = applyPipelineCheck(
			quiet,
			"trialing",
			true,
			"2027-01-02",
			"2026-12-12",
		);
		expect(ticked.lastContact).toBe("2026-12-12");
		expect(ticked.lastTickedAt).toBe(quietAt);
		expect(ticked.trialStart).toBe("2027-01-02");
		expect(
			applyPipelineTrialStart(ticked, "2026-12-08", "2026-12-12").lastTickedAt,
		).toBe(quietAt);
		expect(
			applyPipelineNote(ticked, "Inbox backfill", "2026-12-12").lastTickedAt,
		).toBe(quietAt);
		expect(applyPipelineLastContact(quiet, "2026-12-12").lastTickedAt).toBe(
			quietAt,
		);
		expect(
			presentPipelineRow(
				applyPipelineLastContact(quiet, "2026-12-12"),
				"2027-01-02",
				[],
				() => "2026-12-10",
			).quiet,
		).toBe(true);
		expect(() => applyPipelineLastContact(quiet, "12-12-2026")).toThrow(
			"Enter a valid last contact date.",
		);
	});
});

test("pipeline writes stay admin-only, promote members, and archive rows", async () => {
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
		check: "paid",
		value: true,
	});
	const listed = await adminActor.query(api.pipeline.list, {});
	expect(listed).toHaveLength(1);
	expect(listed.at(0)?.paid).toBe(true);
	expect(listed.at(0)?.member).toBe(false);
	expect(listed.at(0)?.trialOver).toBe(false);
	expect(listed.at(0)?.stage).toBe("signing");
	await adminActor.mutation(api.pipeline.archive, { id });
	expect((await adminActor.query(api.pipeline.list, {})).at(0)?.stage).toBe(
		"archived",
	);
	await adminActor.mutation(api.pipeline.unarchive, { id });
	await adminActor.mutation(api.pipeline.setCheck, {
		id,
		check: "member",
		value: true,
	});
	expect(await adminActor.query(api.pipeline.list, {})).toEqual([]);
	const members = await t.run(async (ctx) =>
		ctx.db
			.query("members")
			.collect()
			.then((rows) => rows.filter((row) => row.value.name === "Maya Chen")),
	);
	expect(members).toHaveLength(1);
	expect(members.at(0)?.value.id).toBe(id);
});

test("pipeline backfill writes keep a quiet row quiet", async () => {
	const t = convexTest(schema, {
		"./_generated/api.js": () => import("../convex/_generated/api"),
		"./pipeline.ts": () => import("../convex/pipeline"),
	});
	const admin = await t.run(async (ctx) => {
		const adminId = await ctx.db.insert("users", {
			emailVerificationTime: Date.now(),
		});
		const clubId = await ctx.db.insert("clubs", {
			ownerId: adminId,
			name: "Test",
			reminders: false,
		});
		const session = await ctx.db.insert("authSessions", {
			userId: adminId,
			expirationTime: Date.now() + 60000,
		});
		await ctx.db.insert("memberships", {
			clubId,
			userId: adminId,
			name: "Admin",
			personId: adminId,
			children: [],
			coachPrograms: [],
			admin: true,
		});
		return `${adminId}|${session}`;
	});
	const adminActor = t.withIdentity({ subject: admin });
	const id = await adminActor.mutation(api.pipeline.add, {
		name: "Elena Brooks",
	});
	const quietAt = Date.parse("2026-12-10T12:00:00Z");
	await t.run(async (ctx) => {
		const row = await ctx.db
			.query("pipelinePlayers")
			.filter((q) => q.eq(q.field("id"), id))
			.unique();
		if (!row) throw new Error("Choose a pipeline player.");
		await ctx.db.patch(row._id, {
			contacted: true,
			lastTickedAt: quietAt,
			createdAt: quietAt,
		});
	});
	await adminActor.mutation(api.pipeline.setLastContact, {
		id,
		lastContact: "2026-12-12",
	});
	await adminActor.mutation(api.pipeline.setCheck, {
		id,
		check: "trialing",
		value: true,
		lastContact: "2026-12-12",
	});
	await adminActor.mutation(api.pipeline.setTrialStart, {
		id,
		trialStart: "2026-12-08",
		lastContact: "2026-12-12",
	});
	await adminActor.mutation(api.pipeline.setNote, {
		id,
		note: "Inbox backfill",
		lastContact: "2026-12-12",
	});
	const listed = await adminActor.query(api.pipeline.list, {});
	expect(listed.at(0)?.lastContact).toBe("2026-12-12");
	expect(listed.at(0)?.lastTickedAt).toBe(quietAt);
	expect(listed.at(0)?.note).toBe("Inbox backfill");
	expect(listed.at(0)?.trialStart).toBe("2026-12-08");
	expect(listed.at(0)?.lastActivity).toBe("2026-12-12");
	expect(listed.at(0)?.quiet).toBe(true);
	expect(listed.at(0)?.stage).toBe("quiet");
	await adminActor.mutation(api.pipeline.setCheck, {
		id,
		check: "registered",
		value: true,
	});
	const bumped = await adminActor.query(api.pipeline.list, {});
	expect(bumped.at(0)?.lastTickedAt).toBeGreaterThan(quietAt);
	expect(bumped.at(0)?.quiet).toBe(false);
});
