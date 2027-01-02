import {
	hiddenArchivedPipelineGuestId,
	pipelineLimits,
} from "../src/domain/pipeline";
import type { Id } from "./_generated/dataModel";
import type { QueryCtx } from "./_generated/server";

export const hiddenPipelineGuestIds = async (
	ctx: QueryCtx,
	clubId: Id<"clubs">,
): Promise<Set<string>> => {
	const rows = await ctx.db
		.query("pipelinePlayers")
		.withIndex("by_club", (q) => q.eq("clubId", clubId))
		.take(pipelineLimits.rows);
	return new Set(
		rows.flatMap((row) => {
			const id = hiddenArchivedPipelineGuestId(row);
			return id ? [id] : [];
		}),
	);
};
export const listedClubMembers = <T extends { value: { id: string } }>(
	members: readonly T[],
	hidden: ReadonlySet<string>,
): T[] => members.filter((row) => !hidden.has(row.value.id));
