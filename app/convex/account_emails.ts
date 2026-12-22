import type { Doc, Id } from "./_generated/dataModel";
import type { QueryCtx } from "./_generated/server";

export const invitesForEmail = async (
	ctx: QueryCtx,
	email: string,
): Promise<Doc<"clubInvites">[]> => {
	const [direct, alternate] = await Promise.all([
		ctx.db
			.query("clubInvites")
			.withIndex("by_email", (q) => q.eq("email", email))
			.collect(),
		ctx.db
			.query("clubInvites")
			.withIndex("by_alternate_email", (q) => q.eq("alternateEmail", email))
			.collect(),
	]);
	return [...direct, ...alternate];
};

export const ownsVerifiedEmail = async (
	ctx: QueryCtx,
	userId: Id<"users">,
	email: string,
): Promise<boolean> => {
	const user = await ctx.db.get(userId);
	if (user?.emailVerificationTime && user.email?.trim().toLowerCase() === email)
		return true;
	const accounts = await ctx.db
		.query("authAccounts")
		.withIndex("userIdAndProvider", (q) => q.eq("userId", userId))
		.collect();
	return accounts.some(
		(account) => account.emailVerified?.trim().toLowerCase() === email,
	);
};
