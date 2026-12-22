import type { Id } from "./_generated/dataModel";
import type { MutationCtx } from "./_generated/server";
import { invitesForEmail } from "./account_emails";
import { reserveAuthEmail } from "./auth_mail";

const pairedRosterUser = async (
	ctx: MutationCtx,
	email: string,
	existing?: Id<"users">,
): Promise<Id<"users"> | undefined> => {
	const pairs = (await invitesForEmail(ctx, email)).filter(
		(i) =>
			i.alternateEmail &&
			i.householdPersonIds !== undefined &&
			i.state !== "revoked",
	);
	if (!pairs.length) return undefined;
	const pair = pairs.at(0);
	if (!pair?.alternateEmail || pairs.length !== 1)
		throw Error("Ask an administrator to check this email.");
	const other = email === pair.email ? pair.alternateEmail : pair.email;
	const verified = await ctx.db
		.query("users")
		.withIndex("email", (q) => q.eq("email", other))
		.filter((q) => q.neq(q.field("emailVerificationTime"), undefined))
		.take(2);
	const id = pair.acceptedBy ?? verified.at(0)?._id;
	if (!id) return undefined;
	const account = await ctx.db.get(id);
	const prior = existing ? await ctx.db.get(existing) : undefined;
	const memberships = await ctx.db
		.query("memberships")
		.withIndex("by_user", (q) => q.eq("userId", id))
		.collect();
	if (
		!account?.emailVerificationTime ||
		![email, other].includes(account.email ?? "") ||
		verified.length > 1 ||
		verified.some((u) => u._id !== id) ||
		(prior?.emailVerificationTime && existing !== id) ||
		memberships.some(
			(m) => m.clubId !== pair.clubId || m.personId !== pair.personId,
		) ||
		(pair.state === "accepted" && memberships.length !== 1)
	)
		throw Error("Ask an administrator to check this login.");
	return id;
};

export const saveAuthUser = async (
	ctx: MutationCtx,
	args: {
		existingUserId: Id<"users"> | null;
		type: string;
		profile: { email?: string; emailVerified?: boolean; name?: unknown };
	},
): Promise<Id<"users">> => {
	const email = args.profile.email?.trim().toLowerCase();
	if (!email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
		throw new Error("A verified email address is required.");
	if (args.type === "oauth" && args.profile.emailVerified !== true)
		throw new Error("Verify your email with your sign-in provider first.");
	if (args.type === "email") await reserveAuthEmail(ctx, email);
	const matches = args.existingUserId
		? []
		: await ctx.db
				.query("users")
				.withIndex("email", (q) => q.eq("email", email))
				.filter((q) => q.neq(q.field("emailVerificationTime"), undefined))
				.take(2);
	if (matches.length > 1)
		throw new Error(
			"Sign in to your existing account to connect this provider.",
		);
	const existingId = args.existingUserId ?? matches.at(0)?._id;
	if (
		args.profile.emailVerified === true &&
		(args.type === "verification" || args.type === "oauth")
	) {
		const paired = await pairedRosterUser(ctx, email, existingId);
		if (paired) return paired;
	}
	if (existingId) {
		const user = await ctx.db.get(existingId);
		if (!user) throw new Error("Account unavailable.");
		if (args.profile.emailVerified === true && user.email === email)
			await ctx.db.patch(existingId, {
				emailVerificationTime: user.emailVerificationTime ?? Date.now(),
			});
		return existingId;
	}
	return ctx.db.insert("users", {
		email,
		name:
			typeof args.profile.name === "string" && args.profile.name.trim()
				? args.profile.name.trim().slice(0, 80)
				: (email.split("@").at(0) ?? "Member"),
		...(args.profile.emailVerified === true
			? { emailVerificationTime: Date.now() }
			: {}),
	});
};
