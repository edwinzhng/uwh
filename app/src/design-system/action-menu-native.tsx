import type { ReactElement } from "react";
import { ActionMenu as FallbackActionMenu } from "./action-menu-fallback";
import { NativeDropdown } from "./native-dropdown";
import { NativeMenuTrigger } from "./native-menu-trigger";
import type { ActionMenuProps } from "./picker-props";

export const ActionMenu = (props: ActionMenuProps): ReactElement => {
	if (!NativeDropdown) return <FallbackActionMenu {...props} />;
	const trigger = <NativeMenuTrigger {...props} />;
	return props.isDisabled ? (
		trigger
	) : (
		<NativeDropdown
			label={props.accessibilityLabel ?? props.label}
			groups={props.groups}
		>
			{trigger}
		</NativeDropdown>
	);
};
