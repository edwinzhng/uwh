import { atom } from "jotai";
import { clubDate } from "../domain/event-time";
import {
	applyPipelineCheck,
	applyPipelineNote,
	applyPipelineTrialStart,
	type PipelineCheck,
	type PipelineRecord,
	type PipelineRow,
	presentPipelineRow,
} from "../domain/pipeline";
import { newId } from "./app-state";

const daysAgo = (days: number): number => Date.now() - days * 86400000;
const sample = ({
	quietDays,
	...row
}: Omit<PipelineRecord, "lastTickedAt" | "createdAt"> & {
	quietDays: number;
}): PipelineRecord => ({
	...row,
	lastTickedAt: daysAgo(quietDays),
	createdAt: daysAgo(quietDays + 2),
});

export const previewPipelineAtom = atom<PipelineRecord[]>([
	sample({
		id: "pipe-sam",
		name: "Sam Ortiz",
		personId: "pipe-sam",
		contacted: false,
		trialing: false,
		registered: false,
		paid: false,
		waiver: false,
		member: false,
		quietDays: 0,
	}),
	sample({
		id: "pipe-priya",
		name: "Priya Shah",
		email: "priya.shah@example.test",
		note: "Asked about Thursday practice.",
		personId: "pipe-priya",
		contacted: true,
		trialing: false,
		registered: false,
		paid: false,
		waiver: false,
		member: false,
		quietDays: 1,
	}),
	sample({
		id: "pipe-maya",
		name: "Maya Chen",
		email: "maya.chen@example.test",
		note: "Trying club this week.",
		personId: "pipe-maya",
		contacted: true,
		trialing: true,
		registered: false,
		paid: false,
		waiver: false,
		member: false,
		trialStart: clubDate(daysAgo(4)),
		quietDays: 1,
	}),
	sample({
		id: "pipe-noah",
		name: "Noah Patel",
		email: "noah.patel@example.test",
		personId: "pipe-noah",
		contacted: true,
		trialing: true,
		registered: true,
		paid: false,
		waiver: true,
		member: false,
		trialStart: clubDate(daysAgo(16)),
		quietDays: 2,
	}),
	sample({
		id: "pipe-elena",
		name: "Elena Brooks",
		email: "elena.brooks@example.test",
		personId: "pipe-elena",
		contacted: true,
		trialing: false,
		registered: false,
		paid: false,
		waiver: false,
		member: false,
		quietDays: 21,
	}),
	sample({
		id: "pipe-chris",
		name: "Chris Nguyen",
		personId: "pipe-chris",
		contacted: true,
		trialing: true,
		registered: true,
		paid: true,
		waiver: true,
		member: false,
		archived: true,
		trialStart: clubDate(daysAgo(18)),
		quietDays: 3,
	}),
]);

export const previewPipelineRows = (
	rows: readonly PipelineRecord[],
	today: string,
): PipelineRow[] =>
	rows
		.filter((row) => !row.member)
		.map((row) =>
			presentPipelineRow(row, today, [], (timestamp) => clubDate(timestamp)),
		)
		.sort((left, right) => left.name.localeCompare(right.name));

export const previewAddPipelinePlayer = (
	rows: readonly PipelineRecord[],
	input: { name: string; email?: string },
): PipelineRecord[] => {
	const now = Date.now();
	const id = newId();
	return [
		...rows,
		{
			id,
			name: input.name.trim(),
			email: input.email?.trim() || undefined,
			personId: id,
			contacted: false,
			trialing: false,
			registered: false,
			paid: false,
			waiver: false,
			member: false,
			lastTickedAt: now,
			createdAt: now,
		},
	];
};

export const previewSetPipelineCheck = (
	rows: readonly PipelineRecord[],
	id: string,
	check: PipelineCheck,
	value: boolean,
	today: string,
): PipelineRecord[] =>
	rows.map((row) =>
		row.id === id ? applyPipelineCheck(row, check, value, today) : row,
	);

export const previewSetPipelineTrialStart = (
	rows: readonly PipelineRecord[],
	id: string,
	trialStart: string,
): PipelineRecord[] =>
	rows.map((row) =>
		row.id === id ? applyPipelineTrialStart(row, trialStart) : row,
	);

export const previewSetPipelineNote = (
	rows: readonly PipelineRecord[],
	id: string,
	note: string,
): PipelineRecord[] =>
	rows.map((row) => (row.id === id ? applyPipelineNote(row, note) : row));

export const previewSetPipelineArchived = (
	rows: readonly PipelineRecord[],
	id: string,
	archived: boolean,
): PipelineRecord[] =>
	rows.map((row) =>
		row.id === id ? { ...row, archived, lastTickedAt: Date.now() } : row,
	);
