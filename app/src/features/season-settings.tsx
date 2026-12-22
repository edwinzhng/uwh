import { type ReactElement, useState } from "react";
import { newId, useApp, useAppStatus } from "../demo/app-state";
import {
	Button,
	DatePicker,
	Dialog,
	Field,
	List,
	ListItem,
	SectionHeading,
	Stack,
	Surface,
	Text,
} from "../design-system";

import { nextSeasonDraft } from "../domain/seasons";
import { useFormTask } from "./use-form-task";
export const SeasonSettings = (): ReactElement => {
	const { data, dispatch } = useApp();
	const { busy } = useAppStatus();
	const [open, setOpen] = useState(false);
	const [name, setName] = useState("");
	const [start, setStart] = useState<string>();
	const [end, setEnd] = useState<string>();
	const task = useFormTask();
	const [id, setId] = useState(newId);
	const begin = (): void => {
		const draft = nextSeasonDraft(data.seasons);
		task.clear();
		setName(draft?.name ?? "");
		setStart(draft?.start);
		setEnd(draft?.end);
		setId(newId());
		setOpen(true);
	};
	const save = async (): Promise<void> => {
		if (!start || !end || busy) return;
		const season = { name: name.trim(), start, end, id };
		await task.submit(
			() => {
				if (!season.name || end < start)
					return "Check the season name and dates.";
				if (
					data.seasons.some(
						(existing) =>
							existing.id !== id &&
							existing.start === start &&
							existing.end === end,
					)
				)
					return "A season with these dates already exists.";
			},
			async (): Promise<void> => {
				if (!(await dispatch({ type: "add-season", season })))
					throw new Error("Could not create the season. Try again.");
				setOpen(false);
			},
		);
	};
	return (
		<Stack gap="heading">
			<SectionHeading
				action={
					<Button
						label="Add season"
						prefix="plus"
						variant="secondary"
						onPress={begin}
					/>
				}
			>
				Seasons
			</SectionHeading>
			<Surface>
				<List>
					{data.seasons.map((season) => (
						<ListItem
							key={season.id}
							title={season.name}
							description={`${season.start} – ${season.end}`}
						/>
					))}
				</List>
				<Dialog
					intent="form"
					isDismissDisabled={busy || task.busy}
					title="New season"
					isOpen={open}
					onOpenChange={(value): void => {
						if (!busy && !task.busy) setOpen(value);
					}}
					footer={
						<Button
							label="Create season"
							isLoading={busy || task.busy}
							validationError={
								!start || !end ? "Choose the start and end dates." : undefined
							}
							onPress={(): void => {
								void save();
							}}
						/>
					}
				>
					<Stack>
						<Field
							label="Name"
							isDisabled={task.busy}
							value={name}
							onValueChange={setName}
						/>
						<DatePicker
							label="Starts"
							value={start}
							isDisabled={task.busy}
							onValueChange={setStart}
						/>
						<DatePicker
							label="Ends"
							value={end}
							isDisabled={task.busy}
							onValueChange={setEnd}
						/>
						<Text variant="small" tone="secondary">
							After creating the season, set practice dates in each program.
						</Text>
						{task.error ? (
							<Text tone="danger" variant="small">
								{task.error}
							</Text>
						) : undefined}
					</Stack>
				</Dialog>
			</Surface>
		</Stack>
	);
};
