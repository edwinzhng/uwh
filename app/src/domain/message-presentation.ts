import { pollMessageTime } from "./chat-polls";
import { dateFormatter } from "./date-display";
import type { ThreadMessage } from "./messaging";
import { defaultClubTimeZone } from "./time-zones";

const day = dateFormatter("en-CA", {
	year: "numeric",
	month: "2-digit",
	day: "2-digit",
});
const clock = dateFormatter("en", { hour: "numeric", minute: "2-digit" });
const shortDate = dateFormatter("en", { month: "short", day: "numeric" });
const weekdayDate = dateFormatter("en", {
	weekday: "short",
	month: "short",
	day: "numeric",
});
export const chatTimeLabel = (
	timestamp: number,
	timeZone = defaultClubTimeZone,
	now = Date.now(),
): string => {
	if (!Number.isFinite(timestamp) || timestamp <= 0) return "";
	const calendar = day(timeZone);
	return (
		calendar.format(timestamp) === calendar.format(now) ? clock : shortDate
	)(timeZone).format(timestamp);
};

const isoTimestamp = (time: string): number | undefined =>
	/^\d{4}-\d{2}-\d{2}T/.test(time) ? Date.parse(time) : undefined;
export const messageTimeLabel = (
	message: Pick<ThreadMessage, "time">,
	timeZone?: string,
): string => {
	const timestamp = isoTimestamp(message.time);
	return timestamp !== undefined && Number.isFinite(timestamp)
		? pollMessageTime(timestamp, timeZone)
		: message.time.trim();
};

export const messageClockLabel = (
	message: Pick<ThreadMessage, "time">,
	timeZone?: string,
): string | undefined => {
	const timestamp = isoTimestamp(message.time);
	const label =
		timestamp !== undefined && Number.isFinite(timestamp)
			? clock(timeZone ?? defaultClubTimeZone).format(timestamp)
			: message.time.trim();
	return /\d{1,2}:\d{2}/.test(label) ? label : undefined;
};

export const messageClusterWindowMs = 5 * 60 * 1000;

export const messageClusterLabel = (
	timestamp: number,
	timeZone = defaultClubTimeZone,
	now = Date.now(),
): string => {
	const calendar = day(timeZone);
	const date =
		calendar.format(timestamp) === calendar.format(now)
			? "Today"
			: weekdayDate(timeZone).format(timestamp);
	return `${date}, ${clock(timeZone).format(timestamp)}`;
};

export type MessagePresentation = {
	showAuthor: boolean;
	timeLabel?: string;
};

export const messagePresentations = (
	messages: Pick<ThreadMessage, "id" | "accountId" | "createdAt" | "time">[],
	{
		accountId,
		showAuthors,
		hasOlderMessages,
		timeZone,
	}: {
		accountId: string;
		showAuthors: boolean;
		hasOlderMessages: boolean;
		timeZone?: string;
	},
): Map<string, MessagePresentation> => {
	const times = messages.map((message) => isoTimestamp(message.time));
	const now = Date.now();
	return new Map(
		messages.map((message, index): [string, MessagePresentation] => {
			const older = messages.at(index + 1);
			const parsed = times.at(index);
			const timestamp = parsed ?? message.createdAt;
			const olderTimestamp = times.at(index + 1) ?? older?.createdAt;
			const difference = timestamp - (olderTimestamp ?? Number.NaN);
			const adjacent = difference >= 0 && difference <= messageClusterWindowMs;
			const sameAuthor = older?.accountId === message.accountId;
			return [
				message.id,
				{
					showAuthor:
						showAuthors &&
						message.accountId !== accountId &&
						(!adjacent || !sameAuthor),
					timeLabel:
						message.time.trim() && (older ? !adjacent : !hasOlderMessages)
							? parsed !== undefined && Number.isFinite(parsed)
								? messageClusterLabel(parsed, timeZone, now)
								: message.time
							: undefined,
				},
			];
		}),
	);
};
