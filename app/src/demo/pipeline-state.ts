import { atom } from "jotai";
import { clubDate } from "../domain/event-time";
import {
	applyPipelineCheck,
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
		id: "pipe-maya",
		name: "Maya Chen",
		email: "maya.chen@example.test",
		guest: false,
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
		guest: false,
		personId: "pipe-noah",
		contacted: true,
		trialing: true,
		registered: true,
		paid: false,
		waiver: true,
		member: false,
		trialStart: clubDate(daysAgo(9)),
		quietDays: 2,
	}),
	sample({
		id: "pipe-sam",
		name: "Sam Ortiz",
		guest: true,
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
		id: "pipe-elena",
		name: "Elena Brooks",
		email: "elena.brooks@example.test",
		guest: false,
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
		guest: false,
		personId: "pipe-chris",
		contacted: true,
		trialing: true,
		registered: true,
		paid: true,
		waiver: true,
		member: true,
		trialStart: clubDate(daysAgo(18)),
		quietDays: 3,
	}),
]);

export const previewPipelineRows = (
	rows: readonly PipelineRecord[],
	today: string,
): PipelineRow[] =>
	rows
		.map((row) =>
			presentPipelineRow(row, today, [], (timestamp) => clubDate(timestamp)),
		)
		.sort((left, right) => left.name.localeCompare(right.name));

export const previewAddPipelinePlayer = (
	rows: readonly PipelineRecord[],
	input: { name: string; email?: string; guest: boolean },
): PipelineRecord[] => {
	const now = Date.now();
	const id = newId();
	return [
		...rows,
		{
			id,
			name: input.name.trim(),
			email: input.email?.trim() || undefined,
			guest: input.guest,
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
