import { type ReactElement, useState } from "react";
import {
	Button,
	Checkbox,
	DatePicker,
	Dialog,
	Field,
	List,
	Stack,
	Text,
} from "../design-system";
import {
	type PipelineCheck,
	type PipelineRow,
	pipelineCheckLabels,
	pipelineChecks,
	pipelineNoteError,
} from "../domain/pipeline";
import { useFormTask } from "./use-form-task";

export const PipelineDetail = ({
	row,
	busy,
	onClose,
	onCheck,
	onTrialStart,
	onNote,
	onArchive,
}: {
	row: PipelineRow | undefined;
	busy: boolean;
	onClose: () => void;
	onCheck: (check: PipelineCheck, value: boolean) => void;
	onTrialStart: (trialStart: string) => void;
	onNote: (note: string) => Promise<void>;
	onArchive: (archived: boolean) => void;
}): ReactElement => {
	const task = useFormTask();
	const [note, setNote] = useState(row?.note ?? "");
	return (
		<Dialog
			intent="detail"
			placement="end"
			title={row?.name ?? "Player"}
			isOpen={Boolean(row)}
			isDismissDisabled={busy || task.busy}
			onOpenChange={(open): void => {
				if (!open && !busy && !task.busy) onClose();
			}}
			footer={
				row ? (
					<Button
						label={row.archived ? "Unarchive" : "Archive"}
						variant="secondary"
						onPress={(): void => onArchive(!row.archived)}
					/>
				) : undefined
			}
		>
			{row ? (
				<Stack>
					<List>
						{pipelineChecks.map((check) => (
							<Checkbox
								key={check}
								label={pipelineCheckLabels[check]}
								checked={row[check]}
								isDisabled={busy || (check === "trialing" && !row.contacted)}
								onChange={(value): void => onCheck(check, value)}
							/>
						))}
					</List>
					{row.trialing ? (
						<DatePicker
							label="Trial start"
							value={row.trialStart}
							isDisabled={busy}
							onValueChange={(value): void => {
								if (value) onTrialStart(value);
							}}
						/>
					) : undefined}
					{row.email ? (
						<Text variant="small" tone="secondary">
							{row.email}
						</Text>
					) : undefined}
					<Field
						label="Note"
						multiline
						value={note}
						onValueChange={setNote}
						isDisabled={busy || task.busy}
					/>
					<Button
						label="Save note"
						variant="secondary"
						isLoading={task.busy}
						onPress={(): void => {
							void task.submit(
								() => pipelineNoteError(note),
								async () => {
									await onNote(note);
								},
							);
						}}
					/>
					{task.error ? (
						<Text variant="small" tone="danger">
							{task.error}
						</Text>
					) : undefined}
				</Stack>
			) : undefined}
		</Dialog>
	);
};
