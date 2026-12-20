import { mkdir, rename, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import type { ClubEvent, EventResponse, Member } from "../src/domain/app-types";
import { canRegister } from "../src/domain/event-eligibility";
import { clubDate, clubTimestamp, signupState } from "../src/domain/event-time";
import { practicePairs } from "../src/domain/practice-consolidation";
import { attendanceForPart } from "../src/domain/practice-parts";
import { sportPractice } from "../src/domain/sporteasy-attendance";
import { syncAttendance } from "./attendance-client";
import { clubId, counts, production, reconcile } from "./club-sync-client";
import { mappedMember, readMigrationPeople } from "./migration-client";
import { migrationCalendar, readBaseTables } from "./migration-source";
import {
	direction,
	observations,
	playerReply,
	sections,
} from "./sporteasy-plan";

const root = resolve(import.meta.dir, "../../data/migration-2026-11-03");
const directory = resolve(root, "../sporteasy-sync");
await mkdir(directory, { recursive: true, mode: 0o700 });
const save = async (name: string, value: object): Promise<void> => {
	const file = resolve(directory, name);
	const temp = `${file}.${process.pid}`;
	await writeFile(temp, JSON.stringify(value), { mode: 0o600, flag: "wx" });
	await rename(temp, file);
};
const tables = await readBaseTables(root);
const people = await readMigrationPeople(tables, root);
const calendar = await migrationCalendar(tables.Program ?? [], undefined, root);
const pairMap = new Map(
	practicePairs(calendar.map((c) => c.value)).map((p) => [
		p.training.id,
		p.hockey,
	]),
);
const now = Date.now();
const attendance = process.argv.includes("--attendance");
const prefix = attendance ? "attendance-" : "";
const from = clubDate(attendance ? now - 7 * 86400000 : now),
	until = clubDate(attendance ? now : now + 14 * 86400000);
const data = await production<{
	members: Member[];
	events: ClubEvent[];
	responses: EventResponse[];
}>(
	"--inline-query",
	`
const clubId="${clubId}";
const events=(await ctx.db.query("events").withIndex("by_date",q=>q.eq("clubId",clubId).gte("value.date","${from}").lte("value.date","${until}")).take(80)).map(r=>r.value).filter(e=>e.id.startsWith("sporteasy:"));
const members=(await ctx.db.query("members").withIndex("by_club",q=>q.eq("clubId",clubId)).take(200)).map(({value:m})=>({id:m.id,programs:m.programs,archived:!!m.archived,mergedInto:m.mergedInto??""}));
const responses=(await Promise.all(events.map(e=>ctx.db.query("responses").withIndex("by_event",q=>q.eq("clubId",clubId).eq("value.eventId",e.id)).collect()))).flat().map(r=>({...r.value,absenceReason:r.value.absenceReason?"protected":""}));
return {members,events:events.map(e=>({...e,description:""})),responses};
`,
);
const corrections = Bun.file(resolve(directory, "pairs.json"));
if (await corrections.exists()) {
	const changes: {
		trainingId: string;
		hockeyId: string;
		date: string;
		start: string;
		end: string;
	}[] = await corrections.json();
	for (const change of changes) {
		const event = data.events.find(
			(e) => e.id === change.trainingId && e.date === change.date,
		);
		if (
			event &&
			/^sporteasy:\d+$/.test(change.hockeyId) &&
			change.hockeyId !== event.id
		)
			pairMap.set(event.id, {
				...event,
				id: change.hockeyId,
				kind: "hockey",
				start: change.start,
				end: change.end,
			});
	}
}
const candidates = data.events.filter(
	(e) =>
		sportPractice(e) &&
		(attendance
			? clubTimestamp(e.date, e.end, e.timeZone) <= now
			: e.capacity === undefined && signupState(e, now) === "open"),
);
const slots = candidates.flatMap((event) =>
	sections(event, pairMap).map((section) => ({ event, section })),
);
const roster = people.flatMap((p) => {
	const member = mappedMember(data.members, p);
	const link = p.roster.at(0);
	const memberId = link?._sporteasyId;
	return member &&
		!member.mergedInto &&
		(attendance || !member.archived) &&
		p.roster.length === 1 &&
		link &&
		memberId
		? [{ memberId, member, name: `${link.B} ${link.A}`.trim() }]
		: [];
});
if (
	new Set(roster.map((m) => m.memberId)).size !== roster.length ||
	new Set(slots.map((s) => s.section.id)).size !== slots.length
)
	throw new Error("Ambiguous mapping");
const events = slots.map(({ event, section }) => ({
	eventId: section.id.slice(10),
	date: event.date,
	start: section.start,
	end: event.parts?.find((p) => p.id === section.partId)?.end ?? event.end,
}));
await save(`${prefix}open.json`, {
	events,
	roster: roster.map(({ name, memberId }) => ({ name, memberId })),
});
console.log({
	events,
	unmapped: candidates.filter((e) => !slots.some((s) => s.event.id === e.id))
		.length,
	linked: roster.length,
});
const mode = process.argv.slice(2).find((arg) => arg !== "--attendance");
if (!mode) process.exit(0);
if (!["plan", "apply", "verify"].includes(mode))
	throw new Error("Invalid mode");
const file = Bun.file(resolve(directory, `${prefix}observations.json`));
const { observedAt, rows } = await file.json();
if (
	!Number.isSafeInteger(observedAt) ||
	observedAt > now ||
	now - observedAt > 120000 ||
	file.lastModified < now - 120000
)
	throw new Error("Refresh SportEasy observations");
const source = observations(rows, attendance);
const ledger = Bun.file(resolve(directory, `${prefix}common.json`));
const common = observations(
	(await ledger.exists()) ? await ledger.json() : [],
	attendance,
);
const inbound = [];
const outbound = [];
const decisions = [];
for (const [key, row] of source) {
	const match = slots.find(
		(s) =>
			s.section.id === `sporteasy:${row.eventId}` &&
			s.event.date === row.date &&
			s.section.start === row.start,
	);
	const member = roster.find((r) => r.memberId === row.memberId)?.member;
	if (
		!match ||
		!member ||
		(!(attendance && row.reply !== "absent") &&
			!canRegister(member, match.event))
	) {
		decisions.push("unmatched");
		continue;
	}
	const { event, section } = match;
	const current = data.responses.filter(
		(r) => r.personId === member.id && r.eventId === event.id,
	);
	const live = current.at(0);
	const mark = live ? attendanceForPart(live, section.partId) : "unmarked";
	const reply = attendance
		? mark === "unmarked"
			? "unanswered"
			: mark
		: playerReply(live, section.partId);
	if (!reply || current.length > 1 || (!attendance && live?.absenceReason)) {
		decisions.push("protected");
		continue;
	}
	const action = direction(reply, row.reply, common.get(key)?.reply);
	decisions.push(action);
	if (action === "equal") common.set(key, row);
	if (action === "toSportEasy")
		outbound.push({ ...row, expected: row.reply, reply });
	if (action === "toApp")
		inbound.push({
			eventId: event.id,
			personId: member.id,
			partId: section.partId,
			date: row.date,
			start: row.start,
			end: event.parts?.find((p) => p.id === section.partId)?.end ?? event.end,
			observedAt,
			...(attendance
				? { expected: mark, attendance: row.reply }
				: {
						memberId: row.memberId,
						sportEventId: row.eventId,
						expected: reply,
						reply: row.reply,
					}),
		});
}
await save(`${prefix}outbound.json`, { observedAt, rows: outbound });
console.log(counts(decisions));
if (mode === "verify")
	await save(
		`${prefix}common.json`,
		[...common.values()].filter((r) => r.date >= from),
	);
if (mode === "apply" && inbound.length)
	console.log(
		counts(await (attendance ? syncAttendance : reconcile)(inbound, false)),
	);
