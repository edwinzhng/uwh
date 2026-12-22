import type { ImageProps } from "@expo/ui/swift-ui";
import { type ReactElement, useContext } from "react";
import { activateButton } from "./button-feedback";
import { invokeMenuAction } from "./context-menu-policy";
import { FloatingControlContext } from "./floating-control-context";
import { useButtonHaptics } from "./haptics";
import type { IconName } from "./icon";
import type { MenuGroup } from "./picker-props";
import { swiftControls } from "./swift-controls.ios";
import { useTheme } from "./theme";
import { geometry } from "./tokens";
import { useMotion } from "./use-motion";
import { useNativeGlass } from "./use-native-glass";

const symbols: Partial<Record<IconName, ImageProps["systemName"]>> = {
	more: "ellipsis",
	arrowLeft: "chevron.left",
	plus: "plus",
	edit: "pencil",
	archive: "archivebox",
	trash: "trash",
	copy: "doc.on.doc",
	image: "photo",
	download: "folder",
	barChart: "chart.bar",
	reply: "arrowshape.turn.up.left",
	check: "checkmark",
	users: "person.2",
	close: "xmark",
	clock: "clock",
	stop: "stop",
	arrowRight: "arrow.right",
	equipment: "bag",
};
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
		ui: { Host, Menu, Image, Button, Section },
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
				<Menu
					label={image}
					modifiers={[
						m.menuStyle("button"),
						m.menuIndicator("hidden"),
						...modifiers,
					]}
				>
					{groups
						.filter((group) => group.items.length > 0)
						.map((group) => (
							<Section key={group.id} title={group.label}>
								{group.items.map((item) => (
									<Button
										key={item.id}
										label={item.label}
										systemImage={item.icon ? symbols[item.icon] : undefined}
										role={item.tone === "danger" ? "destructive" : undefined}
										modifiers={[m.disabled(Boolean(item.isDisabled))]}
										onPress={(): void => {
											invokeMenuAction(
												groups,
												`${group.id}:${item.id}`,
												isDisabled,
											);
										}}
									/>
								))}
							</Section>
						))}
				</Menu>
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
