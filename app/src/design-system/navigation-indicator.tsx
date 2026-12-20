import type { ReactElement } from "react";
import type { NavigationFrameGeometry } from "./navigation-model";
import { SelectionIndicator } from "./selection-indicator";
import { useTheme } from "./theme";
import { corners, space } from "./tokens";

export const NavigationIndicator = ({
	frame,
	height,
	value,
}: {
	frame: NavigationFrameGeometry;
	height: number;
	value: string;
}): ReactElement => {
	const theme = useTheme();
	const width = Math.min(frame.width, space.lg);
	return (
		<SelectionIndicator
			frame={{
				x: frame.left + (frame.width - width) / 2,
				y: 0,
				width,
				height: Math.min(height, space.xxs),
			}}
			value={value}
			radius={corners.pill}
			color={theme.navigation.indicator}
		/>
	);
};
