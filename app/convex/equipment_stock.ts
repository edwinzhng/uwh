import { maxEquipmentQuantity } from "../src/domain/equipment";
import type { Doc, Id } from "./_generated/dataModel";
import type { QueryCtx } from "./_generated/server";

export const activeEquipmentLoans = (
	ctx: QueryCtx,
	clubId: Id<"clubs">,
	itemId: string,
	quantity = maxEquipmentQuantity,
): Promise<Doc<"loans">[]> =>
	ctx.db
		.query("loans")
		.withIndex("by_item_active", (q) =>
			q
				.eq("clubId", clubId)
				.eq("value.itemId", itemId)
				.eq("value.returned", false),
		)
		.take(Math.min(maxEquipmentQuantity, quantity) + 1);
