import type { ReactElement } from "react";
import { Platform, Switch, View } from "react-native";
import type { SwitchProps } from "./switch-props";
import { useTheme } from "./theme";
import { geometry, practiceColors } from "./tokens";

export const SwitchControl = ({
	label,
	description,
	value,
	onValueChange,
	isDisabled,
}: SwitchProps): ReactElement => {
	const theme = useTheme();
	return (
		<View style={{ minHeight: geometry.touch, justifyContent: "center" }}>
			<Switch
				style={
					Platform.OS === "android" ? { minHeight: geometry.touch } : undefined
				}
				accessibilityLabel={label}
				accessibilityHint={description}
				value={value}
				disabled={isDisabled}
				trackColor={{ true: practiceColors[theme.mode].yes }}
				onValueChange={onValueChange}
			/>
		</View>
	);
};
