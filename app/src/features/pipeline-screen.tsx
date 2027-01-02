import { useMutation, useQuery } from "convex/react";
import { useAtom } from "jotai";
import { type ReactElement, useState } from "react";
import { api } from "../../convex/_generated/api";
import { useApp } from "../demo/app-state";
import {
	previewAddPipelinePlayer,
	previewPipelineAtom,
	previewPipelineRows,
	previewSetPipelineArchived,
	previewSetPipelineCheck,
	previewSetPipelineNote,
	previewSetPipelineTrialStart,
} from "../demo/pipeline-state";
import {
	Button,
	Disclosure,
	EmptyState,
	List,
	Stack,
	StatusRing,
	Text,
} from "../design-system";
import {
	type PipelineCheck,
	type PipelineRow,
	pipelineStageLabels,
	pipelineStages,
} from "../domain/pipeline";
import { ClubShell } from "./club-shell";
import { PipelineAddDialog } from "./pipeline-add-dialog";
import { PipelineDetail } from "./pipeline-detail";
import { PipelineChecklistRow } from "./pipeline-row";
import { useClubToday } from "./use-club-today";
import { useTask } from "./use-task";

const ringFill = {
	contacted: "empty",
	trialing: "partial",
	signing: "full",
	quiet: "empty",
	archived: "empty",
} as const;

const PipelineList = ({
	rows,
	onOpen,
}: {
	rows: PipelineRow[];
	onOpen: (id: string) => void;
}): ReactElement => {
	const groups = pipelineStages
		.map((stage) => ({
			stage,
			rows: rows.filter((row) => row.stage === stage),
		}))
		.filter((group) => group.rows.length);
	if (!groups.length) return <EmptyState title="No players in the pipeline." />;
	return (
		<Stack gap="sm">
			{groups.map((group) => {
				const body = (
					<List separators="full">
						{group.rows.map((row) => (
							<PipelineChecklistRow
								key={row.id}
								row={row}
								onOpen={(): void => onOpen(row.id)}
							/>
						))}
					</List>
				);
				const title = `${pipelineStageLabels[group.stage]} · ${group.rows.length}`;
				const leading = (
					<StatusRing
						fill={ringFill[group.stage]}
						tone={
							group.stage === "trialing"
								? "pending"
								: group.stage === "signing"
									? "warning"
									: "secondary"
						}
					/>
				);
				return (
					<Disclosure
						key={group.stage}
						title={title}
						leading={leading}
						defaultOpen={group.stage !== "quiet" && group.stage !== "archived"}
					>
						{body}
					</Disclosure>
				);
			})}
		</Stack>
	);
};

const PipelineBody = ({
	rows,
	busy,
	open,
	onOpenChange,
	onAdd,
	onCheck,
	onTrialStart,
	onNote,
	onArchive,
}: {
	rows: PipelineRow[] | undefined;
	busy: boolean;
	open: boolean;
	onOpenChange: (open: boolean) => void;
	onAdd: (input: { name: string; email?: string }) => Promise<void>;
	onCheck: (id: string, check: PipelineCheck, value: boolean) => void;
	onTrialStart: (id: string, trialStart: string) => void;
	onNote: (id: string, note: string) => Promise<void>;
	onArchive: (id: string, archived: boolean) => void;
}): ReactElement => {
	const [selected, setSelected] = useState<string>();
	const row = rows?.find((entry) => entry.id === selected);
	return (
		<>
			<PipelineAddDialog
				open={open}
				onClose={(): void => onOpenChange(false)}
				onAdd={onAdd}
			/>
			<PipelineDetail
				key={row?.id ?? "none"}
				row={row}
				busy={busy}
				onClose={(): void => setSelected(undefined)}
				onCheck={(check, value): void => {
					if (!row) return;
					onCheck(row.id, check, value);
					if (check === "member" && value) setSelected(undefined);
				}}
				onTrialStart={(trialStart): void => {
					if (row) onTrialStart(row.id, trialStart);
				}}
				onNote={async (note) => {
					if (row) await onNote(row.id, note);
				}}
				onArchive={(archived): void => {
					if (!row) return;
					onArchive(row.id, archived);
					setSelected(undefined);
				}}
			/>
			{rows === undefined ? (
				<Text variant="small" tone="secondary">
					Loading
				</Text>
			) : (
				<PipelineList rows={rows} onOpen={setSelected} />
			)}
		</>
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
	const setNote = useMutation(api.pipeline.setNote);
	const archive = useMutation(api.pipeline.archive);
	const unarchive = useMutation(api.pipeline.unarchive);
	const task = useTask();
	return (
		<PipelineBody
			rows={rows}
			busy={task.busy}
			open={open}
			onOpenChange={onOpenChange}
			onAdd={async (input) => {
				await add(input);
			}}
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
			onNote={async (id, note) => {
				await setNote({ id, note });
			}}
			onArchive={(id, archived): void => {
				void task.run(async () => {
					if (archived) await archive({ id });
					else await unarchive({ id });
				});
			}}
		/>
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
	const { dispatch } = useApp();
	const [records, setRecords] = useAtom(previewPipelineAtom);
	return (
		<PipelineBody
			rows={previewPipelineRows(records, today)}
			busy={false}
			open={open}
			onOpenChange={onOpenChange}
			onAdd={async (input) => {
				const next = previewAddPipelinePlayer(records, input);
				const added = next.at(-1);
				setRecords(next);
				if (added?.personId)
					await dispatch({
						type: "add-member",
						charge: 0,
						member: {
							id: added.personId,
							name: added.name,
							programs: ["club"],
							position: "",
							rating: 3,
							registration: "missing",
							goal: "",
							steps: 0,
						},
					});
			}}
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
			onNote={async (id, note) => {
				setRecords((current) => previewSetPipelineNote(current, id, note));
			}}
			onArchive={(id, archived): void => {
				setRecords((current) =>
					previewSetPipelineArchived(current, id, archived),
				);
			}}
		/>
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
