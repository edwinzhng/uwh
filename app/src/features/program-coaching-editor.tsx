import { type ReactElement, useState } from "react";
import type { WeeklyCoachingState } from "../backend/use-coaching-schedule";
import {
	Button,
	Dialog,
	List,
	PersonChoice,
	Stack,
	Text,
} from "../design-system";
import { maxPracticeCoaches } from "../domain/coaching-hours";
import {
	programCoachesFor,
	validateCoachingSchedule,
	type WeeklyCoachingSchedule,
} from "../domain/coaching-schedule";
import type { ClubProgram } from "../domain/programs";
import { useFormTask } from "./use-form-task";

export const ProgramCoachingEditor = ({
	state,
	schedule,
	program,
	onClose,
}: {
	state: WeeklyCoachingState;
	schedule: WeeklyCoachingSchedule;
	program?: ClubProgram;
	onClose: () => void;
}): ReactElement => {
	const [original] = useState(schedule);
	const initial = program
		? programCoachesFor(original, program.id)
		: original.backupCoachIds;
	const [selected, setSelected] = useState(initial);
	const task = useFormTask();
	const limit = program ? maxPracticeCoaches : 16;
	const eligible = state.coaches.filter(
		(coach) => !program || coach.programIds?.includes(program.id),
	);
	const missing = selected.filter(
		(id) => !eligible.some((coach) => coach.coachId === id),
	);
	const toggle = (id: string, checked: boolean): void => {
		task.clear();
		setSelected((ids) =>
			checked ? [...ids, id] : ids.filter((entry) => entry !== id),
		);
	};
	const save = async (): Promise<void> => {
		const draft = program
			? {
					...original,
					programs: [
						...(original.programs ?? []).filter(
							(entry) => entry.programId !== program.id,
						),
						{ programId: program.id, coachIds: selected },
					],
				}
			: { ...original, backupCoachIds: selected };
		if (
			await task.submit(
				() =>
					missing.length
						? "Remove coaches who no longer have access."
						: validateCoachingSchedule(draft),
				() => state.save(draft),
			)
		)
			onClose();
	};
	return (
		<Dialog
			intent="form"
			title={program ? `${program.name} coaches` : "Backup coaches"}
			isOpen
			isDismissDisabled={task.busy}
			onOpenChange={(open): void => {
				if (!open && !task.busy) onClose();
			}}
			footer={
				<Button
					label="Save coaches"
					isDisabled={!eligible.length && !initial.length}
					isLoading={task.busy}
					onPress={(): void => {
						void save();
					}}
				/>
			}
		>
			<Stack gap="sm">
				<Text variant="small" tone="secondary">
					{program
						? `Choose up to ${limit} for future practices. Individual changes stay in place.`
						: "Suggest these coaches for substitutions. They only earn hours when assigned."}
				</Text>
				{!eligible.length ? (
					<Text variant="small">
						{program
							? "No coaches have access to this program yet."
							: "No active coaches."}
					</Text>
				) : undefined}
				<List>
					{eligible.map((coach) => (
						<PersonChoice
							key={coach.coachId}
							name={coach.name}
							personId={coach.personId}
							checked={selected.includes(coach.coachId)}
							isDisabled={
								task.busy ||
								(!selected.includes(coach.coachId) && selected.length >= limit)
							}
							onChange={(checked): void => toggle(coach.coachId, checked)}
						/>
					))}
					{missing.map((id) => (
						<PersonChoice
							key={id}
							checked
							name={
								state.coaches.find((coach) => coach.coachId === id)?.name ??
								"Former coach"
							}
							isDisabled={task.busy}
							onChange={(): void => toggle(id, false)}
						/>
					))}
				</List>
				{task.error ? (
					<Text variant="small" tone="danger">
						{task.error}
					</Text>
				) : undefined}
			</Stack>
		</Dialog>
	);
};
