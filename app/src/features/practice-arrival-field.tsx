import type { ReactElement } from "react";
import { Select } from "../design-system";
import { arrivalChoices, arrivalLabel } from "../domain/practice-arrival";

export const PracticeArrivalField = ({
	value,
	onChange,
	disabled,
}: {
	value: { start: string; arrivalMinutes?: number };
	onChange: (minutes: number) => void;
	disabled?: boolean;
}): ReactElement => (
	<Select
		label="Arrive early"
		value={String(value.arrivalMinutes ?? 0)}
		isDisabled={disabled}
		options={arrivalChoices.map((arrivalMinutes) => {
			const label = arrivalLabel({ ...value, arrivalMinutes });
			return {
				value: String(arrivalMinutes),
				label: arrivalMinutes
					? [`${arrivalMinutes} min`, label].filter(Boolean).join(" · ")
					: "At practice start",
			};
		})}
		onValueChange={(minutes): void => {
			if (minutes) onChange(Number(minutes));
		}}
	/>
);
