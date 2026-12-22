import type { ReactElement, ReactNode } from "react";
import { View } from "react-native";
import { GlassBackdrop } from "./glass-backdrop";
import { useTheme } from "./theme";
import { geometry, space } from "./tokens";
import { useNativeGlass } from "./use-native-glass";

export const MessageComposerSurface = ({
	children,
	leading,
	trailing,
	accessory,
}: {
	children: ReactNode;
	leading?: ReactNode;
	trailing?: ReactNode;
	accessory?: ReactNode;
}): ReactElement => {
	const theme = useTheme();
	const Glass = useNativeGlass();
	return (
		<View
			style={{
				flexDirection: "row",
				alignItems: "center",
				gap: space.xxs,
				minWidth: 0,
			}}
		>
			{leading ? <View>{leading}</View> : undefined}
			<View
				style={{
					flex: 1,
					flexDirection: "row",
					alignItems: "center",
					minWidth: 0,
					backgroundColor: Glass ? "transparent" : theme.background.tertiary,
					borderRadius: geometry.touch / 2,
					minHeight: geometry.touch,
					overflow: "hidden",
				}}
			>
				{Glass ? (
					<GlassBackdrop material="floating" radius={geometry.touch / 2} />
				) : undefined}
				{children}
				{accessory ? <View>{accessory}</View> : undefined}
			</View>
			{trailing ? <View>{trailing}</View> : undefined}
		</View>
	);
};
