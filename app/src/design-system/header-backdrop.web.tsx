import type { ReactElement } from "react";
import { headerBackdropInsets } from "./edge-fade";
import { useReduceTransparency } from "./material-accessibility";
import { useTheme } from "./theme";
import { space } from "./tokens";

export const HeaderBackdrop = ({
	topInset = 0,
	edge = "top",
	fadeInset = space.md,
}: {
	topInset?: number;
	edge?: "top" | "bottom";
	fadeInset?: number;
}): ReactElement => {
	const theme = useTheme();
	const opaque = useReduceTransparency();
	return (
		<div
			aria-hidden
			style={{
				position: "absolute",
				left: 0,
				right: 0,
				...headerBackdropInsets(topInset, edge),
				pointerEvents: "none",
				background: opaque
					? theme.background.primary
					: `linear-gradient(${edge === "top" ? "to bottom" : "to top"}, ${theme.background.primary}33 calc(100% - ${fadeInset}px), ${theme.background.primary}00)`,
				backdropFilter: opaque ? undefined : "blur(4px)",
				WebkitBackdropFilter: opaque ? undefined : "blur(4px)",
				maskImage: opaque
					? undefined
					: `linear-gradient(${edge === "top" ? "to bottom" : "to top"}, black calc(100% - ${fadeInset}px), transparent 100%)`,
				WebkitMaskImage: opaque
					? undefined
					: `linear-gradient(${edge === "top" ? "to bottom" : "to top"}, black calc(100% - ${fadeInset}px), transparent 100%)`,
			}}
		/>
	);
};
