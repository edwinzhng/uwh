import type { ReactElement } from "react";
import Svg, { Circle } from "react-native-svg";
import { useTheme } from "./theme";
import { geometry } from "./tokens";

const fills = { empty: 0, partial: 0.45, full: 0.82 } as const;

export const StatusRing = ({
	fill,
	tone = "secondary",
}: {
	fill: keyof typeof fills;
	tone?: "secondary" | "pending" | "warning" | "success";
}): ReactElement => {
	const theme = useTheme();
	const size = geometry.iconSmall;
	const stroke = 1.5;
	const radius = (size - stroke) / 2;
	const circumference = 2 * Math.PI * radius;
	const color =
		tone === "secondary" ? theme.text.secondary : theme[tone].foreground;
	return (
		<Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden>
			<Circle
				cx={size / 2}
				cy={size / 2}
				r={radius}
				stroke={color}
				strokeWidth={stroke}
				fill="none"
				opacity={0.35}
			/>
			{fills[fill] ? (
				<Circle
					cx={size / 2}
					cy={size / 2}
					r={radius}
					stroke={color}
					strokeWidth={stroke}
					fill="none"
					strokeDasharray={`${circumference * fills[fill]} ${circumference}`}
					strokeLinecap="round"
					transform={`rotate(-90 ${size / 2} ${size / 2})`}
				/>
			) : undefined}
		</Svg>
	);
};
