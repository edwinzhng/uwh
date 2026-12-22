import { useRouter } from "expo-router";
import { type ReactElement, useState } from "react";
import {
	useLiveCoachingSchedule,
	usePreviewCoachingSchedule,
	type WeeklyCoachingState,
} from "../backend/use-coaching-schedule";
import { useApp } from "../demo/app-state";
import {
	Button,
	List,
	ListItem,
	LoadingContent,
	Stack,
	Surface,
	Text,
} from "../design-system";
import { programCoachesFor } from "../domain/coaching-schedule";
import { type ClubProgram, clubPrograms } from "../domain/programs";
import { ProgramCoachingEditor } from "./program-coaching-editor";
import { useReviewFlow } from "./use-review-flow";

type Props = { program?: ClubProgram };
const WeeklyRoster = ({
	state,
	program,
}: Props & { state: WeeklyCoachingState }): ReactElement => {
	const { data, account } = useApp();
	const router = useRouter();
	const review = useReviewFlow();
	const programs = program
		? [program]
		: clubPrograms(data).filter(
				(entry) => !entry.archived && entry.status !== "completed",
			);
	const canEdit = (entry: ClubProgram): boolean =>
		account.admin || account.coachPrograms.includes(entry.id);
	const [editing, setEditing] = useState<ClubProgram | "backup" | undefined>(
		() => (review === "weekly-coaches" ? programs.find(canEdit) : undefined),
	);
	const { schedule, coaches } = state;
	if (!schedule || state.loading) return <LoadingContent />;
	const names = (ids: string[]): string =>
		ids
			.map(
				(id) =>
					coaches.find((coach) => coach.coachId === id)?.name ?? "Former coach",
			)
			.join(" · ");
	const unavailable = programs.some(
		(entry) => !coaches.some((coach) => coach.programIds?.includes(entry.id)),
	);
	return (
		<Stack gap="xs">
			<Surface padding="sm">
				<List>
					{programs.map((entry) => {
						const ids = programCoachesFor(schedule, entry.id);
						const allowed = canEdit(entry);
						const eligible = coaches.some((coach) =>
							coach.programIds?.includes(entry.id),
						);
						const editable = allowed && (eligible || ids.length > 0);
						const assigned = names(ids);
						const description =
							assigned ||
							(!eligible
								? "No coaches with access"
								: allowed
									? "Choose coaches"
									: "Unassigned");
						return (
							<ListItem
								key={entry.id}
								title={program ? "Default coaches" : entry.name}
								icon={program ? "users" : undefined}
								description={description}
								descriptionLines={3}
								accessibilityLabel={`${editable ? "Edit coaches for" : "Coaches for"} ${entry.name}, ${description}`}
								onPress={editable ? (): void => setEditing(entry) : undefined}
								showChevron={editable}
							/>
						);
					})}
					{!program ? (
						<ListItem
							title="Backup coaches"
							description={names(schedule.backupCoachIds) || "Choose backups"}
							onPress={(): void => setEditing("backup")}
						/>
					) : undefined}
				</List>
			</Surface>
			{account.admin && (unavailable || !program) ? (
				<Button
					label="Manage coach access"
					variant="secondary"
					prefix="users"
					onPress={(): void =>
						router.push({
							pathname: "/settings",
							params: { section: "access" },
						})
					}
				/>
			) : undefined}
			{schedule.programs === undefined &&
			schedule.days.some((day) => day.coachIds.length) ? (
				<Text variant="small" tone="secondary">
					Set program defaults to replace the old weekday roster. Saved
					practices keep their coaches.
				</Text>
			) : undefined}
			{editing && (editing === "backup" || canEdit(editing)) ? (
				<ProgramCoachingEditor
					state={state}
					schedule={schedule}
					program={editing === "backup" ? undefined : editing}
					onClose={(): void => setEditing(undefined)}
				/>
			) : undefined}
		</Stack>
	);
};
const LiveRoster = ({ program }: Props): ReactElement => (
	<WeeklyRoster program={program} state={useLiveCoachingSchedule()} />
);
const PreviewRoster = ({ program }: Props): ReactElement => (
	<WeeklyRoster program={program} state={usePreviewCoachingSchedule()} />
);
export const ProgramCoachingRoster = ({ program }: Props): ReactElement =>
	useApp().source === "convex" ? (
		<LiveRoster program={program} />
	) : (
		<PreviewRoster program={program} />
	);
