import { type ReactElement, useState } from "react";
import { useWindowDimensions } from "react-native";
import { ActionTarget } from "./action-target";
import { Icon } from "./icon";
import { Text } from "./text";
import { useTheme } from "./theme";
import { corners, geometry, practiceColors, space } from "./tokens";

export const AttendeesButton = ({
	count,
	title,
	onPress,
}: {
	count?: number;
	title: string;
	onPress: () => void;
}): ReactElement => {
	const theme = useTheme();
	const [focused, setFocused] = useState(false);
	const { width, fontScale } = useWindowDimensions();
	const color = practiceColors[theme.mode].link;
	const label = count === undefined ? "Attendees" : `${count} attending`;
	return (
		<ActionTarget
			accessibilityRole="button"
			accessibilityLabel={`${label} · ${title}. View participants`}
			onPress={onPress}
			onFocus={(): void => setFocused(true)}
			onBlur={(): void => setFocused(false)}
			style={({ pressed }) => ({
				flexDirection: "row",
				alignItems: "center",
				justifyContent: "center",
				minWidth: geometry.touch,
				minHeight: geometry.touch,
				gap: space.xxs,
				opacity: pressed ? geometry.disabledOpacity : 1,
				borderRadius: corners.item,
				outlineColor: theme.focus,
				outlineWidth: focused ? geometry.focus : 0,
			})}
		>
			<Icon name="clubTab" size="sm" color={color} />
			<Text variant="small" weight="semibold" tone="success">
				{width / fontScale >= geometry.wide ? label : count}
			</Text>
			<Icon name="chevron" size="sm" color={color} />
		</ActionTarget>
	);
};
