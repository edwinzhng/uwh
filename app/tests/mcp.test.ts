import { setSystemTime, test } from "bun:test";
import assert from "node:assert/strict";
import { httpRouter } from "convex/server";
import { convexTest, type TestConvex } from "convex-test";
import { api, internal } from "../convex/_generated/api";
import type { Id } from "../convex/_generated/dataModel";
import { registerMcp } from "../convex/mcp_http";
import schema from "../convex/schema";
import {
	authorization,
	callback,
	clientId,
	connectionTarget,
	digest,
	randomSecret,
	resource,
} from "../src/domain/mcp-oauth";
import { restoreFetchAfterSuite } from "./fixtures/convex-globals";

restoreFetchAfterSuite();

test("only local callback origins are hidden behind connection details", (): void => {
	for (const host of ["127.0.0.1", "localhost", "[::1]"]) {
		const origin = `http://${host}:59539`;
		assert.deepEqual(
			connectionTarget(`${origin}/oauth/callback?state=private`),
			{
				local: true,
				host: `${host}:59539`,
				origin,
			},
		);
	}
	assert.deepEqual(
		connectionTarget("https://localhost.example.org:8443/connect"),
		{
			local: false,
			host: "localhost.example.org:8443",
			origin: "https://localhost.example.org:8443",
		},
	);
});

const day = 86400000;
const setup = async (): Promise<{
	t: TestConvex<typeof schema>;
	member: Id<"memberships">;
	clubId: Id<"clubs">;
	subject: string;
}> => {
	const http = httpRouter();
	registerMcp(http);
	const t = convexTest(schema, {
		"./_generated/api.js": () => import("../convex/_generated/api"),
		"./notifications.ts": () => import("../convex/notifications"),
		"./club.ts": () => import("../convex/club"),
		"./imports.ts": () => import("../convex/imports"),
		"./mcp.ts": () => import("../convex/mcp"),
		"./http.ts": async () => ({ default: http }),
	});
	const { subject, member, clubId } = await t.run(async (ctx) => {
		const userId = await ctx.db.insert("users", {
			emailVerificationTime: Date.now(),
		});
		const session = await ctx.db.insert("authSessions", {
			userId,
			expirationTime: Date.now() + 90 * day,
		});
		const clubId = await ctx.db.insert("clubs", {
			ownerId: userId,
			name: "Test",
			reminders: false,
		});
		const member = await ctx.db.insert("memberships", {
			clubId,
			userId,
			name: "Tester",
			personId: "a",
			children: [],
			coachPrograms: [],
			admin: true,
		});
		return { member, subject: `${userId}|${session}`, clubId };
	});
	return { t, subject, member, clubId };
};

type Fixture = Awaited<ReturnType<typeof setup>>;
const connect = async (
	{ t, subject }: Fixture,
	persistent?: boolean,
): Promise<{
	grantId: Id<"mcpGrants">;
	access: string;
	refresh: string;
	until?: number;
}> => {
	const actor = t.withIdentity({ subject });
	const binding = {
		client: clientId,
		redirect: callback,
		hash: randomSecret(),
		challenge: randomSecret(),
	};
	await actor.mutation(api.mcp.authorize, { ...binding, persistent });
	const access = randomSecret();
	const refresh = randomSecret();
	assert(
		await t.mutation(internal.mcp.exchange, { ...binding, access, refresh }),
	);
	const { connected, grantId, until } = await actor.query(api.mcp.status, {});
	assert(connected && grantId);
	return { grantId, access, refresh, until };
};
const rotate = (
	t: Fixture["t"],
	hash: string,
	access = randomSecret(),
	refresh = randomSecret(),
): Promise<boolean> =>
	t.mutation(internal.mcp.exchange, {
		client: clientId,
		hash,
		access,
		refresh,
	});

