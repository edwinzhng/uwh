import type { ReactElement } from "react";
import { View } from "react-native";
import { Icon } from "./icon";
import { useTheme } from "./theme";
import { geometry, practiceColors, radius, space } from "./tokens";

export const ChoiceMark = ({
	checked,
	kind = "check",
	active = false,
}: {
	checked: boolean;
	kind?: "person" | "check" | "radio";
	active?: boolean;
}): ReactElement => {
	const theme = useTheme();
	const colors = practiceColors[theme.mode];
	const size = kind === "person" ? geometry.icon : geometry.iconSmall;
	return (
		<View
			aria-hidden
			pointerEvents="none"
			style={{
				width: size,
				height: size,
				flexShrink: 0,
				alignItems: "center",
				justifyContent: "center",
				borderRadius: kind === "check" ? radius.xs : radius.round,
				borderWidth: geometry.border,
				borderColor: checked
					? colors.yes
					: active
						? theme.text.primary
						: theme.controlBorder,
				backgroundColor: checked ? colors.yes : "transparent",
			}}
		>
			{checked ? (
				kind === "radio" ? (
					<View
						style={{
							width: space.xs,
							height: space.xs,
							borderRadius: radius.round,
							backgroundColor: colors.onSelected,
						}}
					/>
				) : (
					<Icon name="check" size="sm" color={colors.onSelected} />
				)
			) : undefined}
		</View>
	);
};
