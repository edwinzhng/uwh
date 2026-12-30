import { type ObjectType, v } from "convex/values";
import { canReadProgress } from "../src/domain/app-rules";
import type {
	ClubEvent,
	EventResponse,
	Member,
	Season,
} from "../src/domain/app-types";
import {
	attendanceRange,
	availableAttendanceEvent,
	completedAttendanceEvent,
} from "../src/domain/attendance-metrics";
import { attendanceSummary } from "../src/domain/attendance-summary";

import { practiceEvent } from "../src/domain/event-types";
import { rankFitnessResults } from "../src/domain/fitness-ranking";

import { homeAttendance } from "../src/domain/home-attendance";
import { defaultSeasonId, initialSeasons } from "../src/domain/seasons";
import type { Id } from "./_generated/dataModel";
import { type QueryCtx, query } from "./_generated/server";
import { accountFor, memberFor } from "./identity";

const attendanceArgs = {
	personId: v.string(),
	seasonId: v.string(),
	now: v.number(),
};
type AttendanceRequest = ObjectType<typeof attendanceArgs>;
type MemberSeason = {
	clubId: Id<"clubs">;
	member: Member;
	season: Season;
	now: number;
};
const memberSeason = async (
	ctx: QueryCtx,
	args: AttendanceRequest,
): Promise<MemberSeason | undefined> => {
	const actor = await memberFor(ctx);
	if (!actor) return undefined;
	const { clubId } = actor;
	const [club, person] = await Promise.all([
		ctx.db.get(clubId),
		ctx.db
			.query("members")
			.withIndex("by_club_and_key", (q) =>
				q.eq("clubId", clubId).eq("value.id", args.personId),
			)
			.unique(),
	]);
	if (!club || !person || !canReadProgress(accountFor(actor), person.value))
		return undefined;
	const season = (club.seasons ?? initialSeasons).find(
		(entry) => entry.id === args.seasonId,
	);
	if (!season) return undefined;
	return {
		clubId,
		member: person.value,
		season,
		now: Math.min(args.now, Date.now()),
	};
};
const seasonEvents = async (
	ctx: QueryCtx,
	{ clubId, season, now }: MemberSeason,
	mode: "standings" | "member",
): Promise<ClubEvent[]> => {
	const dates = attendanceRange(season, now);
	if (!dates) return [];
	const range = ctx.db
		.query("events")
		.withIndex("by_date", (q) =>
			q
				.eq("clubId", clubId)
				.gte("value.date", dates.start)
				.lte("value.date", dates.end),
		);
	const rows =
		mode === "standings" ? await range.take(2001) : await range.collect();
	if (mode === "standings" && rows.length > 2000)
		throw new Error("Attendance standings are unavailable for this club size.");
	return rows
		.map((row) => row.value)
		.filter((event) => (event.seasonId ?? defaultSeasonId) === season.id);
};
const memberReport = async <Result>(
	ctx: QueryCtx,
	args: AttendanceRequest,
	calculate: (
		data: { events: ClubEvent[]; responses: EventResponse[] },
		member: Member,
		seasonId: string,
		now: number,
	) => Result,
	scopeType: "practices" | "all",
): Promise<Result | null> => {
	const scope = await memberSeason(ctx, args);
	if (!scope) return null;
	const { member, clubId, season, now } = scope;
	const events = (await seasonEvents(ctx, scope, "member")).filter(
		(event) =>
			(scopeType === "all" || practiceEvent(event)) &&
			availableAttendanceEvent(member, event, now),
	);
	const rows = await Promise.all(
		events.map((event) =>
			ctx.db
				.query("responses")
				.withIndex("by_club_and_key", (q) =>
					q.eq("clubId", clubId).eq("value.id", `${event.id}:${member.id}`),
				)
				.unique(),
		),
	);
	const responses = rows.flatMap((row) => (row ? [row.value] : []));
	return calculate({ events, responses }, member, season.id, now);
};
export const summary = query({
	args: attendanceArgs,
	handler: (ctx, args): Promise<ReturnType<typeof attendanceSummary> | null> =>
		memberReport(ctx, args, attendanceSummary, "all"),
});
export const home = query({
	args: attendanceArgs,
	handler: (ctx, args): Promise<ReturnType<typeof homeAttendance> | null> =>
		memberReport(ctx, args, homeAttendance, "practices"),
});
export const competition = query({
	args: attendanceArgs,
	handler: async (
		ctx,
		{ personId, seasonId, now },
	): Promise<{
		minutes?: { best: number; rank?: number };
		practices?: { best: number; rank?: number };
	} | null> => {
		const scope = await memberSeason(ctx, { personId, seasonId, now });
		if (!scope) return null;
		const [members, events] = await Promise.all([
			ctx.db
				.query("members")
				.withIndex("by_club", (q) => q.eq("clubId", scope.clubId))
				.take(501),
			seasonEvents(ctx, scope, "standings"),
		]);
		if (members.length > 500)
			throw new Error(
				"Attendance standings are unavailable for this club size.",
			);
		const selected = events.filter(
			(event) =>
				practiceEvent(event) && completedAttendanceEvent(event, scope.now),
		);
		const responseGroups = await Promise.all(
			selected.map((event) =>
				ctx.db
					.query("responses")
					.withIndex("by_event", (q) =>
						q.eq("clubId", scope.clubId).eq("value.eventId", event.id),
					)
					.take(501),
			),
		);
		if (responseGroups.some((group) => group.length > 500))
			throw new Error(
				"Attendance standings are unavailable for this club size.",
			);
		const responses = responseGroups.flat().map((row) => row.value);
		const totals = members
			.map((row) => row.value)
			.filter((member) => !member.archived && !member.mergedInto)
			.map((member) => ({
				personId: member.id,
				...homeAttendance(
					{ events: selected, responses },
					member,
					seasonId,
					scope.now,
				),
			}));
		const result = (
			metric: "minutes" | "practices",
		): { best: number; rank?: number } | undefined => {
			const scores = totals
				.filter((entry) => entry[metric] > 0)
				.map((entry) => ({ personId: entry.personId, value: entry[metric] }));
			const rankings = rankFitnessResults({ unit: "count" }, scores);
			const mine = rankings.find((entry) => entry.personId === personId);
			const best = rankings.at(0);
			return best ? { best: best.value, rank: mine?.rank } : undefined;
		};
		return { minutes: result("minutes"), practices: result("practices") };
	},
});
