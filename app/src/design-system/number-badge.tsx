import type { ReactElement } from "react";
import { Text, View } from "react-native";
import { useTheme } from "./theme";
import { corners, font, space, typography } from "./tokens";

export const NumberBadge = ({ count }: { count: number }): ReactElement => {
	const theme = useTheme();
	return (
		<View
			style={{
				alignSelf: "center",
				alignItems: "center",
				justifyContent: "center",
				minWidth: typography.caption.lineHeight,
				paddingHorizontal: space.xxs,
				paddingVertical: space.none,
				borderRadius: corners.pill,
				backgroundColor: theme.neutral.background,
			}}
		>
			<Text
				style={{
					fontFamily: font.medium,
					fontSize: typography.caption.fontSize,
					lineHeight: typography.caption.lineHeight,
					fontVariant: ["tabular-nums"],
					color: theme.neutral.foreground,
				}}
			>
				{count}
			</Text>
		</View>
	);
};
