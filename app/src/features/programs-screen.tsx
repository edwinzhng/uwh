import { useLocalSearchParams, useRouter } from "expo-router";
import { type ReactElement, useState } from "react";
import { useApp } from "../demo/app-state";
import {
	ActionMenu,
	Badge,
	Button,
	Dialog,
	EmptyState,
	NavigationCard,
	RoleScope,
	Stack,
	Tabs,
	Text,
	useRouteSelection,
} from "../design-system";
import { eventTimeRange } from "../domain/event-card-presentation";
import {
	type ProgramCommand,
	programCommandPayload,
} from "../domain/program-command";
import {
	type ClubProgram,
	clubPrograms,
	programDraft,
} from "../domain/programs";
import { ClubShell } from "./club-shell";
import { ProgramCoachingRoster } from "./program-coaching-roster";
import { ProgramDetails } from "./program-details";
import { ProgramEditor } from "./program-editor";
import { SeasonSettings } from "./season-settings";
import { useFormTask } from "./use-form-task";
import { useOperationKey } from "./use-operation-key";
import { useReviewFlow } from "./use-review-flow";

export const ProgramsScreen = (): ReactElement => {
	const { data, account, dispatch } = useApp();
	const review = useReviewFlow();
	const router = useRouter();
	const { id, tab } = useLocalSearchParams<{ id?: string; tab?: string }>();
	const selected = clubPrograms(data).find((program) => program.id === id);
	const [editing, setEditing] = useState<ClubProgram | "new" | undefined>(() =>
		review === "program-create"
			? "new"
			: review === "program-roster" || review === "program-rsvp"
				? clubPrograms(data).at(0)
				: undefined,
	);
	const selection = useRouteSelection(tab ?? "active", (next): void =>
		router.setParams({ tab: next }),
	);
	const staff = account.admin || account.coachPrograms.length > 0;
	const filter =
		selection.value === "seasons" && account.admin
			? "seasons"
			: selection.value === "coaches" && staff
				? "coaches"
				: selection.value === "archived"
					? "archived"
					: "active";
	const [deleting, setDeleting] = useState<ClubProgram>();
	const task = useFormTask();
	const operationKey = useOperationKey();
	const programs = clubPrograms(data).filter(
		(program) => program.archived === (filter === "archived"),
	);
	const archive = async (program: ClubProgram): Promise<void> => {
		await task.run(async (): Promise<void> => {
			const action: ProgramCommand = {
				type: "save-program",
				draft: { ...programDraft(program), archived: !program.archived },
				expectedRevision: program.revision,
				memberIds: data.members
					.filter(
						(member) =>
							!member.archived && member.programs.includes(program.id),
					)
					.map((member) => member.id),
			};
			if (
				!(await dispatch({
					...action,
					requestId: operationKey(programCommandPayload(action)),
				}))
			)
				throw new Error("Could not update this program.");
		});
	};
	return (
		<ClubShell
			title={selected?.name ?? "Programs"}
			back={
				selected ? (
					<Button
						label="Programs"
						prefix="arrowLeft"
						variant="ghost"
						onPress={(): void => router.setParams({ id: undefined })}
					/>
				) : undefined
			}
			actionPlacement="inline"
			action={
				account.admin && (selected || filter === "active") ? (
					<Button
						label={selected ? "Edit program" : "New program"}
						roleTone="admin"
						prefix={selected ? "edit" : "plus"}
						onPress={(): void => setEditing(selected ?? "new")}
					/>
				) : undefined
			}
		>
			{selected ? (
				<ProgramDetails program={selected} />
			) : (
				<Stack>
					<Tabs
						label="Programs"
						value={filter}
						options={[
							{ value: "active", label: "Active" },
							...(staff
								? [{ value: "coaches" as const, label: "Coaches" }]
								: []),
							...(account.admin
								? [{ value: "seasons" as const, label: "Seasons" }]
								: []),
							{ value: "archived", label: "Archived" },
						]}
						onValueChange={selection.select}
						hideLabel
					/>
					{filter === "coaches" ? (
						<ProgramCoachingRoster />
					) : filter === "seasons" && account.admin ? (
						<SeasonSettings />
					) : (
						<>
							{programs.map((program) => (
								<NavigationCard
									key={program.id}
									title={program.name}
									icon="layers"
									label={`View ${program.name}`}
									description={[
										`${data.members.filter((member) => !member.archived && !member.mergedInto && member.programs.includes(program.id)).length} members`,
										program.schedule
											? `${eventTimeRange(program.schedule.start, program.schedule.end)} · ${program.schedule.venue}`
											: undefined,
									]
										.filter(Boolean)
										.join(" · ")}
									onPress={(): void =>
										router.push({
											pathname: "/programs",
											params: { id: program.id },
										})
									}
									trailing={
										program.archived ? <Badge label="Archived" /> : undefined
									}
									accessory={
										account.admin ? (
											<RoleScope tone="admin">
												<ActionMenu
													label={`Actions for ${program.name}`}
													icon="more"
													groups={[
														{
															id: "program",
															items: [
																{
																	id: "edit",
																	label: "Edit",
																	icon: "edit",
																	onSelect: (): void => setEditing(program),
																},
																{
																	id: "archive",
																	label: program.archived
																		? "Restore"
																		: "Archive",
																	icon: program.archived ? "reply" : "archive",
																	onSelect: (): void => {
																		void archive(program);
																	},
																	isDisabled: task.busy,
																},
																{
																	id: "delete",
																	label: "Delete unused program",
																	icon: "trash",
																	tone: "danger",
																	onSelect: (): void => {
																		task.clear();
																		setDeleting(program);
																	},
																	isDisabled: task.busy,
																},
															],
														},
													]}
												/>
											</RoleScope>
										) : undefined
									}
								/>
							))}
							{!programs.length ? (
								<EmptyState
									title={
										filter === "archived"
											? "No archived programs"
											: "No programs"
									}
								/>
							) : undefined}
							{task.error ? <Text tone="danger">{task.error}</Text> : undefined}
						</>
					)}
				</Stack>
			)}

			{editing ? (
				<ProgramEditor
					program={editing === "new" ? undefined : editing}
					onClose={(): void => setEditing(undefined)}
					initialTab={
						editing !== "new" && review === "program-roster"
							? "roster"
							: editing !== "new" && review === "program-rsvp"
								? "rsvp"
								: "details"
					}
				/>
			) : undefined}
			<Dialog
				intent="confirmation"
				isDismissDisabled={task.busy}
				title={`Delete ${deleting?.name ?? "program"}?`}
				isOpen={Boolean(deleting)}
				onOpenChange={(open): void => {
					if (!open && !task.busy) setDeleting(undefined);
				}}
				footer={
					<Button
						label="Delete unused program"
						variant="danger"
						isLoading={task.busy}
						onPress={(): void => {
							if (!deleting) return;
							void task.run(async (): Promise<void> => {
								if (
									!(await dispatch({
										type: "delete-program",
										id: deleting.id,
										expectedRevision: deleting.revision,
									}))
								)
									throw new Error(
										"Linked programs cannot be deleted. Archive the program instead.",
									);
								setDeleting(undefined);
							});
						}}
					/>
				}
			>
				<Stack>
					<Text>
						Only unused programs can be deleted. Programs linked to members,
						sessions, notices, trackers or coaching permissions must be archived
						so their history stays intact.
					</Text>
					{task.error ? <Text tone="danger">{task.error}</Text> : undefined}
				</Stack>
			</Dialog>
		</ClubShell>
	);
};
