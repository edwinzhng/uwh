import type { ReactElement } from "react";
import { Text, View } from "react-native";
import { useTheme } from "./theme";
import { corners, font, practiceColors, space, typography } from "./tokens";

export const UnreadCount = ({ count }: { count: number }): ReactElement => {
	const theme = useTheme();
	return (
		<View
			testID="club-unread-count"
			aria-hidden
			style={{
				alignSelf: "flex-end",
				alignItems: "center",
				justifyContent: "center",
				minWidth: typography.navigation.lineHeight + space.xs,
				minHeight: typography.navigation.lineHeight,
				paddingHorizontal: space.xxs,
				paddingVertical: space.half,
				borderRadius: corners.pill,
				flexShrink: 0,
				backgroundColor: practiceColors[theme.mode].yes,
			}}
		>
			<Text
				style={{
					fontFamily: font.semibold,
					fontSize: typography.navigation.fontSize,
					lineHeight: typography.navigation.lineHeight,
					includeFontPadding: false,
					textAlign: "center",
					fontVariant: ["tabular-nums"],
					color: practiceColors[theme.mode].onSelected,
				}}
			>
				{count >= 100 ? "99+" : count}
			</Text>
		</View>
	);
};