test("a persistent grant rotates access after 30 days and disconnect revokes both tokens", async (): Promise<void> => {
	const fixture = await setup();
	const { t, subject } = fixture;
	const grant = await connect(fixture, true);
	assert.equal(grant.until, undefined);
	const access = randomSecret();
	const refresh = randomSecret();
	const now = Date.now();
	try {
		setSystemTime(new Date(now + 3600000));
		assert.equal(
			await t.query(internal.mcp.authenticated, { access: grant.access }),
			null,
		);
		setSystemTime(new Date(now + 31 * day));
		assert(await rotate(t, grant.refresh, access, refresh));
		assert.equal(await rotate(t, grant.refresh), false);
		assert(await t.query(internal.mcp.authenticated, { access }));
		await t.withIdentity({ subject }).mutation(api.mcp.revoke, {});
		assert.equal(await t.query(internal.mcp.authenticated, { access }), null);
		assert.equal(await rotate(t, refresh), false);
	} finally {
		setSystemTime();
	}
});

test("legacy code deadlines survive refresh and prevent access, refresh and renewal at expiry", async (): Promise<void> => {
	const fixture = await setup();
	const { t, subject } = fixture;
	const actor = t.withIdentity({ subject });
	const { grantId, until, refresh } = await connect(fixture);
	const grant = await t.run((ctx) => ctx.db.get(grantId));
	assert(grant);
	assert.equal(until, grant.expires - 3600000 + 30 * day);
	try {
		const next = randomSecret();
		const access = randomSecret();
		setSystemTime(new Date(until - 60000));
		assert(await rotate(t, refresh, access, next));
		assert.equal((await actor.query(api.mcp.status, {})).until, until);
		setSystemTime(new Date(until));
		assert.equal(await t.query(internal.mcp.authenticated, { access }), null);
		assert.equal(await rotate(t, next), false);
		assert.deepEqual(await actor.query(api.mcp.status, {}), {
			connected: false,
		});
		await assert.rejects(
			actor.mutation(api.mcp.keepConnected, { grantId }),
			/no longer active/,
		);
	} finally {
		setSystemTime();
	}
});

test("only an active, unchanged connection can opt in, without replacing its tokens", async (): Promise<void> => {
	const fixture = await setup();
	const { t, subject } = fixture;
	const actor = t.withIdentity({ subject });
	const previous = await connect(fixture);
	const { grantId, until, access, refresh } = await connect(fixture, false);
	assert(until);
	await assert.rejects(
		actor.mutation(api.mcp.keepConnected, { grantId: previous.grantId }),
		/no longer active/,
	);
	assert.equal((await actor.query(api.mcp.status, {})).until, until);
	await actor.mutation(api.mcp.keepConnected, { grantId });
	assert.equal((await actor.query(api.mcp.status, {})).until, undefined);
	assert(await t.query(internal.mcp.authenticated, { access }));
	try {
		setSystemTime(new Date(until + day));
		assert(await rotate(t, refresh));
	} finally {
		setSystemTime();
	}
});

test("a role change pauses the grant, hides requests and lets the owner disconnect", async (): Promise<void> => {
	const fixture = await setup();
	const { t, subject, member } = fixture;
	const actor = t.withIdentity({ subject });
	const { grantId, access, refresh } = await connect(fixture);
	await t.mutation(internal.mcp.propose, {
		access,
		items: [
			{
				id: "",
				name: "Fins",
				size: "S",
				condition: "ready",
				quantity: 3,
			},
		],
		nonce: randomSecret(),
	});
	const { batch } = await actor.query(api.mcp.status, {});
	assert(batch);
	await t.run((ctx) => ctx.db.patch(member, { admin: false }));
	assert.deepEqual(await actor.query(api.mcp.status, {}), {
		connected: false,
		paused: true,
		origin: new URL(callback).origin,
	});
	await assert.rejects(
		actor.mutation(api.mcp.keepConnected, { grantId }),
		/no longer active/,
	);
	await assert.rejects(
		actor.mutation(api.mcp.decide, { id: batch._id, approve: true }),
		/no longer active/,
	);
	assert.equal(await t.query(internal.mcp.authenticated, { access }), null);
	assert.equal(await rotate(t, refresh), false);
	await actor.mutation(api.mcp.revoke, {});
	assert.deepEqual(await actor.query(api.mcp.status, {}), { connected: false });
	assert.equal(await t.run((ctx) => ctx.db.get(grantId)), null);
	assert.equal(
		await t.run(
			async (ctx) => (await ctx.db.get("mcpBatches", batch._id))?.status,
		),
		"rejected",
	);
});

