import { test } from "bun:test";
import assert from "node:assert/strict";
import { convexTest } from "convex-test";
import { api } from "../convex/_generated/api";
import schema from "../convex/schema";
import { restoreFetchAfterSuite } from "./fixtures/convex-globals";

restoreFetchAfterSuite();

for (const scenario of [
	"family",
	"wrong email",
	"unverified",
	"archived child",
	"revoked",
	"unrelated player",
]) {
	test(`Roster sign-in: ${scenario}`, async () => {
		const t = convexTest(schema, {
			"./_generated/api.js": () => import("../convex/_generated/api"),
			"./invites.ts": () => import("../convex/invites"),
		});
		const { subject, clubId } = await t.run(async (ctx) => {
			const email = "parent@example.org";
			const userId = await ctx.db.insert("users", {
				email: scenario === "wrong email" ? "someone@example.org" : email,
				emailVerificationTime:
					scenario === "unverified" ? undefined : Date.now(),
			});
			const session = await ctx.db.insert("authSessions", {
				userId,
				expirationTime: Date.now() + 60000,
			});
			const clubId = await ctx.db.insert("clubs", {
				ownerId: userId,
				name: "Test",
				reminders: false,
			});
			for (const id of ["parent", "one", "two", "other"])
				await ctx.db.insert("members", {
					clubId,
					value: {
						id,
						name: id,
						archived: id === "two" && scenario === "archived child",
						programs: ["club"],
						position: "",
						rating: 3,
						registration: "submitted",
						goal: "",
						steps: 0,
					},
				});
			await ctx.db.insert("clubInvites", {
				clubId,
				email,
				personId: "parent",
				householdPersonIds:
					scenario === "unrelated player" ? [] : ["one", "two"],
				revision: 1,
				expiresAt: Date.now() - 60000,
				lastSentAt: 0,
				state: scenario === "revoked" ? "revoked" : "pending",
				delivery: "roster",
				siteUrl: "https://example.org",
			});
			return { clubId, subject: `${userId}|${session}` };
		});
		const actor = t.withIdentity({ subject });
		const join = () =>
			actor.mutation(api.invites.acceptPendingForCurrentUser, {});
		const ok = scenario === "family" || scenario === "unrelated player";
		if (scenario === "archived child") await assert.rejects(join);
		else assert.equal(await join(), ok ? clubId : null);
		if (ok) assert.equal(await join(), null);
		await t.run(async (ctx) => {
			const members = await ctx.db.query("memberships").collect();
			const links = await ctx.db.query("householdLinks").collect();
			assert.equal(members.length, ok ? 1 : 0);
			const children = scenario === "family" ? ["one", "two"] : [];
			assert.deepEqual(links.map((l) => l.personId).sort(), children);
			if (ok) {
				assert.deepEqual(members.at(0)?.children, children);
				assert.equal(members.at(0)?.admin, false);
			}
		});
	});
}

import { saveAuthUser } from "../convex/auth_users";

for (const first of ["primary@example.org", "alternate@example.org"]) {
	test(`Both approved addresses resolve to one account starting with ${first}`, async () => {
		const t = convexTest(schema, {
			"./_generated/api.js": () => import("../convex/_generated/api"),
			"./invites.ts": () => import("../convex/invites"),
		});
		const primary = "primary@example.org",
			alternate = "alternate@example.org";
		const second = first === primary ? alternate : primary;
		const { subject, clubId, userId, other } = await t.run(async (ctx) => {
			const userId = await ctx.db.insert("users", { email: first });
			const other = await ctx.db.insert("users", { email: second });
			const session = await ctx.db.insert("authSessions", {
				userId,
				expirationTime: Date.now() + 60000,
			});
			const clubId = await ctx.db.insert("clubs", {
				ownerId: userId,
				name: "Test",
				reminders: false,
			});
			await ctx.db.insert("members", {
				clubId,
				value: {
					id: "player",
					name: "Player",
					programs: ["club"],
					position: "",
					rating: 3,
					registration: "submitted",
					goal: "",
					steps: 0,
				},
			});
			await ctx.db.insert("clubInvites", {
				clubId,
				email: primary,
				alternateEmail: alternate,
				personId: "player",
				householdPersonIds: [],
				revision: 1,
				lastSentAt: 0,
				state: "pending",
				delivery: "roster",
				siteUrl: "https://example.org",
			});
			await saveAuthUser(ctx, {
				existingUserId: userId,
				type: "verification",
				profile: { email: first, emailVerified: true },
			});
			return { subject: `${userId}|${session}`, clubId, userId, other };
		});
		assert.equal(
			await t
				.withIdentity({ subject })
				.mutation(api.invites.acceptPendingForCurrentUser, {}),
			clubId,
		);
		await t.run(async (ctx) => {
			assert.equal(
				await saveAuthUser(ctx, {
					existingUserId: other,
					type: "verification",
					profile: { email: second, emailVerified: false },
				}),
				other,
			);
			assert.equal(
				await saveAuthUser(ctx, {
					existingUserId: other,
					type: "verification",
					profile: { email: second, emailVerified: true },
				}),
				userId,
			);
			assert.equal((await ctx.db.query("memberships").collect()).length, 1);
			assert.equal((await ctx.db.get(other))?.emailVerificationTime, undefined);
		});
	});
}
