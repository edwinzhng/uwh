import type { ReactElement } from "react";
import type { PickerProps } from "./picker-props";
import { Select } from "./select-native";

export const Combobox = <T extends string>(
	props: PickerProps<T>,
): ReactElement => <Select {...props} searchable />;