test("a reassigned membership never reveals or disconnects the prior owner's connection", async (): Promise<void> => {
	const fixture = await setup();
	const { t, subject } = fixture;
	const actor = t.withIdentity({ subject });
	const { grantId } = await connect(fixture, true);
	await t.run(async (ctx) => {
		const userId = await ctx.db.insert("users", {
			emailVerificationTime: Date.now(),
		});
		await ctx.db.patch(grantId, { userId });
	});
	assert.deepEqual(await actor.query(api.mcp.status, {}), { connected: false });
	await actor.mutation(api.mcp.revoke, {});
	assert(await t.run((ctx) => ctx.db.get(grantId)));
});

test("OAuth enforces member permissions for inventory review and app operations", async () => {
	const { t, subject, member, clubId } = await setup();
	const actor = t.withIdentity({ subject });
	const code = randomSecret(),
		verifier = randomSecret();
	await actor.mutation(api.mcp.authorize, {
		client: clientId,
		redirect: callback,
		hash: await digest(code),
		challenge: await digest(verifier),
	});
	const post = (params: Record<string, string>) =>
		t.fetch("/oauth/token", {
			method: "POST",
			body: new URLSearchParams({ client_id: clientId, ...params }).toString(),
			headers: { "content-type": "application/x-www-form-urlencoded" },
		});
	const data = {
		grant_type: "authorization_code",
		code,
		code_verifier: verifier,
		redirect_uri: callback,
	};
	assert.equal(
		(await post({ ...data, code_verifier: randomSecret() })).status,
		400,
	);
	const tokens = await (await post(data)).json();
	assert(tokens.access_token);
	assert.equal((await post(data)).status, 400);
	const rpc = (token: string, method: string, params = {}) =>
		t.fetch("/mcp", {
			method: "POST",
			body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
			headers: {
				authorization: `Bearer ${token}`,
				"content-type": "application/json",
			},
		});
	const call = async (name: string, args = {}) =>
		(
			await (
				await rpc(tokens.access_token, "tools/call", { name, arguments: args })
			).json()
		).result;
	assert.equal((await rpc(randomSecret(), "initialize")).status, 401);
	assert.equal(
		(await (await rpc(tokens.access_token, "tools/list")).json()).result.tools
			.length,
		8,
	);
	await t.run(async (ctx) => {
		const admin = await ctx.db.get(member);
		assert(admin);
		const other = await ctx.db.insert("clubs", {
			ownerId: admin.userId,
			name: "Other",
			reminders: false,
		});
		for (const club of [clubId, other]) {
			await ctx.db.insert("events", {
				clubId: club,
				value: {
					id: "e",
					title: "Training",
					date: "2027-01-01",
					start: "19:00",
					end: "20:00",
					venue: "Pool",
					program: "A",
					kind: "training",
					signup: "closed",
					description: "Private",
					cancelled: false,
				},
			});
			await ctx.db.insert("responses", {
				clubId: club,
				value: {
					id: "r",
					personId: "x",
					eventId: "e",
					response: "going",
					attendance: "late",
					absenceReason: "Private",
				},
			});
		}
	});
	const schedule = JSON.parse(
		(await call("list_schedule", { from: "2027-01-01" })).content[0].text,
	);
	assert.equal(schedule.length, 1);
	assert.equal(schedule[0].description, undefined);
	const counts = JSON.parse(
		(await call("attendance_counts", { eventId: "e" })).content[0].text,
	);
	assert.deepEqual(counts, {
		rsvp: { going: 1, waiting: 0, unavailable: 0, unanswered: 0 },
		attendance: { present: 0, absent: 0, late: 1, unmarked: 0 },
	});
	const first = {
		id: "",
		name: "Fins",
		size: "S",
		condition: "ready",
		quantity: 3,
	};
	const items = [first, { ...first, size: "M" }];
	const list = async () =>
		JSON.parse((await call("list_inventory")).content[0].text);
	assert.match(
		(await call("propose_inventory", { items })).content[0].text,
		/Pending/,
	);
	assert.equal((await list()).length, 0);
	const decide = async (approve: boolean) =>
		actor.mutation(api.mcp.decide, {
			id: (await actor.query(api.mcp.status)).batch?._id,
			approve,
		});
	await decide(true);
	assert.equal((await list()).length, 2);
	const existing = (await list())[0];
	await call("propose_inventory", {
		items: [
			{ ...first, size: "XL" },
			{ ...existing, quantity: 1 },
		],
	});
	await t.run(async (ctx) => {
		for (const personId of ["a", "b"])
			await ctx.db.insert("loans", {
				clubId,
				value: {
					itemId: existing.id,
					personId,
					id: personId,
					returned: false,
					due: "2027-01-01",
				},
			});
	});
	await assert.rejects(decide(true), /Return borrowed/);
	assert.equal((await list()).length, 2);
	await decide(false);
	await call("propose_inventory", { items: [{ ...existing, quantity: 6 }] });
	await t.run(async (ctx) => {
		const row = await ctx.db.query("equipment").first();
		assert(row);
		await ctx.db.patch(row._id, { value: { ...row.value, quantity: 4 } });
	});
	await assert.rejects(decide(true), /Inventory changed/);
	await decide(false);
	const refresh = {
		grant_type: "refresh_token",
		refresh_token: tokens.refresh_token,
	};
	const renewed = await (await post(refresh)).json();
	assert.equal((await post(refresh)).status, 400);
	assert.equal((await rpc(tokens.access_token, "ping")).status, 401);
	assert.equal((await rpc(renewed.access_token, "ping")).status, 200);
	await t.run((ctx) => ctx.db.patch(member, { admin: false }));
	assert.equal((await rpc(renewed.access_token, "ping")).status, 401);
	await actor.mutation(api.mcp.revoke, {});
	const register = (uri: string) =>
		t.fetch("/oauth/register", {
			method: "POST",
			headers: { "content-type": "application/json" },
			body: JSON.stringify({
				redirect_uris: [uri],
				token_endpoint_auth_method: "none",
			}),
		});
	assert.equal((await register("http://example.org/callback")).status, 400);
	for (const uri of [
		"javascript:alert(1)",
		"https://",
		"https://user@agent.example/",
		"https://agent.example/#fragment",
		"https://agent.example/?state=x",
	]) {
		assert.equal((await register(uri)).status, 400);
	}
	assert.equal((await register("http://127.0.0.1:49152/oauth")).status, 201);
	const redirect = "https://chatgpt.com/connector/oauth/test-callback";
	const client = (await (await register(redirect)).json()).client_id;
	assert(client);
	assert.equal(
		await actor.query(api.mcp.registeredClient, { client, redirect }),
		true,
	);
	assert.equal(
		await actor.query(api.mcp.registeredClient, { client, redirect: callback }),
		false,
	);
	const state = randomSecret();
	const challenge = await digest(verifier);
	const params = new URLSearchParams({
		client_id: client,
		redirect_uri: redirect,
		resource,
		scope: "club",
		state,
		response_type: "code",
		code_challenge_method: "S256",
		code_challenge: challenge,
	});
	assert.deepEqual(authorization(params), {
		client,
		redirect,
		challenge,
		state,
	});
	const dynamicCode = randomSecret();
	await actor.mutation(api.mcp.authorize, {
		client,
		redirect,
		hash: await digest(dynamicCode),
		challenge: await digest(verifier),
	});
	const dynamic = {
		...data,
		code: dynamicCode,
		resource,
		redirect_uri: redirect,
		client_id: client,
	};
	assert.equal((await post({ ...dynamic, client_id: clientId })).status, 400);
	assert.equal(
		(await post({ ...dynamic, redirect_uri: callback })).status,
		400,
	);
	const agent = await (await post(dynamic)).json();
	assert(agent.refresh_token);
	assert.equal(agent.scope, "club");
	const initialized = await rpc(agent.access_token, "initialize", {
		protocolVersion: "2025-11-25",
		capabilities: {},
		clientInfo: { name: "UWH Club test", version: "0.1.0" },
	});
	assert.equal((await initialized.json()).result.serverInfo.name, "uwh-club");
	const tools = await rpc(agent.access_token, "tools/list");
	assert.deepEqual(
		(await tools.json()).result.tools
			.map((tool: { name: string }): string => tool.name)
			.sort(),
		[
			"describe_operation",
			"find_operations",
			"operation_result",
			"request_operation",
		],
	);
	const discovery = await rpc(agent.access_token, "tools/call", {
		name: "find_operations",
		arguments: { search: "attendance_reports.dashboard" },
	});
	assert.deepEqual(
		JSON.parse((await discovery.json()).result.content[0].text),
		["attendance_reports.dashboard"],
	);
	const rotate = {
		grant_type: "refresh_token",
		refresh_token: agent.refresh_token,
	};
	assert.equal((await post(rotate)).status, 400);
	const rotated = await post({ ...rotate, client_id: client, resource });
	assert.equal(rotated.status, 200);
	const next = await rotated.json();
	assert.equal((await rpc(next.access_token, "ping")).status, 200);
	assert.equal((await rpc(agent.access_token, "ping")).status, 401);
	await actor.mutation(api.mcp.revoke, {});
	const playerCode = randomSecret();
	await actor.mutation(api.mcp.authorize, {
		client: clientId,
		redirect: callback,
		hash: await digest(playerCode),
		challenge: await digest(verifier),
	});
	const player = await (await post({ ...data, code: playerCode })).json();
	const playerCall = async (name: string, args: object) =>
		(
			await rpc(player.access_token, "tools/call", { name, arguments: args })
		).json();
	assert.equal((await playerCall("list_inventory", {})).error.code, -32602);
	assert.equal(
		(await playerCall("describe_operation", { operation: "mcp.authorize" }))
			.error.code,
		-32602,
	);
	assert.equal(
		(await playerCall("describe_operation", { operation: "auth.signIn" })).error
			.code,
		-32602,
	);
	const request = async (operation: string, parameters: object) =>
		JSON.parse(
			(await playerCall("request_operation", { operation, parameters })).result
				.content[0].text,
		);
	const result = async (id: string) =>
		JSON.parse(
			(await playerCall("operation_result", { id })).result.content[0].text,
		);
	assert.equal(
		await request("notifications.preferences", {
			kind: "messages",
			enabled: false,
		}),
		null,
	);
	assert.equal(
		(await request("notifications.settings", {})).preferences.messages,
		false,
	);
	const stored = await t.run((ctx) =>
		ctx.db.query("mcpBatches").order("desc").first(),
	);
	assert(stored);
	assert.equal((await result(stored._id)).status, "approved");
	assert.equal((await result(stored._id)).result.preferences.messages, false);
	assert.equal(
		(
			await playerCall("request_operation", {
				operation: "club.add-equipment",
				parameters: { equipment: { ...first, id: "restricted" } },
			})
		).result.isError,
		true,
	);
	assert.equal(
		(
			await playerCall("request_operation", {
				operation: "club.setAccess",
				parameters: {
					accountId: "other",
					children: [],
					coachPrograms: [],
					admin: true,
				},
			})
		).result.isError,
		true,
	);
	await actor.mutation(api.mcp.revoke, {});
	assert.equal((await rpc(player.access_token, "ping")).status, 401);
	await t.run((ctx) => ctx.db.patch(member, { admin: true }));
	assert.equal((await rpc(renewed.access_token, "ping")).status, 401);
});

