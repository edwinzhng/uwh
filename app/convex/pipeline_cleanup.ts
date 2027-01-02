import type { Id } from "./_generated/dataModel";
import type { MutationCtx } from "./_generated/server";

export const erasePipeline = async (
	ctx: MutationCtx,
	input: {
		userId: Id<"users">;
		clubId?: Id<"clubs">;
		removeClub: boolean;
		personIds?: readonly string[];
	},
): Promise<void> => {
	const clubId = input.clubId;
	if (input.removeClub && clubId) {
		for (const row of await ctx.db
			.query("pipelinePlayers")
			.withIndex("by_club", (q) => q.eq("clubId", clubId))
			.collect())
			await ctx.db.delete(row._id);
		return;
	}
	for (const row of await ctx.db
		.query("pipelinePlayers")
		.withIndex("by_creator", (q) => q.eq("createdBy", input.userId))
		.collect())
		await ctx.db.patch(row._id, { createdBy: undefined });
	if (!clubId) return;
	for (const personId of input.personIds ?? [])
		for (const row of await ctx.db
			.query("pipelinePlayers")
			.withIndex("by_club_person", (q) =>
				q.eq("clubId", clubId).eq("personId", personId),
			)
			.collect())
			await ctx.db.delete(row._id);
};
