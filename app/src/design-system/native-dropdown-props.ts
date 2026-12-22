import type { ReactElement } from "react";
import type { MenuGroup } from "./picker-props";

export type NativeDropdownProps = {
	label: string;
	groups: readonly MenuGroup[];
	children: ReactElement;
};