test("an admin connection runs attendance imports immediately", async (): Promise<void> => {
	const fixture = await setup();
	const { t, clubId } = fixture;
	const { access } = await connect(fixture);
	await t.run(async (ctx) => {
		await ctx.db.insert("members", {
			clubId,
			value: {
				id: "a",
				name: "Tester",
				programs: ["club"],
				position: "",
				rating: 3,
				registration: "approved",
				goal: "",
				steps: 0,
			},
		});
		await ctx.db.insert("events", {
			clubId,
			value: {
				id: "e",
				title: "Training",
				date: "2027-01-01",
				start: "19:00",
				end: "20:00",
				venue: "Pool",
				program: "A",
				kind: "training",
				signup: "closed",
				description: "",
				cancelled: false,
			},
		});
	});
	const request = async (name: string, input: object) =>
		JSON.parse(
			await t.mutation(internal.mcp.requestOperation, {
				access,
				name,
				input: JSON.stringify(input),
			}),
		);
	const attendance = {
		source: "SportEasy",
		kind: "attendance",
		seasonId: "2026-2027",
		rows: [
			{
				source_id: "att-1",
				member_id: "a",
				event_id: "e",
				response: "going",
				attendance: "present",
			},
		],
	};
	const preview = await request("imports.preview", attendance);
	assert.equal(preview.plans.at(0)?.status, "create");
	const history = await request("imports.history", {
		paginationOpts: { cursor: null, numItems: 10 },
	});
	assert.equal(history.page.length, 0);
	const commit = await request("imports.commit", {
		...attendance,
		expected: preview.signature,
		key: "attendance-sync",
	});
	assert.deepEqual(commit, { created: 1, skipped: 0 });
	const stored = await t.run((ctx) =>
		ctx.db.query("mcpBatches").order("desc").first(),
	);
	assert(stored);
	assert.equal(
		JSON.parse(
			await t.query(internal.mcp.operationResult, {
				access,
				id: stored._id,
			}),
		).status,
		"approved",
	);
	assert.equal(
		(
			await request("imports.preview", {
				...attendance,
				kind: "members",
				rows: [{ source_id: "one", name: "Imported Person" }],
			})
		).plans.at(0)?.status,
		"create",
	);
	const batch = await t.run((ctx) => ctx.db.get("mcpBatches", stored._id));
	assert.equal(batch?.status, "approved");
	assert.equal(batch?.operation?.name, "imports.commit");
	assert.equal(
		await t.run(
			async (ctx) =>
				(
					await ctx.db
						.query("responses")
						.withIndex("by_club_and_key", (q) =>
							q.eq("clubId", clubId).eq("value.id", "e:a"),
						)
						.unique()
				)?.value.attendance,
		),
		"present",
	);
});

