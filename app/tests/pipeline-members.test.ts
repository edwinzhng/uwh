import { expect, test } from "bun:test";
import { convexTest } from "convex-test";
import { api } from "../convex/_generated/api";
import schema from "../convex/schema";
import { defaultSeasonId } from "../src/domain/seasons";
import { restoreFetchAfterSuite } from "./fixtures/convex-globals";

restoreFetchAfterSuite();

const paginationOpts = { numItems: 40, cursor: null };

const setup = async () => {
	const t = convexTest(schema, {
		"./_generated/api.js": () => import("../convex/_generated/api"),
		"./pipeline.ts": () => import("../convex/pipeline"),
		"./pages.ts": () => import("../convex/pages"),
		"./imports.ts": () => import("../convex/imports"),
		"./club.ts": () => import("../convex/club"),
	});
	const admin = await t.run(async (ctx) => {
		const adminId = await ctx.db.insert("users", {
			emailVerificationTime: Date.now(),
		});
		const session = await ctx.db.insert("authSessions", {
			userId: adminId,
			expirationTime: Date.now() + 60000,
		});
		const clubId = await ctx.db.insert("clubs", {
			ownerId: adminId,
			name: "Test",
			reminders: false,
		});
		await ctx.db.insert("memberships", {
			clubId,
			userId: adminId,
			name: "Admin",
			personId: "admin",
			children: [],
			coachPrograms: [],
			admin: true,
		});
		await ctx.db.insert("members", {
			clubId,
			value: {
				id: "admin",
				name: "Admin",
				programs: ["club"],
				position: "",
				rating: 3,
				registration: "approved",
				goal: "",
				steps: 0,
			},
		});
		await ctx.db.insert("members", {
			clubId,
			value: {
				id: "pipeline-mye6muuy-u2bsjx",
				name: "Margaret Tsang",
				programs: ["club"],
				position: "",
				rating: 3,
				registration: "approved",
				goal: "",
				steps: 0,
			},
		});
		await ctx.db.insert("pipelinePlayers", {
			clubId,
			id: "pipeline-mye6muuy-u2bsjx",
			name: "Margaret Tsang",
			guest: true,
			personId: "pipeline-mye6muuy-u2bsjx",
			contacted: true,
			trialing: true,
			registered: true,
			paid: true,
			waiver: true,
			member: true,
			lastTickedAt: Date.now(),
			createdAt: Date.now(),
		});
		return `${adminId}|${session}`;
	});
	return { t, actor: t.withIdentity({ subject: admin }) };
};

const memberNames = async (
	actor: ReturnType<Awaited<ReturnType<typeof setup>>["t"]["withIdentity"]>,
	search = "",
): Promise<string[]> =>
	(
		await actor.query(api.pages.members, {
			search,
			paginationOpts,
		})
	).page.map((row: { member: { name: string } }) => row.member.name);

test("archived pipeline guests leave member lists while active guests and promoted members stay", async () => {
	const { t, actor } = await setup();
	const guestId = await actor.mutation(api.pipeline.add, {
		name: "Maya Chen",
	});
	expect(await memberNames(actor)).toContain("Maya Chen");
	expect(await memberNames(actor, "Maya")).toContain("Maya Chen");
	expect(await memberNames(actor)).toContain("Margaret Tsang");
	await actor.mutation(api.pipeline.archive, { id: guestId });
	expect(await memberNames(actor)).not.toContain("Maya Chen");
	expect(await memberNames(actor, "Maya")).not.toContain("Maya Chen");
	expect(await memberNames(actor)).toContain("Margaret Tsang");
	expect(await memberNames(actor)).toContain("Admin");
	expect((await actor.query(api.pipeline.list, {})).at(0)?.stage).toBe(
		"archived",
	);
	const stored = await t.run(async (ctx) =>
		ctx.db
			.query("members")
			.collect()
			.then((rows) => rows.find((row) => row.value.id === guestId)),
	);
	expect(stored?.value.name).toBe("Maya Chen");
	await actor.mutation(api.pipeline.unarchive, { id: guestId });
	expect(await memberNames(actor)).toContain("Maya Chen");
});

test("member import ignores archived pipeline guests with the same name", async () => {
	const { actor } = await setup();
	const guestId = await actor.mutation(api.pipeline.add, {
		name: "Maya Chen",
	});
	const activeDuplicate = await actor.query(api.imports.preview, {
		source: "roster",
		kind: "members",
		seasonId: defaultSeasonId,
		rows: [{ source_id: "maya", name: "Maya Chen" }],
	});
	expect(activeDuplicate.plans.at(0)?.status).toBe("error");
	expect(activeDuplicate.plans.at(0)?.error).toBe(
		`Member already exists. Set existing member ID to ${guestId}.`,
	);
	await actor.mutation(api.pipeline.archive, { id: guestId });
	const preview = await actor.query(api.imports.preview, {
		source: "roster",
		kind: "members",
		seasonId: defaultSeasonId,
		rows: [{ source_id: "maya", name: "Maya Chen" }],
	});
	expect(preview.plans.at(0)?.status).toBe("create");
	const promotedDuplicate = await actor.query(api.imports.preview, {
		source: "roster",
		kind: "members",
		seasonId: defaultSeasonId,
		rows: [{ source_id: "margaret", name: "Margaret Tsang" }],
	});
	expect(promotedDuplicate.plans.at(0)?.status).toBe("error");
	expect(promotedDuplicate.plans.at(0)?.error).toBe(
		"Member already exists. Set existing member ID to pipeline-mye6muuy-u2bsjx.",
	);
});
