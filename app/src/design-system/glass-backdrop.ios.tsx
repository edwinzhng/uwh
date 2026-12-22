import type { ReactElement } from "react";
import { StyleSheet, View } from "react-native";
import type { GlassBackdropProps } from "./glass-backdrop-props";
import { useTheme } from "./theme";
import { useNativeGlass } from "./use-native-glass";

export const GlassBackdrop = ({
	material,
	radius,
	uniform,
}: GlassBackdropProps): ReactElement => {
	const theme = useTheme();
	const Glass = useNativeGlass();
	if (uniform) return <View pointerEvents="none" />;
	const style = [StyleSheet.absoluteFill, { borderRadius: radius }];
	if (material === "floating" && Glass)
		return (
			<Glass
				pointerEvents="none"
				glassEffectStyle="regular"
				colorScheme={theme.mode}
				style={style}
			/>
		);
	return (
		<View
			pointerEvents="none"
			style={[
				style,
				{
					backgroundColor:
						material === "selection"
							? theme.background.primary
							: theme.background.secondary,
				},
			]}
		/>
	);
};