test("a player connection cannot run attendance imports", async (): Promise<void> => {
	const fixture = await setup();
	const { t, member } = fixture;
	await t.run((ctx) => ctx.db.patch(member, { admin: false }));
	const { access } = await connect(fixture);
	await assert.rejects(
		t.mutation(internal.mcp.requestOperation, {
			access,
			name: "imports.history",
			input: JSON.stringify({
				paginationOpts: { cursor: null, numItems: 10 },
			}),
		}),
		/Administrator access required/,
	);
});

test("consent requires an unambiguous Claude callback and S256 challenge", async () => {
	const challenge = await digest("dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk");
	assert.equal(challenge, "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM");
	const params = {
		client_id: clientId,
		resource,
		redirect_uri: callback,
		state: "abc",
		code_challenge: challenge,
		code_challenge_method: "S256",
		response_type: "code",
	};
	assert.deepEqual(authorization(new URLSearchParams(params)), {
		challenge,
		client: clientId,
		redirect: callback,
		state: "abc",
	});
	for (const bad of [
		{ client_id: "other" },
		{ state: "" },
		{ code_challenge_method: "plain" },
		{ resource: "https://example.org" },
		{ redirect_uri: `${callback}/other` },
	])
		assert.equal(
			authorization(new URLSearchParams({ ...params, ...bad })),
			undefined,
		);
	const duplicate = new URLSearchParams(params);
	duplicate.append("redirect_uri", callback);
	assert.equal(authorization(duplicate), undefined);
});
