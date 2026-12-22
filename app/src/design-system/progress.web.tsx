import type { ReactElement } from "react";
import { type ProgressProps, progressLayout } from "./progress-layout";
import { useTheme } from "./theme";
import { corners, motion, progressColors } from "./tokens";
import { useMotion } from "./use-motion";

export const Progress = (props: ProgressProps): ReactElement => {
	const { label, value, max } = props;
	const { fraction, height, track, fill } = progressLayout(useTheme(), props);
	const animate = useMotion();
	return (
		<div
			role="progressbar"
			aria-label={label}
			aria-valuemin={0}
			aria-valuemax={max}
			aria-valuenow={value}
			style={{
				height,
				background: track,
				borderRadius: corners.pill,
				overflow: "hidden",
			}}
		>
			<div
				style={{
					height: "100%",
					borderRadius: "inherit",
					background:
						fill ?? `linear-gradient(90deg, ${progressColors.join(",")})`,
					transform: `scaleX(${fraction})`,
					transformOrigin: "left center",
					transitionProperty: "transform",
					transitionDuration: `${animate ? motion.duration.slow : motion.duration.instant}ms`,
					transitionTimingFunction: `cubic-bezier(${motion.easing.out.join(",")})`,
				}}
			/>
		</div>
	);
};
