import type {
	Account,
	AppData,
	ClubEvent,
	Conversation,
	EventDraft,
	EventResponse,
	Member,
	TeamPlan,
} from "./app-types";
import { addDays, validDate } from "./calendar-dates";
import { disabledConversation } from "./conversation-policy";
import { displayDate } from "./date-display";
import { occurrenceDates } from "./event-recurrence";
import { clubTimestamp, signupState, signupWindow } from "./event-time";
import { arrivalError, arrivalTime } from "./practice-arrival";
import {
	attendanceForPart,
	participatesInPart,
	validatePracticeParts,
} from "./practice-parts";
import { applyProgramWindow, validateProgramRsvp } from "./program-rsvp";
import { indexedEventResponse } from "./response-index";
import { defaultSeasonId } from "./seasons";
import { defaultClubTimeZone, validTimeZone } from "./time-zones";

export const canManagePerson = (account: Account, personId: string): boolean =>
	account.personId === personId || account.children.includes(personId);
export const canCoach = (account: Account, _program?: string): boolean =>
	account.coachPrograms.length > 0;
export const canOverrideRsvp = (account: Account): boolean =>
	account.admin || canCoach(account);
export const canRespondFor = (account: Account, personId: string): boolean =>
	canManagePerson(account, personId) || canOverrideRsvp(account);
export const canCoachMember = (account: Account, _member: Member): boolean =>
	canCoach(account);
export const memberRoles = (member: Member, accounts: Account[]): string => {
	const account = accounts.find((entry) => entry.personId === member.id);
	return (
		[
			member.programs.length ? "Player" : undefined,
			account && canCoach(account) ? "Coach" : undefined,
			account?.admin ? "Admin" : undefined,
		]
			.filter(Boolean)
			.join(" · ") || (account?.children.length ? "Parent" : "Member")
	);
};
export const canReadProgress = (account: Account, member: Member): boolean =>
	canManagePerson(account, member.id) || canCoachMember(account, member);
export const canReadThread = (
	account: Account,
	thread: Conversation,
): boolean =>
	!disabledConversation(thread.id) && thread.accountIds.includes(account.id);
export const memberName = (data: AppData, id: string): string =>
	data.members.find((member) => member.id === id)?.name ?? "Member";
export const eventResponse = (
	data: AppData,
	eventId: string,
	personId: string,
): EventResponse =>
	indexedEventResponse(data.responses, eventId, personId) ?? {
		eventId,
		personId,
		response: "unanswered",
		attendance: "unmarked",
	};
export const eventAttendees = (
	data: AppData,
	eventId: string,
	partId?: string,
): Member[] => {
	const attending = new Set(
		data.responses
			.filter(
				(entry) =>
					entry.eventId === eventId &&
					entry.response === "going" &&
					participatesInPart(entry, partId) &&
					attendanceForPart(entry, partId) !== "absent",
			)
			.map((entry) => entry.personId),
	);
	return data.members.filter(
		(member) =>
			!member.archived && !member.mergedInto && attending.has(member.id),
	);
};
export const lineupNeedsReview = (data: AppData, plan: TeamPlan): boolean =>
	Boolean(plan.coachingStale) ||
	eventAttendees(data, plan.eventId, plan.partId)
		.map((member) => member.id)
		.slice()
		.sort()
		.join(",") !== plan.attendees.slice().sort().join(",");
export const balance = (data: AppData, personId: string): number =>
	data.charges
		.filter((entry) => entry.personId === personId)
		.reduce((total, entry) => total + entry.amount, 0) -
	(data.paymentTotals?.[personId] ??
		data.payments
			.filter((entry) => entry.personId === personId)
			.reduce((total, entry) => total + entry.amount, 0));
export const money = (cents: number): string =>
	new Intl.NumberFormat("en-CA", {
		style: "currency",
		currency: "CAD",
		maximumFractionDigits: cents % 100 ? 2 : 0,
	}).format(cents / 100);
