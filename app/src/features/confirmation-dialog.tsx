import type { ReactElement } from "react";
import { Button, Dialog, Row, Stack, Text } from "../design-system";
import { useTask } from "./use-task";

export type ConfirmationProps = {
	title: string;
	description?: string;
	confirmLabel: string;
	danger?: boolean;
	isDisabled?: boolean;
	validationError?: string;
	onConfirm: (() => Promise<boolean>) | (() => Promise<void>);
};

export const ConfirmationDialog = ({
	title,
	description,
	confirmLabel,
	danger,
	isDisabled,
	validationError,
	onConfirm,
	onClose,
}: ConfirmationProps & { onClose: () => void }): ReactElement => {
	const task = useTask();
	const confirm = async (): Promise<void> => {
		if (isDisabled) return;
		await task.run(async (): Promise<void> => {
			if ((await onConfirm()) === false)
				throw new Error("Couldn’t complete this action. Try again.");
			onClose();
		});
	};
	return (
		<Dialog
			intent="confirmation"
			isDismissDisabled={task.busy}
			title={title}
			isOpen
			onOpenChange={(open): void => {
				if (!open && !task.busy) onClose();
			}}
			footer={
				<Row gap="xs">
					<Button
						label="Cancel"
						variant="secondary"
						isDisabled={task.busy}
						onPress={onClose}
					/>
					<Button
						label={confirmLabel}
						variant={danger ? "danger" : "solid"}
						isLoading={task.busy}
						isDisabled={isDisabled}
						validationError={validationError}
						onPress={(): void => {
							void confirm();
						}}
					/>
				</Row>
			}
		>
			{description || task.error ? (
				<Stack gap="sm">
					{description ? <Text variant="small">{description}</Text> : undefined}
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
