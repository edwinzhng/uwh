import type { ReactElement } from "react";
import { StyleSheet, View } from "react-native";
import type { NativeDropdownProps } from "./native-dropdown-props";
import { swiftControls } from "./swift-controls.ios";
import { SwiftMenu } from "./swift-menu.ios";
import { useTheme } from "./theme";

const controls = swiftControls;
export const NativeDropdown =
	controls &&
	(({ label, groups, children }: NativeDropdownProps): ReactElement => {
		const theme = useTheme();
		const {
			ui: { Host, Rectangle },
			modifiers: m,
		} = controls;
		return (
			<View style={{ alignSelf: "flex-start", maxWidth: "100%" }}>
				<View pointerEvents="none" accessibilityElementsHidden>
					{children}
				</View>
				<Host
					style={StyleSheet.absoluteFill}
					colorScheme={theme.mode}
					ignoreSafeArea="all"
				>
					<SwiftMenu
						label={label}
						groups={groups}
						trigger={
							<Rectangle
								modifiers={[
									m.foregroundStyle("transparent"),
									m.contentShape(m.shapes.rectangle()),
									m.accessibilityLabel(label),
								]}
							/>
						}
					/>
				</Host>
			</View>
		);
	});
