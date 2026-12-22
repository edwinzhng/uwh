import { type ReactElement, useContext } from "react";
import { BackNavigationContext } from "./back-navigation";
import {
	IconButton as FallbackIconButton,
	type IconButtonProps,
} from "./icon-button-base";
import { SwiftIconControl } from "./swift-icon-control.ios";

export const IconButton = (props: IconButtonProps): ReactElement => {
	const back = useContext(BackNavigationContext);
	const fallback = <FallbackIconButton {...props} />;
	return back || props.roleTone ? (
		fallback
	) : (
		<SwiftIconControl
			icon={props.icon}
			label={props.label}
			onPress={props.onPress}
			isDisabled={props.isDisabled}
			fallback={fallback}
		/>
	);
};
