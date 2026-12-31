import { describe, expect, test } from "bun:test";
import { motionEffects } from "@uwhclub/design-system/tokens";
import {
	celebrationScenes,
	createSparkVertices,
	maximumBursts,
	sparkStride,
} from "../src/design-system/celebration-scene";
import {
	messageCelebration,
	pendingCelebration,
} from "../src/domain/message-celebration";
import type { ThreadMessage } from "../src/domain/messaging";

const message = (
	id: string,
	createdAt: number,
	body: string,
	changes: Partial<ThreadMessage> = {},
): ThreadMessage => ({
	id,
	threadId: "club",
	accountId: "member",
	author: "Member",
	time: "",
	body,
	createdAt,
	...changes,
});

describe("message celebrations", () => {
	test.each([
		["We got 1st place!", "gold"],
		["FIRST PLACE", "gold"],
		["first-place finish", "gold"],
		["**Gold** medal!!", "gold"],
		["gold medalists", "gold"],
		["🥇", "gold"],
		["GOLD!", "gold"],
		["gold 🎉🎉", "gold"],
		["We won gold!!", "gold"],
		["took gold in Calgary", "gold"],
		["we came 1st", "gold"],
		["Silver!", "silver"],
		["finished second overall", "silver"],
		["brought home the bronze", "bronze"],
		["2nd place", "silver"],
		["second place, silver medal", "silver"],
		["🥈 so close", "silver"],
		["Third\nplace", "bronze"],
		["bronze medal", "bronze"],
		["🥉", "bronze"],
	] as const)("%s celebrates %s", (body, expected) => {
		expect(messageCelebration(body)).toBe(expected);
	});

	test.each([
		"",
		"Why did we do that in the first place?",
		"We finished 21st place",
		"twenty-first place",
		"Gold medal game is at 3pm",
		"3rd place match on court 2",
		"First practice, second pool",
		"marigold medal",
		"first placement",
		"We got gold caps for the juniors",
		"Going for gold this weekend",
		"Gold team meets at 6",
		"I got first aid supplies",
		"We finished first half drills",
	])("%s stays quiet", (body) => {
		expect(messageCelebration(body)).toBeUndefined();
	});

	test("the best placing wins when several are mentioned", () => {
		expect(messageCelebration("3rd place last year, 1st place now")).toBe(
			"gold",
		);
	});

	test("only messages after the seen point celebrate, newest first", () => {
		const messages = [
			message("d", 4, "see you Tuesday"),
			message("c", 3, "2nd place"),
			message("b", 2, "1st place"),
			message("a", 1, "3rd place"),
		];
		expect(pendingCelebration(messages, 0)).toEqual({
			messageId: "c",
			celebration: "silver",
		});
		expect(pendingCelebration(messages, 3)).toBeUndefined();
	});

	test("deleted messages do not celebrate", () => {
		expect(
			pendingCelebration([message("a", 1, "1st place", { deleted: true })], 0),
		).toBeUndefined();
	});
});

test("every celebration scene fits the renderer and ends with the effect", () => {
	for (const scene of Object.values(celebrationScenes)) {
		expect(scene.bursts.length).toBeLessThanOrEqual(maximumBursts);
		for (const burst of scene.bursts)
			expect((burst.start + 2.7) * 1000).toBeLessThanOrEqual(
				motionEffects.chatCelebration,
			);
	}
	expect(createSparkVertices().length % sparkStride).toBe(0);
	expect(createSparkVertices().every(Number.isFinite)).toBe(true);
});
