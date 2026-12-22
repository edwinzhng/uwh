import { type ReactElement, useState } from "react";
import { useApp, useAppStatus } from "../demo/app-state";
import {
	Button,
	Dialog,
	Divider,
	List,
	PersonChoice,
	Row,
	SegmentedControl,
	Stack,
	Surface,
	Text,
	Toggle,
} from "../design-system";
import { eventAttendees } from "../domain/app-rules";
import type { TeamPlan } from "../domain/app-types";
import { useFormTask } from "./use-form-task";

export const TeamOptions = ({
	eventId,
	partId,
	plan,
	onGenerated,
	onClose,
}: {
	eventId: string;
	partId?: string;
	plan?: TeamPlan;
	onGenerated?: (revision: number) => void;
	onClose: () => void;
}): ReactElement => {
	const { data, dispatch } = useApp();
	const { busy: appBusy } = useAppStatus();
	const task = useFormTask();
	const busy = appBusy || task.busy;
	const [expectedRevision] = useState(plan?.revision ?? 0);

	const attendees = eventAttendees(data, eventId, partId);
	const [mode, setMode] = useState<"balanced" | "manual">(
		attendees.length < 2 ? "manual" : "balanced",
	);
	const [separateYouth, setSeparateYouth] = useState(
		plan?.separateYouth ?? true,
	);
	const [excluded, setExcluded] = useState(
		(plan?.excludedPersonIds ?? []).filter((id) =>
			attendees.some((member) => member.id === id),
		),
	);
	const included = attendees.filter(
		(person) => !excluded.includes(person.id),
	).length;
	const allIncluded = included === attendees.length;
	const generate = async (): Promise<void> => {
		if (
			await task.submit(
				(): string | undefined =>
					mode === "balanced" && included < 2
						? "Include at least two players."
						: undefined,
				async (): Promise<void> => {
					if (
						!(await dispatch({
							type: "generate-teams",
							expectedRevision,
							eventId,
							partId,
							separateYouth,
							manual: mode === "manual",
							excludedPersonIds:
								mode === "manual"
									? []
									: attendees
											.filter((person) => excluded.includes(person.id))
											.map((person) => person.id),
						}))
					)
						throw new Error(
							"Could not generate teams. Retry, or reopen if another coach changed the lineup.",
						);
				},
			)
		) {
			onGenerated?.(expectedRevision + 1);
			onClose();
		}
	};
	return (
		<Dialog
			intent="form"
			isDismissDisabled={busy}
			title={plan ? "Rebuild lineup" : "Set lineup"}
			isOpen
			onOpenChange={(open): void => {
				if (!open && !busy) onClose();
			}}
			footer={
				<Button
					label={mode === "manual" ? "Start empty" : "Create draft"}
					isLoading={busy}
					isDisabled={mode === "balanced" && included < 2}
					onPress={(): void => {
						void generate();
					}}
				/>
			}
		>
			<Stack>
				<SegmentedControl
					label="Starting lineup"
					hideLabel
					value={mode}
					options={[
						{
							value: "balanced",
							label: "Balanced",
							isDisabled: busy || attendees.length < 2,
						},
						{ value: "manual", label: "Manual", isDisabled: busy },
					]}
					onValueChange={setMode}
				/>
				{plan ? (
					<Text variant="small" tone="secondary">
						{plan.published
							? "Replaces the current teams and position assignments. Players will no longer see the published lineup until you publish the new teams."
							: "Replaces the current teams and position assignments."}
					</Text>
				) : undefined}
				{mode === "balanced" ? (
					<>
						<Toggle
							label="Separate youth"
							value={separateYouth}
							onValueChange={setSeparateYouth}
							isDisabled={busy}
						/>
						<Divider />
						<Stack gap="xxs">
							<Row justify="between" wrap>
								<Text variant="label">
									{`Players · ${included} of ${attendees.length}`}
								</Text>
								<Button
									label={allIncluded ? "Clear all" : "Select all"}
									variant="ghost"
									compact
									isDisabled={busy || attendees.length === 0}
									onPress={(): void =>
										setExcluded(
											allIncluded ? attendees.map(({ id }) => id) : [],
										)
									}
								/>
							</Row>
							{included < 2 ? (
								<Text variant="small" tone="secondary">
									Select at least two players.
								</Text>
							) : undefined}
							<Surface padding="none" variant="subtle">
								<List separators="leading">
									{attendees.map((member) => (
										<PersonChoice
											key={member.id}
											name={member.name}
											personId={member.id}
											checked={!excluded.includes(member.id)}
											isDisabled={busy}
											onChange={(included): void =>
												setExcluded((current) =>
													included
														? current.filter((id) => id !== member.id)
														: [...current, member.id],
												)
											}
										/>
									))}
								</List>
							</Surface>
						</Stack>
					</>
				) : (
					<Text variant="small" tone="secondary">
						{attendees.length < 2
							? "You can start empty. Balancing needs two players."
							: "Tap a position to assign a player. Players see the lineup once published."}
					</Text>
				)}
				{task.error ? (
					<Text variant="small" tone="danger">
						{task.error}
					</Text>
				) : undefined}
			</Stack>
		</Dialog>
	);
};
