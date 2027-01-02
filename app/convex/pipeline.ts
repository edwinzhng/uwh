import { v } from "convex/values";
import { validDate } from "../src/domain/app-rules";
import { clubDate } from "../src/domain/event-time";
import {
	applyPipelineCheck,
	applyPipelineTrialStart,
	type PipelineRecord,
	type PipelineRow,
	pipelineEmailError,
	pipelineLimits,
	pipelineMemberDone,
	pipelineNameError,
	presentPipelineRow,
} from "../src/domain/pipeline";
import { aggregateAttendance } from "../src/domain/practice-parts";
import type { Doc, Id } from "./_generated/dataModel";
import {
	type MutationCtx,
	mutation,
	type QueryCtx,
	query,
} from "./_generated/server";
import { memberFor, requireMember } from "./identity";

const checkValue = v.union(
	v.literal("contacted"),
	v.literal("trialing"),
	v.literal("registered"),
	v.literal("paid"),
	v.literal("waiver"),
	v.literal("member"),
);
const requireAdmin = async (ctx: QueryCtx): Promise<Doc<"memberships">> => {
	const actor = await requireMember(ctx);
	if (!actor.admin) throw new Error("Administrator access required.");
	return actor;
};
const recordFrom = (row: Doc<"pipelinePlayers">): PipelineRecord => ({
	id: row.id,
	name: row.name,
	email: row.email,
	guest: row.guest,
	personId: row.personId,
	contacted: row.contacted,
	trialing: row.trialing,
	registered: row.registered,
	paid: row.paid,
	waiver: row.waiver,
	member: row.member,
	trialStart: row.trialStart,
	lastTickedAt: row.lastTickedAt,
	createdAt: row.createdAt,
});
const clubToday = async (
	ctx: QueryCtx,
	clubId: Id<"clubs">,
): Promise<{ today: string; timeZone?: string }> => {
	const club = await ctx.db.get(clubId);
	return {
		today: clubDate(Date.now(), club?.timeZone),
		timeZone: club?.timeZone,
	};
};
const activityDates = async (
	ctx: QueryCtx,
	clubId: Id<"clubs">,
	personId: string | undefined,
): Promise<string[]> => {
	if (!personId) return [];
	const responses = await ctx.db
		.query("responses")
		.withIndex("by_person", (q) =>
			q.eq("clubId", clubId).eq("value.personId", personId),
		)
		.take(200);
	const dates: string[] = [];
	for (const response of responses) {
		const event = await ctx.db
			.query("events")
			.withIndex("by_club_and_key", (q) =>
				q.eq("clubId", clubId).eq("value.id", response.value.eventId),
			)
			.unique();
		if (!event) continue;
		if (response.value.response !== "unanswered") dates.push(event.value.date);
		const attendance = event.value.parts?.length
			? aggregateAttendance(event.value, response.value)
			: response.value.attendance;
		if (attendance === "present" || attendance === "late")
			dates.push(event.value.date);
	}
	return dates;
};
const presentRows = async (
	ctx: QueryCtx,
	clubId: Id<"clubs">,
): Promise<PipelineRow[]> => {
	const { today, timeZone } = await clubToday(ctx, clubId);
	const rows = await ctx.db
		.query("pipelinePlayers")
		.withIndex("by_club", (q) => q.eq("clubId", clubId))
		.take(pipelineLimits.rows);
	const presented: PipelineRow[] = [];
	for (const row of rows) {
		const personId = row.personId;
		const person = personId
			? await ctx.db
					.query("members")
					.withIndex("by_club_and_key", (q) =>
						q.eq("clubId", clubId).eq("value.id", personId),
					)
					.unique()
			: undefined;
		presented.push(
			presentPipelineRow(
				{
					...recordFrom(row),
					name: person?.value.name ?? row.name,
				},
				today,
				await activityDates(ctx, clubId, row.personId),
				(timestamp) => clubDate(timestamp, timeZone),
			),
		);
	}
	return presented.sort((left, right) => left.name.localeCompare(right.name));
};
const loadRow = async (
	ctx: QueryCtx,
	clubId: Id<"clubs">,
	id: string,
): Promise<Doc<"pipelinePlayers">> => {
	const row = await ctx.db
		.query("pipelinePlayers")
		.withIndex("by_club_key", (q) => q.eq("clubId", clubId).eq("id", id))
		.unique();
	if (!row) throw new Error("Choose a pipeline player.");
	return row;
};
const saveRecord = async (
	ctx: MutationCtx,
	row: Doc<"pipelinePlayers">,
	next: PipelineRecord,
): Promise<void> => {
	await ctx.db.patch(row._id, {
		contacted: next.contacted,
		trialing: next.trialing,
		registered: next.registered,
		paid: next.paid,
		waiver: next.waiver,
		member: pipelineMemberDone(next),
		trialStart: next.trialStart,
		lastTickedAt: next.lastTickedAt,
	});
};

export const list = query({
	args: {},
	handler: async (ctx): Promise<PipelineRow[]> => {
		const actor = await memberFor(ctx);
		if (!actor?.admin) return [];
		return presentRows(ctx, actor.clubId);
	},
});
export const add = mutation({
	args: {
		name: v.string(),
		email: v.optional(v.string()),
		guest: v.optional(v.boolean()),
	},
	handler: async (ctx, args): Promise<string> => {
		const actor = await requireAdmin(ctx);
		const nameError = pipelineNameError(args.name);
		if (nameError) throw new Error(nameError);
		const emailError = pipelineEmailError(args.email ?? "");
		if (emailError) throw new Error(emailError);
		const count = (
			await ctx.db
				.query("pipelinePlayers")
				.withIndex("by_club", (q) => q.eq("clubId", actor.clubId))
				.take(pipelineLimits.rows + 1)
		).length;
		if (count >= pipelineLimits.rows)
			throw new Error("The pipeline list is full.");
		const now = Date.now();
		const id = `pipeline-${now.toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
		const personId = id;
		const guest = Boolean(args.guest);
		await ctx.db.insert("members", {
			clubId: actor.clubId,
			value: {
				id: personId,
				name: args.name.trim(),
				programs: ["club"],
				position: "",
				rating: 3,
				registration: "missing",
				goal: "",
				steps: 0,
			},
		});
		await ctx.db.insert("pipelinePlayers", {
			clubId: actor.clubId,
			id,
			name: args.name.trim(),
			email: args.email?.trim() || undefined,
			guest,
			personId,
			contacted: false,
			trialing: false,
			registered: false,
			paid: false,
			waiver: false,
			member: false,
			lastTickedAt: now,
			createdAt: now,
			createdBy: actor.userId,
		});
		return id;
	},
});
export const setCheck = mutation({
	args: { id: v.string(), check: checkValue, value: v.boolean() },
	handler: async (ctx, args): Promise<void> => {
		const actor = await requireAdmin(ctx);
		const row = await loadRow(ctx, actor.clubId, args.id);
		const { today } = await clubToday(ctx, actor.clubId);
		await saveRecord(
			ctx,
			row,
			applyPipelineCheck(recordFrom(row), args.check, args.value, today),
		);
	},
});
export const setTrialStart = mutation({
	args: { id: v.string(), trialStart: v.string() },
	handler: async (ctx, args): Promise<void> => {
		const actor = await requireAdmin(ctx);
		if (!validDate(args.trialStart))
			throw new Error("Enter a valid start date.");
		const row = await loadRow(ctx, actor.clubId, args.id);
		await saveRecord(
			ctx,
			row,
			applyPipelineTrialStart(recordFrom(row), args.trialStart),
		);
	},
});
