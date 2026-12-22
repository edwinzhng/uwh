import type { ReactElement } from "react";
import { invokeMenuAction } from "./context-menu-policy";
import type { NativeDropdownProps } from "./native-dropdown-props";
import { NativeMenuView } from "./native-menu";
import { nativeMenuActions } from "./native-menu-actions";
import { useTheme } from "./theme";

const Menu = NativeMenuView;
export const NativeDropdown =
	Menu &&
	(({ label, groups, children }: NativeDropdownProps): ReactElement => {
		const theme = useTheme();
		return (
			<Menu
				colorScheme={theme.mode}
				title={label}
				actions={nativeMenuActions(groups)}
				onPressAction={({ nativeEvent }): void => {
					invokeMenuAction(groups, nativeEvent.event);
				}}
			>
				{children}
			</Menu>
		);
	});
