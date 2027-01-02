import { v } from "convex/values";
import { validateEquipment } from "../src/domain/equipment";
import {
	callback,
	clientId,
	mcpLimits,
	reviewUrl,
	validHash,
	validRedirect,
} from "../src/domain/mcp-oauth";
import { api, internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import {
	internalMutation,
	internalQuery,
	type MutationCtx,
	mutation,
	type QueryCtx,
	query,
} from "./_generated/server";
import { activeEquipmentLoans } from "./equipment_stock";
import { requireMember } from "./identity";
import type { ImportInput } from "./import_plan";
import { commitImport, historyImport, previewImport } from "./imports";
import {
	describeOperation,
	executeOperation,
	packOperationResult,
} from "./mcp_operations";
import { hasAcceptedTerms } from "./terms_access";
import { equipmentValue } from "./validators";

const requestLifetime = mcpLimits.requestHours * 60 * 60 * 1000;
const resultLifetime = mcpLimits.resultMinutes * 60 * 1000;
const permissions = (actor: Doc<"memberships">): string =>
	JSON.stringify([
		actor.admin,
		actor.coachPrograms,
		actor.personId,
		actor.children,
	]);
const owner = (
	actor: Doc<"memberships">,
): Pick<Doc<"mcpGrants">, "member" | "clubId" | "userId" | "permissions"> => ({
	member: actor._id,
	userId: actor.userId,
	clubId: actor.clubId,
	permissions: permissions(actor),
});
const sameIdentity = (
	grant: ReturnType<typeof owner>,
	actor: Doc<"memberships">,
): boolean =>
	grant.member === actor._id &&
	grant.clubId === actor.clubId &&
	grant.userId === actor.userId;
const sameOwner = (
	grant: ReturnType<typeof owner>,
	actor: Doc<"memberships">,
): boolean =>
	sameIdentity(grant, actor) && grant.permissions === permissions(actor);
const grantMember = async (
	ctx: QueryCtx,
	g: Doc<"mcpGrants"> | Doc<"mcpCodes">,
): Promise<Doc<"memberships"> | undefined> => {
	const [actor, user] = await Promise.all([
		ctx.db.get(g.member),
		ctx.db.get(g.userId),
	]);
	return actor &&
		sameOwner(g, actor) &&
		user?.emailVerificationTime &&
		(await hasAcceptedTerms(ctx, actor))
		? actor
		: undefined;
};
const grantCurrent = ({ until }: Doc<"mcpGrants">): boolean =>
	until === undefined || until > Date.now();
const active = async (
	ctx: QueryCtx,
	access: string,
): Promise<(Doc<"mcpGrants"> & { admin: boolean }) | undefined> => {
	const g = await ctx.db
		.query("mcpGrants")
		.withIndex("access", (q) => q.eq("access", access))
		.unique();
	if (!g || g.expires <= Date.now() || !grantCurrent(g)) return undefined;
	const actor = await grantMember(ctx, g);
	return actor ? { ...g, admin: actor.admin } : undefined;
};
const matchesMember = (
	g: Doc<"mcpGrants"> | null,
	actor: Doc<"memberships">,
): g is Doc<"mcpGrants"> => !!g && grantCurrent(g) && sameOwner(g, actor);
const grantFor = (
	ctx: QueryCtx,
	id: Id<"memberships">,
): Promise<Doc<"mcpGrants"> | null> =>
	ctx.db
		.query("mcpGrants")
		.withIndex("member", (q) => q.eq("member", id))
		.unique();
const codeFor = (
	ctx: QueryCtx,
	id: Id<"memberships">,
): Promise<Doc<"mcpCodes"> | null> =>
	ctx.db
		.query("mcpCodes")
		.withIndex("member", (q) => q.eq("member", id))
		.unique();
const pending = (
	ctx: QueryCtx,
	id: Id<"mcpGrants">,
): Promise<Doc<"mcpBatches"> | null> =>
	ctx.db
		.query("mcpBatches")
		.withIndex("pending", (q) => q.eq("grant", id).eq("status", "pending"))
		.unique();
type Batch = Doc<"mcpBatches">;
const queueRequest = async (
	ctx: MutationCtx,
	g: Doc<"mcpGrants">,
	payload: Pick<Batch, "operation" | "changes">,
): Promise<Id<"mcpBatches">> => {
	const { member, clubId, userId, permissions } = g;
	const id = await ctx.db.insert("mcpBatches", {
		member,
		clubId,
		userId,
		permissions,
		grant: g._id,
		...payload,
		status: "pending",
	});
	await ctx.scheduler.runAfter(requestLifetime, internal.mcp.expireRequest, {
		id,
	});
	return id;
};
const rejectRequest = (ctx: MutationCtx, id: Id<"mcpBatches">): Promise<void> =>
	ctx.db.patch(id, {
		status: "rejected",
		decided: Date.now(),
		operation: undefined,
	});
const disconnect = async (
	ctx: MutationCtx,
	g: Doc<"mcpGrants">,
): Promise<void> => {
	const batch = await pending(ctx, g._id);
	if (batch) await rejectRequest(ctx, batch._id);
	await ctx.db.delete(g._id);
};
const binding = { client: v.string(), redirect: v.string() };
type Binding = { client: string; redirect: string };
const registered = async (
	ctx: QueryCtx,
	{ client, redirect }: Binding,
): Promise<boolean> => {
	if (client === clientId) return redirect === callback;
	if (!validHash(client) || !validRedirect(redirect)) return false;
	const entry = await ctx.db
		.query("mcpClients")
		.withIndex("client", (q) => q.eq("client", client))
		.unique();
	return entry?.redirects.includes(redirect) ?? false;
};
export const registerClient = internalMutation({
	args: { client: v.string(), redirects: v.array(v.string()) },
	handler: async (ctx, args): Promise<boolean> => {
		const recent = await ctx.db.query("mcpClients").order("desc").take(30);
		if (
			recent.length === 30 &&
			(recent.at(-1)?._creationTime ?? 0) > Date.now() - 60000
		)
			return false;
		await ctx.db.insert("mcpClients", args);
		return true;
	},
});
export const authorize = mutation({
	args: {
		...binding,
		hash: v.string(),
		challenge: v.string(),
		persistent: v.optional(v.boolean()),
	},
	handler: async (
		ctx,
		{ hash, challenge, client, redirect, persistent },
	): Promise<void> => {
		const actor = await requireMember(ctx);
		if (
			!validHash(hash) ||
			!validHash(challenge) ||
			!(await registered(ctx, { client, redirect }))
		)
			throw new Error("Invalid authorization request.");
		const old = await codeFor(ctx, actor._id);
		if (old) await ctx.db.delete(old._id);
		await ctx.db.insert("mcpCodes", {
			...owner(actor),
			client,
			redirect,
			hash,
			challenge,
			persistent,
			expires: Date.now() + mcpLimits.codeSeconds * 1000,
		});
	},
});
export const keepConnected = mutation({
	args: { grantId: v.id("mcpGrants") },
	handler: async (ctx, { grantId }): Promise<void> => {
		const actor = await requireMember(ctx);
		const grant = await grantFor(ctx, actor._id);
		if (!matchesMember(grant, actor) || grant._id !== grantId)
			throw new Error("This connection is no longer active.");
		if (grant.until !== undefined)
			await ctx.db.patch(grant._id, { until: undefined });
	},
});
export const revoke = mutation({
	args: {},
	handler: async (ctx): Promise<void> => {
		const actor = await requireMember(ctx);
		const code = await codeFor(ctx, actor._id);
		if (code && sameIdentity(code, actor)) await ctx.db.delete(code._id);
		const grant = await grantFor(ctx, actor._id);
		if (grant && sameIdentity(grant, actor)) await disconnect(ctx, grant);
	},
});
export const exchange = internalMutation({
	args: {
		hash: v.string(),
		client: v.string(),
		redirect: v.optional(v.string()),
		challenge: v.optional(v.string()),
		access: v.string(),
		refresh: v.string(),
	},
	handler: async (
		ctx,
		{ hash, challenge, access, refresh, client, redirect },
	): Promise<boolean> => {
		const expires = Date.now() + mcpLimits.accessSeconds * 1000;
		if (challenge) {
			const code = await ctx.db
				.query("mcpCodes")
				.withIndex("hash", (q) => q.eq("hash", hash))
				.unique();
			if (
				!code ||
				code.client !== client ||
				code.redirect !== redirect ||
				code.expires <= Date.now() ||
				code.challenge !== challenge ||
				!(await grantMember(ctx, code))
			)
				return false;
			const old = await grantFor(ctx, code.member);
			if (old) await disconnect(ctx, old);
			const { member, userId, clubId, permissions } = code;
			await ctx.db.delete(code._id);
			await ctx.db.insert("mcpGrants", {
				client,
				redirect: code.redirect,
				permissions,
				member,
				userId,
				clubId,
				access,
				refresh,
				expires,
				until:
					code.persistent === true
						? undefined
						: Date.now() + mcpLimits.legacyGrantDays * 86400000,
			});
			return true;
		}
		const g = await ctx.db
			.query("mcpGrants")
			.withIndex("refresh", (q) => q.eq("refresh", hash))
			.unique();
		if (
			!g ||
			g.client !== client ||
			!grantCurrent(g) ||
			!(await grantMember(ctx, g))
		)
			return false;
		await ctx.db.patch(g._id, { access, refresh, expires });
		return true;
	},
});
export const authenticated = internalQuery({
	args: { access: v.string() },
	handler: async (
		ctx,
		{ access },
	): Promise<{ admin: boolean; origin: string } | null> => {
		const grant = await active(ctx, access);
		return grant
			? { admin: grant.admin, origin: new URL(grant.redirect).origin }
			: null;
	},
});
export const registeredClient = query({
	args: binding,
	handler: async (ctx, args): Promise<boolean> => {
		await requireMember(ctx);
		return registered(ctx, args);
	},
});
export const status = query({
	args: {},
	handler: async (
		ctx,
	): Promise<{
		connected: boolean;
		paused?: boolean;
		grantId?: Id<"mcpGrants">;
		until?: number;
		origin?: string;
		batch?: Doc<"mcpBatches">;
	}> => {
		const actor = await requireMember(ctx);
		const g = await grantFor(ctx, actor._id);
		if (!g || !grantCurrent(g) || !sameIdentity(g, actor))
			return { connected: false };
		const origin = new URL(g.redirect).origin;
		if (g.permissions !== permissions(actor))
			return { connected: false, paused: true, origin };
		return {
			connected: true,
			grantId: g._id,
			until: g.until,
			origin,
			batch: (await pending(ctx, g._id)) ?? undefined,
		};
	},
});
type Item = Doc<"equipment">["value"];
const inventory = async (
	ctx: QueryCtx,
	clubId: Id<"clubs">,
): Promise<Doc<"equipment">[]> => {
	const rows = await ctx.db
		.query("equipment")
		.withIndex("by_club", (q) => q.eq("clubId", clubId))
		.take(mcpLimits.inventoryItems + 1);
	if (rows.length > mcpLimits.inventoryItems)
		throw new Error("Inventory exceeds connector limit.");
	return rows;
};
const key = (item: Item): string =>
	JSON.stringify([
		item.name.trim().toLowerCase(),
		item.size.trim().toLowerCase(),
	]);
const checkBatch = async (
	ctx: QueryCtx,
	clubId: Id<"clubs">,
	items: Item[],
): Promise<Doc<"equipment">[]> => {
	if (
		!items.length ||
		items.length > mcpLimits.batchItems ||
		new Set(items.flatMap((x) => (x.id ? [x.id] : []))).size !==
			items.filter((x) => x.id).length ||
		new Set(items.map(key)).size !== items.length
	)
		throw new Error(`Use 1–${mcpLimits.batchItems} distinct items.`);
	const rows = await inventory(ctx, clubId);
	for (const item of items) {
		if (
			!item.quantity ||
			item.name.length > 100 ||
			item.size.length > 40 ||
			item.name !== item.name.trim() ||
			item.size !== item.size.trim() ||
			rows.some((r) => key(r.value) === key(item) && r.value.id !== item.id)
		)
			throw new Error("Invalid or duplicate item.");
	}
	return rows;
};
export const propose = internalMutation({
	args: {
		access: v.string(),
		items: v.array(equipmentValue),
		nonce: v.string(),
	},
	handler: async (ctx, { access, items, nonce }): Promise<string> => {
		const g = await active(ctx, access);
		if (!g) throw new Error("Reconnect.");
		const { clubId } = g;
		if (!g.admin) throw Error("Administrator required.");

		if (await pending(ctx, g._id))
			return `A previous batch needs review first. No new changes queued. ${reviewUrl}`;
		const rows = await checkBatch(ctx, clubId, items);
		const changes = await Promise.all(
			items.map(async (item, index) => {
				const before = rows.find((r) => r.value.id === item.id)?.value;
				if (item.id && !before) throw new Error("Unknown item.");
				const loans = before
					? await activeEquipmentLoans(ctx, clubId, item.id)
					: [];
				validateEquipment(
					item,
					loans.map((row) => row.value),
				);
				return {
					before,
					after: item.id ? item : { ...item, id: `${nonce}-${index}` },
				};
			}),
		);
		await queueRequest(ctx, g, { changes });
		return `Pending administrator approval. No inventory changed. Review at ${reviewUrl}`;
	},
});
export const decide = mutation({
	args: { id: v.id("mcpBatches"), approve: v.boolean() },
	handler: async (ctx, { id, approve }): Promise<void> => {
		const actor = await requireMember(ctx);
		const g = await grantFor(ctx, actor._id);
		const batch = await ctx.db.get(id);
		if (
			!matchesMember(g, actor) ||
			!batch ||
			batch.grant !== g._id ||
			batch.status !== "pending" ||
			!sameOwner(batch, actor)
		)
			throw new Error("This request is no longer active.");
		if (!approve) return rejectRequest(ctx, id);
		if (batch._creationTime + requestLifetime <= Date.now())
			throw Error("Request expired.");
		if (batch.operation) {
			const output = await executeOperation(
				ctx,
				batch.operation.name,
				batch.operation.input,
			);
			await ctx.db.patch(id, {
				status: "approved",
				decided: Date.now(),
				output,
			});
			await ctx.scheduler.runAfter(resultLifetime, internal.mcp.clearOutput, {
				id,
			});
			return;
		}
		const clubId = actor.clubId;
		if (!actor.admin) throw Error("Administrator required.");
		const rows = await checkBatch(
			ctx,
			clubId,
			batch.changes.map((c) => c.after),
		);
		for (const { before, after } of batch.changes) {
			const row = rows.find((r) => r.value.id === after.id);
			if (JSON.stringify(row?.value) !== JSON.stringify(before))
				throw new Error(
					"Inventory changed. Reject this request and start again.",
				);
			await ctx.runMutation(api.club.apply, {
				action: {
					type: before ? "update-equipment" : "add-equipment",
					equipment: after,
				},
			});
		}
		await ctx.db.patch(id, { status: "approved", decided: Date.now() });
	},
});
export const read = internalQuery({
	args: { access: v.string(), name: v.string(), value: v.string() },
	handler: async (ctx, { access, name, value }): Promise<string> => {
		const g = await active(ctx, access);
		if (!g) throw new Error("Reconnect.");
		if (!g.admin) throw Error("Administrator required.");
		const { clubId } = g;
		if (name === "list_inventory")
			return JSON.stringify((await inventory(ctx, clubId)).map((r) => r.value));
		if (name === "list_schedule" && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
			const events = await ctx.db
				.query("events")
				.withIndex("by_date", (q) =>
					q.eq("clubId", clubId).gte("value.date", value),
				)
				.take(mcpLimits.scheduleEvents);
			return JSON.stringify(
				events.map(
					({ value: { id, title, date, start, end, venue, cancelled } }) => ({
						id,
						title,
						date,
						start,
						end,
						venue,
						cancelled,
					}),
				),
			);
		}
		if (
			name !== "attendance_counts" ||
			!(await ctx.db
				.query("events")
				.withIndex("by_club_and_key", (q) =>
					q.eq("clubId", clubId).eq("value.id", value),
				)
				.unique())
		)
			throw new Error("Unknown event.");
		const records = await ctx.db
			.query("responses")
			.withIndex("by_event", (q) =>
				q.eq("clubId", clubId).eq("value.eventId", value),
			)
			.take(mcpLimits.attendanceRecords + 1);
		if (records.length > mcpLimits.attendanceRecords)
			throw new Error("Too many responses.");
		const rsvp = { going: 0, unavailable: 0, unanswered: 0, waiting: 0 };
		const attendance = { present: 0, late: 0, absent: 0, unmarked: 0 };
		for (const r of records) {
			rsvp[r.value.response]++;
			attendance[r.value.attendance]++;
		}
		return JSON.stringify({ rsvp, attendance });
	},
});
const attendanceSync = (
	admin: boolean,
	name: string,
	input: string,
): boolean => {
	if (!admin) return false;
	if (name === "imports.history") return true;
	if (name !== "imports.preview" && name !== "imports.commit") return false;
	const payload: unknown = JSON.parse(input);
	return (
		!!payload &&
		typeof payload === "object" &&
		"kind" in payload &&
		payload.kind === "attendance"
	);
};
export const requestOperation = internalMutation({
	args: { access: v.string(), name: v.string(), input: v.string() },
	handler: async (ctx, { access, name, input }): Promise<string> => {
		const g = await active(ctx, access);
		const operation = describeOperation(name);
		if (!g || !operation) throw Error("Invalid request.");
		if (attendanceSync(g.admin, name, input)) {
			const actor = await grantMember(ctx, g);
			if (!actor?.admin) throw Error("Administrator required.");
			const args: ImportInput & {
				expected: string;
				key: string;
				paginationOpts: { numItems: number; cursor: string | null };
			} = JSON.parse(input);
			const output = packOperationResult(
				name === "imports.history"
					? await historyImport(ctx, actor, args.paginationOpts)
					: name === "imports.preview"
						? await previewImport(ctx, actor, args)
						: await commitImport(ctx, actor, args),
			);
			const { member, clubId, userId, permissions } = g;
			const id = await ctx.db.insert("mcpBatches", {
				member,
				clubId,
				userId,
				permissions,
				grant: g._id,
				changes: [],
				operation: { name, input, read: operation.kind === "query" },
				status: "approved",
				decided: Date.now(),
				output,
			});
			await ctx.scheduler.runAfter(resultLifetime, internal.mcp.clearOutput, {
				id,
			});
			return JSON.stringify({
				status: "approved",
				id,
				result: JSON.parse(output),
			});
		}
		const previous = await pending(ctx, g._id);
		const review = reviewUrl;
		if (previous)
			return JSON.stringify({
				status: "blocked",
				message: "Review the pending request first.",
				review,
			});
		const id = await queueRequest(ctx, g, {
			changes: [],
			operation: { name, input, read: operation.kind === "query" },
		});
		return JSON.stringify({ status: "pending", id, review });
	},
});
export const operationResult = internalQuery({
	args: { access: v.string(), id: v.string() },
	handler: async (ctx, { access, id }): Promise<string> => {
		const g = await active(ctx, access);
		const key = ctx.db.normalizeId("mcpBatches", id);
		const record = key ? await ctx.db.get(key) : undefined;
		if (!g || !record || record.grant !== g._id)
			throw Error("Unknown request.");
		const available =
			record.decided &&
			Date.now() < record.decided + resultLifetime &&
			record.output;
		return JSON.stringify({
			status: record.status,
			result: available ? JSON.parse(available) : undefined,
		});
	},
});
export const clearOutput = internalMutation({
	args: { id: v.id("mcpBatches") },
	handler: async (ctx, { id }): Promise<void> => {
		if (await ctx.db.get(id))
			await ctx.db.patch(id, { output: undefined, operation: undefined });
	},
});

export const expireRequest = internalMutation({
	args: { id: v.id("mcpBatches") },
	handler: async (ctx, { id }): Promise<void> => {
		const batch = await ctx.db.get(id);
		if (batch?.status === "pending") await rejectRequest(ctx, id);
	},
});
