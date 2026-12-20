import { v } from "convex/values";
import { canRegister } from "../src/domain/event-eligibility";
import { signupState } from "../src/domain/event-time";
import {
	changedPartResponse,
	partResponse,
} from "../src/domain/schedule-agenda";
import { sportPractice } from "../src/domain/sporteasy-attendance";
import type { Doc } from "./_generated/dataModel";
import { internalMutation } from "./_generated/server";

const choice = v.union(v.literal("going"), v.literal("unavailable"));
const target = {
	eventId: v.string(),
	personId: v.string(),
	partId: v.optional(v.string()),
	date: v.string(),
	start: v.string(),
	end: v.string(),
};
export const reconcile = internalMutation({
	args: {
		clubId: v.id("clubs"),
		dryRun: v.boolean(),
		entries: v.array(
			v.object({
				...target,
				sportEventId: v.string(),
				memberId: v.string(),
				observedAt: v.number(),
				expected: v.union(choice, v.literal("unanswered")),
				reply: choice,
			}),
		),
	},
	handler: async (ctx, { clubId, dryRun, entries }) => {
		if (
			clubId !== "m17bzc1vg3bsa7he5211prte058e8yyb" ||
			(await ctx.db.get(clubId))?.name !== "Calgary Crocs" ||
			entries.length > 50
		)
			throw new Error("Invalid sync scope.");
		const now = Date.now();
		const results: string[] = [];
		const staged = new Map<string, Doc<"responses">["value"]>();
		for (const entry of entries) {
			const { eventId, personId, partId } = entry;
			const eventRow = await ctx.db
				.query("events")
				.withIndex("by_club_and_key", (q) =>
					q.eq("clubId", clubId).eq("value.id", eventId),
				)
				.unique();
			const event = eventRow?.value;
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
				!member ||
				member.mergedInto ||
				event.cancelled ||
				!["training", "hockey"].includes(event.kind) ||
				event.date !== entry.date ||
				!slot ||
				slot.start !== entry.start ||
				slot.end !== entry.end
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
					eventId,
					personId,
					response: "unanswered",
					attendance: "unmarked",
				};
			if (
				current.personId !== personId ||
				current.eventId !== eventId ||
				current.seriesExpected ||
				current.absenceReason ||
				current.response === "waiting" ||
				current.attendance !== "unmarked" ||
				current.partAttendance?.some((p) => p.attendance !== "unmarked")
			) {
				results.push("protected");
				continue;
			}
			const prior = partId ? partResponse(current, partId) : current.response;
			if (
				!sportPractice(event) ||
				!/^\d+$/.test(entry.memberId) ||
				!/^\d+$/.test(entry.sportEventId) ||
				(!partId && event.id !== `sporteasy:${entry.sportEventId}`) ||
				!canRegister(member, event) ||
				event.capacity !== undefined ||
				signupState(event, now) !== "open" ||
				!Number.isSafeInteger(entry.observedAt) ||
				entry.observedAt > now ||
				now - entry.observedAt > 120000
			) {
				results.push("closed");
				continue;
			}
			const reply = entry.reply;
			if (prior === reply) {
				results.push("equal");
				continue;
			}
			if (prior !== entry.expected) {
				results.push("conflict");
				continue;
			}
			const value: Doc<"responses">["value"] = {
				...current,
				...(partId
					? changedPartResponse(event, current, partId, reply === "going")
					: { response: reply }),
			};
			staged.set(id, value);
			if (!dryRun) {
				if (existing) await ctx.db.patch(existing._id, { value });
				else await ctx.db.insert("responses", { clubId, value });
			}
			results.push("change");
		}
		return results;
	},
});
