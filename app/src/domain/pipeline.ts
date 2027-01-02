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
export const pipelineStages = [
	"contacted",
	"trialing",
	"signing",
	"quiet",
	"archived",
] as const;
export type PipelineStage = (typeof pipelineStages)[number];
export const pipelineStageLabels = {
	contacted: "Contacted",
	trialing: "Trialing",
	signing: "Signing up",
	quiet: "Gone quiet",
	archived: "Archived",
} as const satisfies Record<PipelineStage, string>;
export const pipelineTrialDays = 14;
export const pipelineQuietDays = 14;
export const pipelineLimits = {
	rows: 200,
	name: 80,
	email: 120,
	note: 200,
} as const;

export type PipelineRecord = {
	id: string;
	name: string;
	email?: string;
	note?: string;
	personId?: string;
	contacted: boolean;
	trialing: boolean;
	registered: boolean;
	paid: boolean;
	waiver: boolean;
	member: boolean;
	archived?: boolean;
	trialStart?: string;
	lastContact?: string;
	lastTickedAt: number;
	createdAt: number;
};
export type PipelineRow = PipelineRecord & {
	lastActivity: string;
	quiet: boolean;
	stage: PipelineStage;
	trialOver: boolean;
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
export const pipelineNoteError = (note: string): string | undefined => {
	if (note.trim().length > pipelineLimits.note)
		return "Keep the note to 200 characters";
	return undefined;
};
export const pipelineDaysBetween = (from: string, to: string): number =>
	Math.round(
		(Date.parse(`${to}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) /
			86400000,
	);
export const pipelineTrialOver = (
	trialStart: string | undefined,
	today: string,
): boolean =>
	Boolean(
		trialStart &&
			validDate(trialStart) &&
			validDate(today) &&
			pipelineDaysBetween(trialStart, today) > pipelineTrialDays,
	);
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
export const pipelineStage = (
	row: Pick<
		PipelineRecord,
		"archived" | "trialing" | "registered" | "paid" | "waiver"
	> & { quiet: boolean },
): PipelineStage => {
	if (row.archived) return "archived";
	if (row.quiet) return "quiet";
	if (row.registered || row.paid || row.waiver) return "signing";
	if (row.trialing) return "trialing";
	return "contacted";
};
const pipelineWriteActivity = (
	row: PipelineRecord,
	lastContact: string | undefined,
): Pick<PipelineRecord, "lastContact" | "lastTickedAt"> => {
	if (lastContact === undefined)
		return { lastContact: row.lastContact, lastTickedAt: Date.now() };
	if (!validDate(lastContact))
		throw new Error("Enter a valid last contact date.");
	return { lastContact, lastTickedAt: row.lastTickedAt };
};
export const applyPipelineCheck = (
	row: PipelineRecord,
	check: PipelineCheck,
	value: boolean,
	today: string,
	lastContact?: string,
): PipelineRecord => {
	if (row.member) throw new Error("This player is already a member.");
	if (check === "member" && !value)
		throw new Error("Members leave the pipeline.");
	if (check === "trialing" && value && !row.contacted)
		throw new Error("Mark Contacted first.");
	if (check === "contacted" && !value && row.trialing)
		throw new Error("Clear Trialing first.");
	return {
		...row,
		[check]: value,
		trialStart:
			check === "trialing"
				? value
					? (row.trialStart ?? today)
					: undefined
				: row.trialStart,
		...pipelineWriteActivity(row, lastContact),
	};
};
export const applyPipelineTrialStart = (
	row: PipelineRecord,
	trialStart: string,
	lastContact?: string,
): PipelineRecord => {
	if (row.member) throw new Error("This player is already a member.");
	if (!row.trialing) throw new Error("Mark Trialing first.");
	if (!validDate(trialStart)) throw new Error("Enter a valid start date.");
	return { ...row, trialStart, ...pipelineWriteActivity(row, lastContact) };
};
export const applyPipelineNote = (
	row: PipelineRecord,
	note: string,
	lastContact?: string,
): PipelineRecord => {
	if (row.member) throw new Error("This player is already a member.");
	const error = pipelineNoteError(note);
	if (error) throw new Error(error);
	return {
		...row,
		note: note.trim() || undefined,
		...pipelineWriteActivity(row, lastContact),
	};
};
export const applyPipelineLastContact = (
	row: PipelineRecord,
	lastContact: string,
): PipelineRecord => {
	if (row.member) throw new Error("This player is already a member.");
	return { ...row, ...pipelineWriteActivity(row, lastContact) };
};
export const presentPipelineRow = (
	row: PipelineRecord,
	today: string,
	activityDates: readonly (string | undefined)[],
	timeZoneDate: (timestamp: number) => string,
): PipelineRow => {
	const lastActivity = pipelineLastActivity(
		[...activityDates, row.lastContact, timeZoneDate(row.lastTickedAt)],
		timeZoneDate(row.createdAt),
	);
	const quiet =
		!row.archived && !row.member && pipelineQuiet(lastActivity, today);
	return {
		...row,
		lastActivity,
		quiet,
		stage: pipelineStage({ ...row, quiet }),
		trialOver: !row.member && pipelineTrialOver(row.trialStart, today),
	};
};
