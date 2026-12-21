import { type ReactElement, useEffect, useState } from "react";
import { View } from "react-native";
import { GlassPanel } from "./glass-panel";
import { NavigationControl, type NavigationItem } from "./navigation-control";
import { NavigationIndicator } from "./navigation-indicator";
import {
	navigationGeometry,
	navigationSelection,
	type PendingNavigation,
	phoneNavigationItems,
} from "./navigation-model";
import { layer } from "./tokens";

export const BottomNavigation = ({
	navigation,
	routeKey,
}: {
	navigation: NavigationItem[];
	routeKey: string;
}): ReactElement => {
	const [barSize, setBarSize] = useState({ width: 0, height: 0 });
	const [pendingSelection, setPendingSelection] = useState<PendingNavigation>();
	const phoneNavigation = phoneNavigationItems(navigation);
	const selected = navigationSelection(
		phoneNavigation,
		routeKey,
		pendingSelection,
	);
	const [hovered, setHovered] = useState<number>();
	const [pressed, setPressed] = useState<number>();
	const highlighted = pressed ?? hovered ?? selected;
	const indicator = navigationGeometry(
		barSize.width,
		phoneNavigation.length,
		highlighted,
	);
	useEffect((): void => {
		setPendingSelection((current) =>
			current?.routeKey === routeKey ? current : undefined,
		);
	}, [routeKey]);
	const selectTab = (item: NavigationItem): void => {
		setPendingSelection({ routeKey, label: item.label });
		item.onPress();
	};
	return (
		<GlassPanel padding="xxs" shape="pill" interactive>
			<View
				accessibilityRole="tablist"
				accessibilityLabel="Main navigation"
				onLayout={(event): void => {
					const { width, height } = event.nativeEvent.layout;
					setBarSize({ width, height });
				}}
				style={{ flexDirection: "row" }}
			>
				{indicator ? (
					<NavigationIndicator
						frame={indicator}
						height={barSize.height}
						value={String(highlighted)}
					/>
				) : undefined}
				{phoneNavigation.map((item, index) => (
					<View
						key={item.label}
						style={{ flex: 1, minWidth: 0, zIndex: layer.selected }}
					>
						<NavigationControl
							onHoverChange={(active): void =>
								setHovered((current) =>
									active ? index : current === index ? undefined : current,
								)
							}
							onPressChange={(active): void =>
								setPressed((current) =>
									active ? index : current === index ? undefined : current,
								)
							}
							item={{
								...item,
								selected: index === selected,
								onPress: (): void => selectTab(item),
							}}
							vertical
							glass
						/>
					</View>
				))}
			</View>
		</GlassPanel>
	);
};
