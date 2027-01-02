import { defineTable } from "convex/server";
import { v } from "convex/values";

export const pipelineTables = {
	pipelinePlayers: defineTable({
		clubId: v.id("clubs"),
		id: v.string(),
		name: v.string(),
		email: v.optional(v.string()),
		note: v.optional(v.string()),
		guest: v.boolean(),
		personId: v.optional(v.string()),
		contacted: v.boolean(),
		trialing: v.boolean(),
		registered: v.boolean(),
		paid: v.boolean(),
		waiver: v.boolean(),
		member: v.boolean(),
		archived: v.optional(v.boolean()),
		trialStart: v.optional(v.string()),
		lastContact: v.optional(v.string()),
		lastTickedAt: v.number(),
		createdAt: v.number(),
		createdBy: v.optional(v.id("users")),
	})
		.index("by_club", ["clubId"])
		.index("by_club_key", ["clubId", "id"])
		.index("by_club_person", ["clubId", "personId"])
		.index("by_creator", ["createdBy"]),
};
