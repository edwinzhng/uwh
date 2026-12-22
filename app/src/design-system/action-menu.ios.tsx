import type { ReactElement } from "react";
import { ActionMenu as NativeActionMenu } from "./action-menu-native";
import type { ActionMenuProps } from "./picker-props";
import { SwiftIconControl } from "./swift-icon-control.ios";

export const ActionMenu = (props: ActionMenuProps): ReactElement => {
	const fallback = <NativeActionMenu {...props} />;
	if (!props.icon || props.add || props.avatar) return fallback;
	return (
		<SwiftIconControl
			icon={props.icon}
			label={props.accessibilityLabel ?? props.label}
			isDisabled={props.isDisabled}
			groups={props.groups}
			fallback={fallback}
		/>
	);
};
