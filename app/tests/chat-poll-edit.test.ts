import { afterAll, expect, test } from "bun:test";
import { convexTest } from "convex-test";
import { api } from "../convex/_generated/api";
import schema from "../convex/schema";

const originalFetch = Object.getOwnPropertyDescriptor(globalThis, "fetch");
afterAll((): void => {
	if (originalFetch) Object.defineProperty(globalThis, "fetch", originalFetch);
});

test("poll edits enforce authorship and preserve votes, message anchors and revisions", async () => {
	const t = convexTest(schema, {
		"./_generated/api.js": () => import("../convex/_generated/api"),
		"./thread_tools.ts": () => import("../convex/thread_tools"),
	});
	const { subject, otherSubject, pollId, message } = await t.run(
		async (ctx) => {
			const userId = await ctx.db.insert("users", {
				emailVerificationTime: Date.now(),
			});
			const other = await ctx.db.insert("users", {
				emailVerificationTime: Date.now(),
			});
			const clubId = await ctx.db.insert("clubs", {
				ownerId: other,
				name: "Test",
				reminders: false,
			});
			const sessions = await Promise.all(
				[userId, other].map(async (id) => {
					const session = await ctx.db.insert("authSessions", {
						userId: id,
						expirationTime: Date.now() + 60000,
					});
					await ctx.db.insert("memberships", {
						clubId,
						userId: id,
						name: "Member",
						personId: id,
						children: [],
						coachPrograms: [],
						admin: id === other,
					});
					return `${id}|${session}`;
				}),
			);
			const threadId = "group-123";
			await ctx.db.insert("conversations", {
				clubId,
				value: {
					id: threadId,
					title: "Group",
					subtitle: "",
					kind: "group",
					accountIds: [userId, other],
				},
			});
			const pollId = await ctx.db.insert("chatPolls", {
				clubId,
				threadId,
				key: "test",
				createdBy: userId,
				author: "Member",
				question: "When?",
				options: ["Today", "Tomorrow"],
				multiple: false,
				messageId: "poll-message",
			});
			const message = await ctx.db.insert("messages", {
				clubId,
				value: {
					threadId,
					id: "poll-message",
					body: "When?",
					accountId: userId,
					author: "Member",
					time: "9am",
					pollId,
				},
			});
			await ctx.db.insert("chatPollVotes", {
				clubId,
				pollId,
				userId: other,
				choices: [0],
			});
			return {
				subject: sessions.at(0),
				otherSubject: sessions.at(1),
				pollId,
				message,
			};
		},
	);
	const author = t.withIdentity({ subject });
	const admin = t.withIdentity({ subject: otherSubject });
	const change = {
		pollId,
		question: "When can you play?",
		options: ["Today", "Tomorrow", "Friday"],
		expectedRevision: 0,
	};
	await expect(admin.mutation(api.thread_tools.edit, change)).rejects.toThrow(
		"creator",
	);
	await expect(
		author.mutation(api.thread_tools.edit, {
			...change,
			options: ["Friday", "Tomorrow"],
		}),
	).rejects.toThrow("votes");
	await expect(
		author.mutation(api.thread_tools.edit, {
			...change,
			options: ["Today", "Tomorrow", " today "],
		}),
	).rejects.toThrow("different");
	await author.mutation(api.thread_tools.edit, change);
	expect(await t.run((ctx) => ctx.db.get(message))).toMatchObject({
		value: { body: change.question, edited: true },
	});
	expect(await t.run((ctx) => ctx.db.get(pollId))).toMatchObject({
		revision: 1,
		voterCount: 1,
		counts: [1, 0, 0],
	});
	await expect(author.mutation(api.thread_tools.edit, change)).rejects.toThrow(
		"Poll changed",
	);
	await expect(
		admin.mutation(api.thread_tools.vote, {
			pollId,
			choices: [1],
			expectedRevision: 0,
		}),
	).rejects.toThrow("Poll changed");
	await admin.mutation(api.thread_tools.vote, {
		pollId,
		choices: [2],
		expectedRevision: 1,
	});
	expect(await t.run((ctx) => ctx.db.get(pollId))).toMatchObject({
		counts: [0, 0, 1],
		voterCount: 1,
	});
	await admin.mutation(api.thread_tools.close, { pollId });
	await expect(
		author.mutation(api.thread_tools.edit, { ...change, expectedRevision: 1 }),
	).rejects.toThrow("closed");
});
