import { type ReactElement, useContext } from "react";
import { activateButton } from "./button-feedback";
import { FloatingControlContext } from "./floating-control-context";
import { useButtonHaptics } from "./haptics";
import type { IconName } from "./icon";
import type { MenuGroup } from "./picker-props";
import { swiftControls } from "./swift-controls.ios";
import { SwiftMenu } from "./swift-menu.ios";
import { symbols } from "./swift-symbols.ios";
import { useTheme } from "./theme";
import { geometry } from "./tokens";
import { useMotion } from "./use-motion";
import { useNativeGlass } from "./use-native-glass";

const size = { width: geometry.touch, height: geometry.touch };

type Props = {
	icon?: IconName;
	label: string;
	isDisabled?: boolean;
	fallback: ReactElement;
} & (
	| { groups: readonly MenuGroup[]; onPress?: never }
	| { onPress: () => void; groups?: never }
);
export const SwiftIconControl = ({
	icon,
	label,
	isDisabled,
	groups,
	onPress,
	fallback,
}: Props): ReactElement => {
	const theme = useTheme();
	const glass = useNativeGlass();
	const motion = useMotion();
	const toolbar = useContext(FloatingControlContext);
	const haptic = useButtonHaptics();
	const symbol = icon && symbols[icon];
	if (!swiftControls || !symbol) return fallback;
	const dismiss = icon === "close" && !groups;
	const {
		ui: { Host, Image, Button },
		modifiers: m,
	} = swiftControls;
	const image = (
		<Image
			systemName={symbol}
			color={theme.text.primary}
			size={groups || dismiss ? geometry.iconSmall : geometry.icon}
			modifiers={[
				m.frame(size),
				m.contentShape(m.shapes.rectangle()),
				m.accessibilityLabel(label),
			]}
		/>
	);
	const modifiers = [
		m.buttonStyle("plain"),
		m.accessibilityLabel(label),
		m.disabled(Boolean(isDisabled)),
		...(glass && !toolbar && !dismiss
			? [
					m.glassEffect({
						glass: { variant: "regular", interactive: motion && !isDisabled },
						shape: "circle",
					}),
				]
			: []),
	];
	return (
		<Host style={size} colorScheme={theme.mode} ignoreSafeArea="all">
			{groups ? (
				<SwiftMenu
					trigger={image}
					groups={groups}
					label={label}
					isDisabled={isDisabled}
					modifiers={modifiers}
				/>
			) : (
				<Button
					modifiers={modifiers}
					onPress={(): void => {
						activateButton({ isDisabled }, onPress, haptic);
					}}
				>
					{image}
				</Button>
			)}
		</Host>
	);
};
