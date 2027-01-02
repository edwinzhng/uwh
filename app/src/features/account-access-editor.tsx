import { type ReactElement, useState } from "react";
import { useBackend } from "../backend/context";
import { useApp } from "../demo/app-state";
import {
	Button,
	Dialog,
	PersonChoice,
	Stack,
	Text,
	Toggle,
} from "../design-system";
import type { Account } from "../domain/app-types";
import { clubPrograms } from "../domain/programs";
import { CoachProgramChoices } from "./coach-program-choices";
import { useFormTask } from "./use-form-task";

export const AccountAccessEditor = ({
	account,
	onClose,
}: {
	account: Account;
	onClose: () => void;
}): ReactElement => {
	const { data } = useApp();
	const { setAccess } = useBackend();
	const [original] = useState(account);
	const [children, setChildren] = useState(original.children);
	const [showFamily, setShowFamily] = useState(false);
	const [removed, setRemoved] = useState(false);
	const activeIds = new Set(
		clubPrograms(data)
			.filter((program) => !program.archived)
			.map((program) => program.id),
	);
	const unavailable = original.coachPrograms.some((id) => !activeIds.has(id));
	const [coaching, setCoaching] = useState(() =>
		original.coachPrograms.filter((id) => activeIds.has(id)),
	);
	const [admin, setAdmin] = useState(original.admin);
	const [verified, setVerified] = useState(false);
	const task = useFormTask();
	const resetVerification = (): void => {
		setVerified(false);
		task.clear();
	};
	const save = (): void => {
		if (!setAccess) return;
		void task.submit(
			() => {
				if (
					original.id !== account.id ||
					original.admin !== account.admin ||
					JSON.stringify([original.children, original.coachPrograms]) !==
						JSON.stringify([account.children, account.coachPrograms])
				)
					return "This account changed. Reopen it to review access.";
				if (unavailable && !coaching.length && !removed)
					return "Choose a program or confirm removing coaching access.";
				if (!verified) return "Verify these permissions and family links.";
			},
			async (): Promise<void> => {
				await setAccess(original.id, children, coaching, admin);
				onClose();
			},
		);
	};
	return (
		<Dialog
			intent="form"
			isDismissDisabled={task.busy}
			title={`Access · ${original.name}`}
			isOpen
			onOpenChange={(open): void => {
				if (!open && !task.busy) onClose();
			}}
			footer={
				<Button
					label="Save access"
					isLoading={task.busy}
					isDisabled={!setAccess}
					onPress={save}
				/>
			}
		>
			<Stack>
				<CoachProgramChoices
					selected={coaching}
					disabled={task.busy}
					onChange={(next): void => {
						setCoaching(next);
						resetVerification();
						setRemoved(false);
					}}
				/>
				{unavailable ? (
					<Text variant="small" tone="secondary">
						This account has old program assignments. Choose current programs to
						keep coaching access.
					</Text>
				) : undefined}
				{unavailable && !coaching.length ? (
					<Toggle
						label="Remove coaching access"
						value={removed}
						isDisabled={task.busy}
						onValueChange={(value): void => {
							setRemoved(value);
							resetVerification();
						}}
					/>
				) : undefined}
				<Toggle
					label="Club administrator"
					value={admin}
					isDisabled={task.busy}
					onValueChange={(value): void => {
						setAdmin(value);
						resetVerification();
					}}
				/>
				<Button
					label={showFamily ? "Hide family links" : "Linked children"}
					count={showFamily ? undefined : children.length}
					prefix="users"
					variant="secondary"
					onPress={(): void => setShowFamily(!showFamily)}
					isDisabled={task.busy}
				/>
				{showFamily ? (
					<Stack gap="xs">
						{data.members
							.filter(
								(member) =>
									member.id !== original.personId &&
									!member.mergedInto &&
									(!member.archived || children.includes(member.id)),
							)
							.map((member) => (
								<PersonChoice
									key={member.id}
									name={member.name}
									personId={member.id}
									checked={children.includes(member.id)}
									isDisabled={task.busy}
									onChange={(value): void => {
										setChildren((ids) =>
											value
												? [...ids, member.id]
												: ids.filter((id) => id !== member.id),
										);
										resetVerification();
									}}
								/>
							))}
					</Stack>
				) : undefined}
				<Toggle
					label="I’ve verified these permissions and family links"
					value={verified}
					isDisabled={task.busy}
					onValueChange={(value): void => {
						setVerified(value);
						task.clear();
					}}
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
