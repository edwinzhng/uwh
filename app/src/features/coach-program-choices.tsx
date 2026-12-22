import type { ReactElement } from "react";
import { useApp } from "../demo/app-state";
import { Checkbox, List, Stack, Text } from "../design-system";
import { clubPrograms } from "../domain/programs";

export const CoachProgramChoices = ({
	selected,
	disabled,
	onChange,
}: {
	selected: string[];
	disabled: boolean;
	onChange: (ids: string[]) => void;
}): ReactElement => {
	const { data } = useApp();
	const programs = clubPrograms(data).filter(
		(program) =>
			!program.archived &&
			(program.status !== "completed" || selected.includes(program.id)),
	);
	return (
		<Stack gap="xs">
			<Text variant="label">Coaching programs</Text>
			<Text variant="small" tone="secondary">
				Selecting a program grants club coaching tools and makes this coach
				available for that program’s defaults.
			</Text>
			{programs.length ? (
				<List>
					{programs.map((program) => (
						<Checkbox
							key={program.id}
							label={program.name}
							checked={selected.includes(program.id)}
							isDisabled={disabled}
							onChange={(checked): void =>
								onChange(
									checked
										? [...selected, program.id]
										: selected.filter((id) => id !== program.id),
								)
							}
						/>
					))}
				</List>
			) : (
				<Text variant="small">No active programs</Text>
			)}
		</Stack>
	);
};
