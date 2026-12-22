import { type ReactElement, useState } from "react";
import { useThreadTools } from "../backend/thread-tools-context";
import { newId, useApp } from "../demo/app-state";
import {
	Button,
	DatePicker,
	Dialog,
	Field,
	Grid,
	Row,
	Stack,
	Text,
	TimeSelector,
	Toggle,
} from "../design-system";
import {
	type ChatPoll,
	normalizePollDraft,
	pollEditError,
	validatePoll,
} from "../domain/chat-polls";
import { clubTimestamp } from "../domain/event-time";
import { defaultClubTimeZone } from "../domain/time-zones";
import { useFormTask } from "./use-form-task";
import { useOperationKey } from "./use-operation-key";

const initialAnswers = (): { id: string; value: string }[] => [
	{ id: newId(), value: "" },
	{ id: newId(), value: "" },
];

export const ChatPollComposer = ({
	open,
	onOpenChange: setOpen,
	poll,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	poll?: ChatPoll;
}): ReactElement => {
	const tools = useThreadTools();
	const { data } = useApp();
	const task = useFormTask();
	const [question, setQuestion] = useState(poll?.question ?? "");
	const [compositionId, setCompositionId] = useState(newId);
	const [options, setOptions] = useState(
		() =>
			poll?.options.map((value) => ({ id: newId(), value })) ??
			initialAnswers(),
	);
	const [multiple, setMultiple] = useState(poll?.multiple ?? false);
	const [date, setDate] = useState<string>();
	const [time, setTime] = useState<string>("23:59");
	const operationKey = useOperationKey();
	const answers = options.map((option) => option.value);
	const edit = {
		question,
		options: answers,
		expectedRevision: poll?.revision ?? 0,
	};
	const draft = (): {
		question: string;
		options: string[];
		multiple: boolean;
		closesAt?: number;
	} => ({
		question,
		options: answers,
		multiple,
		closesAt: date
			? clubTimestamp(date, time ?? "23:59", data.timeZone)
			: undefined,
	});
	return (
		<Dialog
			intent="form"
			isDismissDisabled={task.busy}
			title={poll ? "Edit poll" : "Create poll"}
			isOpen={open}
			onOpenChange={(value): void => {
				if (!task.busy) {
					setOpen(value);
					task.clear();
				}
			}}
			footer={
				<Button
					label={poll ? "Save changes" : "Post poll"}
					isLoading={task.busy}
					onPress={(): void => {
						void task.submit(
							() => {
								if (poll) return pollEditError(poll, edit, poll.counts ?? []);
								try {
									return validatePoll(draft());
								} catch {
									return "Choose a closing date and time";
								}
							},
							async (): Promise<void> => {
								if (!tools) throw new Error("Reopen the conversation");
								if (poll) {
									await tools.edit(poll.id, edit);
									setOpen(false);
									return;
								}
								const value = normalizePollDraft(draft());
								await tools.create(
									operationKey(`${compositionId}:${JSON.stringify(value)}`),
									value,
								);
								setOpen(false);
								setCompositionId(newId());
								setQuestion("");
								setOptions(initialAnswers());
								setDate(undefined);
								setMultiple(false);
							},
						);
					}}
				/>
			}
		>
			<Stack>
				<Field
					label="Question"
					value={question}
					onValueChange={setQuestion}
					maxLength={300}
					isDisabled={task.busy}
				/>
				{poll?.counts?.some((count) => count > 0) ? (
					<Text variant="small" tone="secondary">
						Answers with votes are locked.
					</Text>
				) : undefined}
				{options.map((option, index) => (
					<Row key={option.id} align="end">
						<Stack grow>
							<Field
								label={`Answer ${index + 1}`}
								value={option.value}
								onValueChange={(value): void =>
									setOptions((current) =>
										current.map((answer) =>
											answer.id === option.id ? { ...answer, value } : answer,
										),
									)
								}
								maxLength={120}
								isDisabled={task.busy || (poll?.counts?.at(index) ?? 0) > 0}
							/>
						</Stack>
						{options.length > 2 && (!poll || index >= poll.options.length) ? (
							<Button
								label={`Remove answer ${index + 1}`}
								icon="close"
								variant="ghost"
								isDisabled={task.busy}
								onPress={(): void =>
									setOptions((current) =>
										current.filter((answer) => answer.id !== option.id),
									)
								}
							/>
						) : undefined}
					</Row>
				))}
				{options.length < 6 ? (
					<Button
						label="Add answer"
						prefix="plus"
						variant="ghost"
						isDisabled={task.busy}
						onPress={(): void =>
							setOptions((current) => [...current, { id: newId(), value: "" }])
						}
					/>
				) : undefined}
				{!poll ? (
					<>
						<Toggle
							label="Allow multiple answers"
							value={multiple}
							onValueChange={setMultiple}
							isDisabled={task.busy}
						/>
						<Grid>
							<DatePicker
								label="Closing date (optional)"
								value={date}
								onValueChange={setDate}
								isDisabled={task.busy}
							/>
							<TimeSelector
								label={`Closing time · ${data.timeZone ?? defaultClubTimeZone}`}
								value={time}
								onValueChange={(value): void => setTime(value ?? "23:59")}
								isDisabled={task.busy || !date}
							/>
						</Grid>
						<Text variant="caption" tone="secondary">
							Results appear after voting or when the poll closes. Votes can be
							changed until closing.
						</Text>
					</>
				) : undefined}
				{task.error ? (
					<Text variant="small" tone="danger">
						{task.error}
					</Text>
				) : undefined}
			</Stack>
		</Dialog>
	);
};
