import { v } from "convex/values";
import { canRegister } from "../src/domain/event-eligibility";
import { clubTimestamp } from "../src/domain/event-time";
import { attendanceForPart } from "../src/domain/practice-parts";
import {
	markSportAttendance,
	sportPractice,
} from "../src/domain/sporteasy-attendance";
import type { Doc } from "./_generated/dataModel";
import { internalMutation } from "./_generated/server";

const mark = v.union(
	v.literal("present"),
	v.literal("late"),
	v.literal("absent"),
);
export const reconcile = internalMutation({
	args: {
		clubId: v.id("clubs"),
		dryRun: v.boolean(),
		entries: v.array(
			v.object({
				eventId: v.string(),
				personId: v.string(),
				partId: v.optional(v.string()),
				date: v.string(),
				start: v.string(),
				end: v.string(),
				expected: v.union(v.literal("unmarked"), mark),
				attendance: mark,
				observedAt: v.number(),
			}),
		),
	},
	handler: async (ctx, { clubId, entries, dryRun }) => {
		if (
			clubId !== "m17bzc1vg3bsa7he5211prte058e8yyb" ||
			(await ctx.db.get(clubId))?.name !== "Calgary Crocs" ||
			entries.length > 200
		)
			throw new Error("Invalid scope");
		const now = Date.now();
		const results: string[] = [];
		const staged = new Map<string, Doc<"responses">["value"]>();
		for (const entry of entries) {
			const { personId, eventId, partId, attendance, expected, observedAt } =
				entry;
			const event = (
				await ctx.db
					.query("events")
					.withIndex("by_club_and_key", (q) =>
						q.eq("clubId", clubId).eq("value.id", eventId),
					)
					.unique()
			)?.value;
			const member = (
				await ctx.db
					.query("members")
					.withIndex("by_club_and_key", (q) =>
						q.eq("clubId", clubId).eq("value.id", personId),
					)
					.unique()
			)?.value;
			const slot = event?.parts?.length
				? event.parts.find((p) => p.id === partId)
				: partId === undefined
					? event
					: undefined;
			if (
				!event ||
				!sportPractice(event) ||
				!member ||
				member.mergedInto ||
				!slot ||
				event.date !== entry.date ||
				slot.start !== entry.start ||
				slot.end !== entry.end ||
				clubTimestamp(event.date, slot.end, event.timeZone) > now ||
				!Number.isSafeInteger(observedAt) ||
				observedAt > now ||
				now - observedAt > 120000 ||
				(attendance === "absent" && !canRegister(member, event)) ||
				now - clubTimestamp(event.date, event.end, event.timeZone) >
					8 * 86400000
			) {
				results.push("scope");
				continue;
			}
			const id = `${eventId}:${personId}`;
			const existing = await ctx.db
				.query("responses")
				.withIndex("by_club_and_key", (q) =>
					q.eq("clubId", clubId).eq("value.id", id),
				)
				.unique();
			const current = staged.get(id) ??
				existing?.value ?? {
					id,
					personId,
					eventId,
					response: "unanswered",
					attendance: "unmarked",
				};
			if (current.personId !== personId || current.eventId !== eventId)
				throw new Error("Response identity mismatch");
			const prior = attendanceForPart(current, partId);
			if (prior === attendance) {
				results.push("equal");
				continue;
			}
			if (prior !== expected) {
				results.push("conflict");
				continue;
			}
			const value = {
				...markSportAttendance(event, current, partId, attendance),
				id,
			};
			staged.set(id, value);
			if (!dryRun) {
				if (existing) await ctx.db.patch(existing._id, { value });
				else await ctx.db.insert("responses", { clubId, value });
			}
			results.push(attendance);
		}
		return results;
	},
});
