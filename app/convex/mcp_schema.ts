import { defineTable } from "convex/server";
import { v } from "convex/values";
import { equipmentValue } from "./validators";

const owner = {
	permissions: v.string(),
	member: v.id("memberships"),
	clubId: v.id("clubs"),
	userId: v.id("users"),
};
export const mcpTables = {
	mcpClients: defineTable({
		client: v.string(),
		redirects: v.array(v.string()),
	}).index("client", ["client"]),
	mcpCodes: defineTable({
		...owner,
		client: v.string(),
		redirect: v.string(),
		hash: v.string(),
		challenge: v.string(),
		persistent: v.optional(v.boolean()),
		expires: v.number(),
	})
		.index("hash", ["hash"])
		.index("member", ["member"]),
	mcpGrants: defineTable({
		...owner,
		client: v.string(),
		redirect: v.string(),
		access: v.string(),
		refresh: v.string(),
		expires: v.number(),
		until: v.optional(v.number()),
	})
		.index("access", ["access"])
		.index("refresh", ["refresh"])
		.index("member", ["member"]),
	mcpActors: defineTable({
		userId: v.id("users"),
	}),
	mcpBatches: defineTable({
		...owner,
		grant: v.id("mcpGrants"),
		operation: v.optional(
			v.object({ name: v.string(), input: v.string(), read: v.boolean() }),
		),
		output: v.optional(v.string()),
		changes: v.array(
			v.object({ before: v.optional(equipmentValue), after: equipmentValue }),
		),
		status: v.union(
			v.literal("pending"),
			v.literal("approved"),
			v.literal("rejected"),
		),
		decided: v.optional(v.number()),
	}).index("pending", ["grant", "status"]),
};