export const formatDate = displayDate;
export { formatTime } from "./clock-time";
export const validateEvent = (draft: EventDraft): string | undefined => {
	const invalidArrival = arrivalError(draft);
	if (invalidArrival) return invalidArrival;
	if (draft.programRsvp) {
		const error = validateProgramRsvp(draft.programRsvp);
		if (error) return error;
		if (
			validDate(draft.date) &&
			/^([01]\d|2[0-3]):[0-5]\d$/.test(draft.start) &&
			clubTimestamp(
				addDays(draft.date, -draft.programRsvp.closeDays),
				draft.programRsvp.closeTime,
				draft.timeZone,
			) > clubTimestamp(draft.date, draft.start, draft.timeZone)
		)
			return "RSVP must close by the event start.";
	}
	if (!validTimeZone(draft.timeZone ?? defaultClubTimeZone))
		return "Choose a valid timezone.";
	const partsError = validatePracticeParts(draft);
	if (partsError) return partsError;
	if (draft.eligiblePersonIds && !draft.eligiblePersonIds.length)
		return "Choose at least one eligible player.";
	if (!draft.title.trim() || !draft.venue.trim())
		return "Add a title and venue.";
	if (!validDate(draft.date)) return "Choose a date.";
	if (
		draft.kind !== "tournament" &&
		(draft.endDate || draft.responseDeadline || draft.tournamentRoster?.length)
	)
		return "Tournament details require a tournament event.";
	if (draft.kind === "tournament" && draft.capacity !== undefined)
		return "Tournament availability has no capacity limit; select the confirmed roster separately.";
	if (draft.kind === "tournament" && draft.repeat !== "once")
		return "Create tournaments as individual events.";
	if (
		draft.endDate &&
		(!validDate(draft.endDate) ||
			draft.endDate < draft.date ||
			Date.parse(draft.endDate) - Date.parse(draft.date) > 13 * 86400000)
	)
		return "Tournament dates must span 1–14 days.";
	if (
		draft.responseDeadline &&
		(!validDate(draft.responseDeadline) || draft.responseDeadline > draft.date)
	)
		return "Choose a response deadline on or before the tournament starts.";
	if (
		draft.tournamentRoster &&
		(new Set(draft.tournamentRoster.map((entry) => entry.personId)).size !==
			draft.tournamentRoster.length ||
			draft.tournamentRoster.some(
				(entry) =>
					!entry.personId ||
					!entry.team.trim() ||
					entry.team.trim().length > 80,
			))
	)
		return "Choose each roster player once and give them a team name.";
	if (
		![draft.start, draft.end].every((time) =>
			/^([01]\d|2[0-3]):[0-5]\d$/.test(time),
		) ||
		((draft.endDate ?? draft.date) === draft.date && draft.end <= draft.start)
	)
		return "End time must be after the start.";
	if (
		draft.capacity !== undefined &&
		(!Number.isInteger(draft.capacity) ||
			draft.capacity < 1 ||
			draft.capacity > 200)
	)
		return "Capacity must be 1–200.";
	if (
		draft.registrationCloseHours !== undefined &&
		(!Number.isFinite(draft.registrationCloseHours) ||
			draft.registrationCloseHours < 0 ||
			draft.registrationCloseHours > 8760)
	)
		return "Choose closing hours between 0 and 8760.";
	if (
		draft.registrationOpen &&
		(!Number.isInteger(draft.registrationOpen.weeksBefore) ||
			draft.registrationOpen.weeksBefore < 0 ||
			draft.registrationOpen.weeksBefore > 52 ||
			!Number.isInteger(draft.registrationOpen.weekday) ||
			draft.registrationOpen.weekday < 1 ||
			draft.registrationOpen.weekday > 7)
	)
		return "Choose a valid registration opening day.";
	try {
		for (const date of occurrenceDates(draft)) {
			const window = signupWindow(date, draft, Date.now());
			if (draft.registrationOpen && window.opensAt >= window.closesAt)
				return "Registration must open before it closes.";
			for (const time of new Set([
				arrivalTime(draft),
				draft.start,
				draft.end,
				...(draft.parts ?? []).flatMap((part) => [part.start, part.end]),
			]))
				clubTimestamp(date, time, draft.timeZone);
		}
	} catch {
		return "Check the dates, times and occurrence count (1–52).";
	}
	return undefined;
};
export const createOccurrences = (id: string, draft: EventDraft): ClubEvent[] =>
	occurrenceDates(draft).map((date, index) => {
		const window = signupWindow(date, draft, Date.now());
		const event: ClubEvent = {
			timeZone: draft.timeZone ?? defaultClubTimeZone,
			parts: draft.parts,
			public: draft.public ?? false,
			...(draft.countdown ? { countdown: true } : {}),
			seriesOrder: index,
			seriesDate: date,
			seasonId: draft.seasonId ?? defaultSeasonId,
			id: `${id}-${index}`,
			title: draft.title.trim(),
			date,
			arrivalMinutes: draft.arrivalMinutes,
			start: draft.start,
			end: draft.end,
			endDate: draft.kind === "tournament" ? draft.endDate : undefined,
			responseDeadline:
				draft.kind === "tournament" ? draft.responseDeadline : undefined,
			tournamentRoster:
				draft.kind === "tournament" ? draft.tournamentRoster : undefined,

			venue: draft.venue.trim(),
			program: draft.program,
			programRsvp: draft.programRsvp,
			kind: draft.kind,
			repeatInterval: draft.repeatInterval,
			repeatUntil: draft.repeatUntil,
			registrationOpen: draft.registrationOpen,
			registrationCloseHours: draft.registrationCloseHours,
			capacity: draft.capacity,
			description: draft.description.trim(),
			signup: "open",
			cancelled: false,
			seriesId: draft.repeat !== "once" ? id : undefined,
			repeat: draft.repeat,
			eligiblePersonIds: draft.eligiblePersonIds,
			signupOpens: draft.signupOpens ?? "now",
			signupCloses: draft.signupCloses ?? "start",
			...window,
		};
		return draft.programRsvp
			? applyProgramWindow(event, { rsvp: draft.programRsvp }, Date.now())
			: { ...event, signup: signupState(event, Date.now()) };
	});
export const visibleNotices = (
	data: AppData,
	account: Account,
): AppData["notices"] => {
	const programs = new Set([
		...account.coachPrograms,
		...data.members
			.filter((person) => canManagePerson(account, person.id))
			.flatMap((person) => person.programs),
	]);
	return data.notices.filter(
		(notice) =>
			account.admin || notice.program === "all" || programs.has(notice.program),
	);
};

export { addDays, validDate } from "./calendar-dates";
export { canRegister } from "./event-eligibility";
