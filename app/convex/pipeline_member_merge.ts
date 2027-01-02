import { mergeCollision } from "../src/domain/core-member-merge";
import { memberMergeFingerprint } from "../src/domain/member-merge";
import type { QueryCtx } from "./_generated/server";
import { mergeScanConflicts } from "./member_merge_core";
import type {
	MemberMergeContext,
	MemberMergeModule,
} from "./member_merge_types";

export const planPipelineMemberMerge = async (
	ctx: QueryCtx,
	input: MemberMergeContext,
): Promise<MemberMergeModule> => {
	const [sourceRows, targetRows] = await Promise.all(
		[input.source.id, input.target.id].map((personId) =>
			ctx.db
				.query("pipelinePlayers")
				.withIndex("by_club_person", (q) =>
					q.eq("clubId", input.clubId).eq("personId", personId),
				)
				.take(3),
		),
	);
	const rows = [...(sourceRows ?? []), ...(targetRows ?? [])];
	const source = sourceRows?.at(0);
	const target = targetRows?.at(0);
	return {
		counts: [{ label: "Pipeline rows", count: source ? 1 : 0 }],
		conflicts: [
			...mergeScanConflicts("Pipeline", rows),
			...(sourceRows && sourceRows.length > 1
				? [
						mergeCollision(
							"Pipeline",
							"Source pipeline",
							"This profile has more than one pipeline row.",
							"Review the pipeline before merging.",
						),
					]
				: []),
		],
		fingerprint: memberMergeFingerprint(
			rows.map((row) => `${row.id}:${row.personId}:${row.lastTickedAt}`),
		),
		apply: async (write) => {
			if (!source) return;
			if (!target) {
				await write.db.patch(source._id, { personId: input.target.id });
				return;
			}
			const next = {
				contacted: source.contacted || target.contacted,
				trialing: source.trialing || target.trialing,
				registered: source.registered || target.registered,
				paid: source.paid || target.paid,
				waiver: source.waiver || target.waiver,
				member: source.member || target.member,
				archived: Boolean(source.archived && target.archived),
				guest: true,
				trialStart: target.trialStart ?? source.trialStart,
				lastContact: [source.lastContact, target.lastContact]
					.filter((date): date is string => Boolean(date))
					.sort()
					.at(-1),
				lastTickedAt: Math.max(source.lastTickedAt, target.lastTickedAt),
				email: target.email ?? source.email,
				note: target.note ?? source.note,
			};
			await write.db.patch(target._id, next);
			await write.db.delete(source._id);
		},
	};
};
