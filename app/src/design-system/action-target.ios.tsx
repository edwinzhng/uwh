import { type ReactElement, useState } from "react";
import type { AccessibilityProps, PressableProps } from "react-native";
import { BaseButton } from "react-native-gesture-handler";

type Props = AccessibilityProps &
	Pick<PressableProps, "style" | "testID" | "hitSlop" | "focusable"> & {
		children: PressableProps["children"];
		disabled?: boolean;
		onPress: () => void;
		onPressIn?: () => void;
		onPressOut?: () => void;
		onHoverIn?: () => void;
		onHoverOut?: () => void;
		onFocus?: () => void;
		onBlur?: () => void;
	};

export const ActionTarget = ({
	children,
	disabled,
	style,
	onPress,
	onPressIn,
	onPressOut,
	testID,
	hitSlop,
	accessibilityRole,
	accessibilityLabel,
	accessibilityState,
	accessibilityHint,
}: Props): ReactElement => {
	const [active, setActive] = useState(false);
	const state = { pressed: active && !disabled, hovered: false };
	const activate = (): void => {
		if (!disabled) onPress();
	};
	return (
		<BaseButton
			testID={testID}
			hitSlop={hitSlop}
			enabled={!disabled}
			accessible
			accessibilityRole={accessibilityRole}
			accessibilityLabel={accessibilityLabel}
			accessibilityState={accessibilityState}
			accessibilityHint={accessibilityHint}
			onAccessibilityTap={activate}
			style={typeof style === "function" ? style(state) : style}
			onActiveStateChange={(pressed): void => {
				if (typeof style === "function" || typeof children === "function")
					setActive(pressed);
				if (pressed && !disabled) onPressIn?.();
				else onPressOut?.();
			}}
			onPress={(inside): void => {
				if (inside) activate();
			}}
		>
			{typeof children === "function" ? children(state) : children}
		</BaseButton>
	);
};
