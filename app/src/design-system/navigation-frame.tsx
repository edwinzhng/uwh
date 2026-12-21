import type { ReactElement, ReactNode } from "react";
import { useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BottomNavigation } from "./bottom-navigation";
import { nativeTabsAvailable } from "./native-navigation";
import type { NavigationItem } from "./navigation-control";
import { geometry, layer, space } from "./tokens";
import { useKeyboardVisible } from "./use-keyboard-visible";

export const NavigationFrame = ({
	children,
	navigation,
	routeKey,
	hidden = false,
}: {
	children: ReactNode;
	navigation: NavigationItem[];
	routeKey: string;
	hidden?: boolean;
}): ReactElement => {
	const { width } = useWindowDimensions();
	const insets = useSafeAreaInsets();
	const keyboard = useKeyboardVisible();

	return (
		<View style={{ flex: 1 }}>
			{children}
			{!nativeTabsAvailable() &&
			!hidden &&
			!keyboard &&
			width < geometry.wide ? (
				<View
					style={{
						position: "absolute",
						left: space.sm + insets.left,
						right: space.sm + insets.right,
						bottom: Math.max(space.xs, insets.bottom),
						zIndex: layer.sticky,
					}}
				>
					<BottomNavigation navigation={navigation} routeKey={routeKey} />
				</View>
			) : undefined}
		</View>
	);
};
