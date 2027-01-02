import { useMutation, useQuery } from "convex/react";
import { useAtom } from "jotai";
import { type ReactElement, useState } from "react";
import { api } from "../../convex/_generated/api";
import { useApp } from "../demo/app-state";
import {
	previewAddPipelinePlayer,
	previewPipelineAtom,
	previewPipelineRows,
	previewSetPipelineCheck,
	previewSetPipelineTrialStart,
} from "../demo/pipeline-state";
import {
	Button,
	Disclosure,
	Divider,
	EmptyState,
	Stack,
	Text,
} from "../design-system";
import type { PipelineCheck, PipelineRow } from "../domain/pipeline";
import { ClubShell } from "./club-shell";
import { PipelineAddDialog } from "./pipeline-add-dialog";
import { PipelineChecklistRow } from "./pipeline-row";
import { useClubToday } from "./use-club-today";
import { useTask } from "./use-task";

const PipelineList = ({
	rows,
	busy,
	onCheck,
	onTrialStart,
}: {
	rows: PipelineRow[];
	busy: boolean;
	onCheck: (id: string, check: PipelineCheck, value: boolean) => void;
	onTrialStart: (id: string, trialStart: string) => void;
}): ReactElement => {
	const active = rows.filter((row) => !row.done && !row.quiet);
	const quiet = rows.filter((row) => row.quiet);
	const done = rows.filter((row) => row.done);
	const render = (row: PipelineRow): ReactElement => (
		<Stack key={row.id} gap="sm">
			<PipelineChecklistRow
				row={row}
				busy={busy}
				onCheck={(check, value): void => onCheck(row.id, check, value)}
				onTrialStart={(trialStart): void => onTrialStart(row.id, trialStart)}
			/>
			<Divider />
		</Stack>
	);
	return (
		<Stack>
			{active.length ? (
				active.map(render)
			) : (
				<EmptyState title="No players in the pipeline." />
			)}
			{quiet.length ? (
				<Disclosure title={`Gone quiet · ${quiet.length}`}>
					<Stack>{quiet.map(render)}</Stack>
				</Disclosure>
			) : undefined}
			{done.length ? (
				<Disclosure title={`Done · ${done.length}`}>
					<Stack>{done.map(render)}</Stack>
				</Disclosure>
			) : undefined}
		</Stack>
	);
};

const LivePipelineBody = ({
	open,
	onOpenChange,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
}): ReactElement => {
	const rows = useQuery(api.pipeline.list, {});
	const add = useMutation(api.pipeline.add);
	const setCheck = useMutation(api.pipeline.setCheck);
	const setTrialStart = useMutation(api.pipeline.setTrialStart);
	const task = useTask();
	return (
		<>
			<PipelineAddDialog
				open={open}
				onClose={(): void => onOpenChange(false)}
				onAdd={async (input) => {
					await add(input);
				}}
			/>
			{rows === undefined ? (
				<Text variant="small" tone="secondary">
					Loading
				</Text>
			) : (
				<PipelineList
					rows={rows}
					busy={task.busy}
					onCheck={(id, check, value): void => {
						void task.run(async () => {
							await setCheck({ id, check, value });
						});
					}}
					onTrialStart={(id, trialStart): void => {
						void task.run(async () => {
							await setTrialStart({ id, trialStart });
						});
					}}
				/>
			)}
		</>
	);
};

const PreviewPipelineBody = ({
	open,
	onOpenChange,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
}): ReactElement => {
	const today = useClubToday();
	const [records, setRecords] = useAtom(previewPipelineAtom);
	return (
		<>
			<PipelineAddDialog
				open={open}
				onClose={(): void => onOpenChange(false)}
				onAdd={async (input) => {
					setRecords((current) => previewAddPipelinePlayer(current, input));
				}}
			/>
			<PipelineList
				rows={previewPipelineRows(records, today)}
				busy={false}
				onCheck={(id, check, value): void => {
					setRecords((current) =>
						previewSetPipelineCheck(current, id, check, value, today),
					);
				}}
				onTrialStart={(id, trialStart): void => {
					setRecords((current) =>
						previewSetPipelineTrialStart(current, id, trialStart),
					);
				}}
			/>
		</>
	);
};

export const PipelineScreen = (): ReactElement => {
	const { account, source } = useApp();
	const [open, setOpen] = useState(false);
	return (
		<ClubShell
			title="Pipeline"
			action={
				account.admin ? (
					<Button
						label="Add player"
						prefix="plus"
						onPress={(): void => setOpen(true)}
					/>
				) : undefined
			}
		>
			{!account.admin ? (
				<Text>Administrator access required.</Text>
			) : source === "convex" ? (
				<LivePipelineBody open={open} onOpenChange={setOpen} />
			) : (
				<PreviewPipelineBody open={open} onOpenChange={setOpen} />
			)}
		</ClubShell>
	);
};
