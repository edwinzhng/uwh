import { parseRichMessage, richPlainText } from "../shared/rich-message-parser";
import type { ThreadMessage } from "./messaging";

export type Celebration = "gold" | "silver" | "bronze";

const contestSuffix =
	"(?![\\s-]+(?:medal[\\s-]+)?(?:game|match|final|playoff|round)(?:e?s)?\\b)";
const resultEnding =
	"(?=\\s*(?:$|[^\\w\\s-]|(?:in|at|for|and|again|today|tonight|yesterday|this|overall|baby)\\b))";
const medalVerbs =
	"(?:won|win|wins|got|get|take|takes|took|taking|earned|claimed|(?:bring|bringing|brought)(?: home)?)(?: us)?(?: the)?";
const placingVerbs = "(?:came|come|finished|placed|got|took)(?: in)?";
const placingPattern = (
	ordinal: string,
	medal: string,
	emoji: string,
): RegExp =>
	new RegExp(
		[
			emoji,
			`^[^\\p{L}\\p{N}]*${medal}[^\\p{L}\\p{N}]*$`,
			`(?<![\\w-])(?:(?<!\\bin the )(?:${ordinal})[\\s-]+place|${medal}[\\s-]+medal(?:s|l?ists?)?)\\b${contestSuffix}`,
			`\\b${medalVerbs} ${medal}\\b${resultEnding}`,
			`\\b${placingVerbs} (?:${ordinal})\\b${resultEnding}`,
		].join("|"),
		"iu",
	);

const celebrationPatterns: readonly {
	celebration: Celebration;
	pattern: RegExp;
}[] = [
	{ celebration: "gold", pattern: placingPattern("1st|first", "gold", "🥇") },
	{
		celebration: "silver",
		pattern: placingPattern("2nd|second", "silver", "🥈"),
	},
	{
		celebration: "bronze",
		pattern: placingPattern("3rd|third", "bronze", "🥉"),
	},
];

export const messageCelebration = (body: string): Celebration | undefined => {
	const text = richPlainText(parseRichMessage(body)).replace(/\s+/g, " ");
	return celebrationPatterns.find(({ pattern }) => pattern.test(text))
		?.celebration;
};

export type PendingCelebration = {
	messageId: string;
	celebration: Celebration;
};

export const pendingCelebration = (
	messages: readonly ThreadMessage[],
	seenThrough: number,
): PendingCelebration | undefined =>
	messages
		.filter(
			(message) =>
				message.createdAt > seenThrough && !message.deleted && !message.pollId,
		)
		.flatMap((message): PendingCelebration[] => {
			const celebration = messageCelebration(message.body);
			return celebration ? [{ messageId: message.id, celebration }] : [];
		})
		.at(0);
