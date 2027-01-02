import { validDate } from "./calendar-dates";

export const pipelineChecks = [
	"contacted",
	"trialing",
	"registered",
	"paid",
	"waiver",
	"member",
] as const;
export type PipelineCheck = (typeof pipelineChecks)[number];
export const pipelineCheckLabels = {
	contacted: "Contacted",
	trialing: "Trialing",
	registered: "Registered",
	paid: "Paid",
	waiver: "Waiver",
	member: "Member",
} as const satisfies Record<PipelineCheck, string>;
export const pipelineTrialDays = 14;
export const pipelineQuietDays = 14;
export const pipelineLimits = { rows: 200, name: 80, email: 120 } as const;

export type PipelineRecord = {
	id: string;
	name: string;
	email?: string;
	guest: boolean;
	personId?: string;
	contacted: boolean;
	trialing: boolean;
	registered: boolean;
	paid: boolean;
	waiver: boolean;
	member: boolean;
	trialStart?: string;
	lastTickedAt: number;
	createdAt: number;
};
export type PipelineRow = PipelineRecord & {
	lastActivity: string;
	quiet: boolean;
	done: boolean;
	trialDay?: number;
};

export const pipelineNameError = (name: string): string | undefined => {
	const value = name.trim();
	if (!value) return "Add a name";
	if (value.length > pipelineLimits.name)
		return "Keep the name to 80 characters";
	return undefined;
};
export const pipelineEmailError = (email: string): string | undefined => {
	const value = email.trim();
	if (!value) return undefined;
	if (
		value.length > pipelineLimits.email ||
		!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
	)
		return "Enter a valid email";
	return undefined;
};
export const pipelineMemberDone = (
	row: Pick<PipelineRecord, "guest" | "registered" | "paid" | "waiver">,
): boolean =>
	row.guest ? row.waiver : row.registered && row.paid && row.waiver;
export const pipelineDaysBetween = (from: string, to: string): number =>
	Math.round(
		(Date.parse(`${to}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) /
			86400000,
	);
export const pipelineTrialDay = (
	trialStart: string | undefined,
	today: string,
): number | undefined => {
	if (!trialStart || !validDate(trialStart) || !validDate(today))
		return undefined;
	return Math.max(1, pipelineDaysBetween(trialStart, today) + 1);
};
export const pipelineLastActivity = (
	dates: readonly (string | undefined)[],
	fallback: string,
): string =>
	dates
		.filter((date): date is string => Boolean(date && validDate(date)))
		.reduce((latest, date) => (date > latest ? date : latest), fallback);
export const pipelineQuiet = (lastActivity: string, today: string): boolean =>
	validDate(lastActivity) &&
	validDate(today) &&
	pipelineDaysBetween(lastActivity, today) > pipelineQuietDays;
export const pipelineVisibleChecks = (
	guest: boolean,
): readonly PipelineCheck[] => (guest ? ["waiver"] : pipelineChecks);
export const applyPipelineCheck = (
	row: PipelineRecord,
	check: PipelineCheck,
	value: boolean,
	today: string,
): PipelineRecord => {
	if (row.guest && check !== "waiver")
		throw new Error("Guest rows only use Waiver.");
	if (check === "member") throw new Error("Member ticks itself.");
	if (check === "trialing" && value && !row.contacted)
		throw new Error("Mark Contacted first.");
	if (check === "contacted" && !value && row.trialing)
		throw new Error("Clear Trialing first.");
	const next = {
		...row,
		[check]: value,
		trialStart:
			check === "trialing"
				? value
					? (row.trialStart ?? today)
					: undefined
				: row.trialStart,
		lastTickedAt: Date.now(),
	};
	return { ...next, member: pipelineMemberDone(next) };
};
export const applyPipelineTrialStart = (
	row: PipelineRecord,
	trialStart: string,
): PipelineRecord => {
	if (!row.trialing) throw new Error("Mark Trialing first.");
	if (!validDate(trialStart)) throw new Error("Enter a valid start date.");
	return { ...row, trialStart, lastTickedAt: Date.now() };
};
export const presentPipelineRow = (
	row: PipelineRecord,
	today: string,
	activityDates: readonly (string | undefined)[],
	timeZoneDate: (timestamp: number) => string,
): PipelineRow => {
	const lastActivity = pipelineLastActivity(
		[...activityDates, timeZoneDate(row.lastTickedAt)],
		timeZoneDate(row.createdAt),
	);
	const done = pipelineMemberDone(row);
	return {
		...row,
		member: done,
		lastActivity,
		done,
		quiet: !done && pipelineQuiet(lastActivity, today),
		trialDay: row.trialing
			? pipelineTrialDay(row.trialStart, today)
			: undefined,
	};
};
