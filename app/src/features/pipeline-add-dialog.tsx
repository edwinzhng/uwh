import { type ReactElement, useState } from "react";
import { Button, Dialog, Field, Stack, Text, Toggle } from "../design-system";
import { pipelineEmailError, pipelineNameError } from "../domain/pipeline";
import { useFormTask } from "./use-form-task";

export const PipelineAddDialog = ({
	open,
	onClose,
	onAdd,
}: {
	open: boolean;
	onClose: () => void;
	onAdd: (input: {
		name: string;
		email?: string;
		guest: boolean;
	}) => Promise<void>;
}): ReactElement => {
	const task = useFormTask();
	const [name, setName] = useState("");
	const [email, setEmail] = useState("");
	const [guest, setGuest] = useState(false);
	return (
		<Dialog
			intent="form"
			isDismissDisabled={task.busy}
			title="Add player"
			isOpen={open}
			onOpenChange={(value): void => {
				if (!value && !task.busy) onClose();
			}}
			footer={
				<Button
					label="Add player"
					isLoading={task.busy}
					onPress={(): void => {
						void task.submit(
							() => pipelineNameError(name) ?? pipelineEmailError(email),
							async () => {
								await onAdd({
									name: name.trim(),
									email: email.trim() || undefined,
									guest,
								});
								setName("");
								setEmail("");
								setGuest(false);
								onClose();
							},
						);
					}}
				/>
			}
		>
			<Stack>
				<Field label="Name" value={name} onValueChange={setName} />
				<Field
					label="Email"
					inputMode="email"
					autoComplete="email"
					value={email}
					onValueChange={setEmail}
				/>
				<Toggle
					label="Guest"
					value={guest}
					onValueChange={setGuest}
					isDisabled={task.busy}
				/>
				{task.error ? (
					<Text variant="small" tone="danger">
						{task.error}
					</Text>
				) : undefined}
			</Stack>
		</Dialog>
	);
};
