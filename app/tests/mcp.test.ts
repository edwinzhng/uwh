import { test } from "bun:test";
import assert from "node:assert/strict";
import { httpRouter } from "convex/server";
import { convexTest } from "convex-test";
import { api } from "../convex/_generated/api";
import { registerMcp } from "../convex/mcp_http";
import schema from "../convex/schema";
import {
	authorization,
	callback,
	clientId,
	digest,
	randomSecret,
	resource,
} from "../src/domain/mcp-oauth";
import { restoreFetchAfterSuite } from "./fixtures/convex-globals";

restoreFetchAfterSuite();

test("OAuth enforces member permissions and review for inventory and app operations", async () => {
	const http = httpRouter();
	registerMcp(http);
	const t = convexTest(schema, {
		"./_generated/api.js": () => import("../convex/_generated/api"),
		"./notifications.ts": () => import("../convex/notifications"),
		"./club.ts": () => import("../convex/club"),
		"./mcp.ts": () => import("../convex/mcp"),
		"./http.ts": async () => ({ default: http }),
	});
	const { subject, member, clubId } = await t.run(async (ctx) => {
		const userId = await ctx.db.insert("users", {
			emailVerificationTime: Date.now(),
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
	const update = await request("notifications.preferences", {
		kind: "messages",
		enabled: false,
	});
	assert.equal((await result(update.id)).status, "pending");
	assert.equal((await request("notifications.settings", {})).status, "blocked");
	assert.equal(
		await t.run((ctx) => ctx.db.query("pushPreferences").first()),
		null,
	);
	await decide(true);
	assert.equal((await result(update.id)).status, "approved");
	const read = await request("notifications.settings", {});
	await decide(true);
	assert.equal((await result(read.id)).result.preferences.messages, false);
	await request("club.add-equipment", {
		equipment: { ...first, id: "restricted" },
	});
	await assert.rejects(decide(true), /access to this action/);
	await decide(false);
	await request("club.setAccess", {
		accountId: "other",
		children: [],
		coachPrograms: [],
		admin: true,
	});
	await assert.rejects(decide(true), /Administrator access required/);
	await decide(false);
	await actor.mutation(api.mcp.revoke, {});
	assert.equal((await rpc(player.access_token, "ping")).status, 401);
	await t.run((ctx) => ctx.db.patch(member, { admin: true }));
	assert.equal((await rpc(renewed.access_token, "ping")).status, 401);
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
