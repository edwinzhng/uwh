import type { ReactElement } from "react";
import { NativePicker } from "./native-picker";
import type { ChoiceOption } from "./picker-props";
import { Select } from "./select";

export const ContextPicker = <T extends string>({
	label,
	value,
	options,
	onValueChange,
	presentation = "automatic",
}: {
	label: string;
	value: T;
	options: readonly ChoiceOption<T>[];
	onValueChange: (value: T) => void;
	presentation?: "automatic" | "sheet" | "menu";
}): ReactElement => {
	const Picker = presentation === "sheet" ? NativePicker : Select;
	return (
		<Picker
			label={label}
			hideLabel
			appearance="context"
			value={value}
			options={options}
			isDisabled={!options.some((option) => !option.isDisabled)}
			onValueChange={(next): void => {
				if (next !== undefined && next !== value) onValueChange(next);
			}}
		/>
	);
};
