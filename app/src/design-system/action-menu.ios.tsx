import type { ReactElement } from "react";
import { ActionMenu as FallbackActionMenu } from "./action-menu-fallback";
import type { ActionMenuProps } from "./picker-props";
import { SwiftIconControl } from "./swift-icon-control.ios";

export const ActionMenu = (props: ActionMenuProps): ReactElement => {
	const fallback = <FallbackActionMenu {...props} />;
	if (
		!props.icon ||
		props.add ||
		props.avatar ||
		props.groups.some((group) =>
			group.items.some((item) => item.checked !== undefined),
		)
	)
		return fallback;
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
