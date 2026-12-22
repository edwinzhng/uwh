import { geometry, practiceColors, space, type Theme } from "./tokens";

export type ProgressProps = {
	label: string;
	value: number;
	max: number;
	compact?: boolean;
};

export const progressLayout = (
	theme: Theme,
	{ value, max, compact }: ProgressProps,
): { fraction: number; height: number; track: string; fill?: string } => ({
	fraction: max > 0 ? Math.max(0, Math.min(1, value / max)) : 0,
	height: compact ? space.xxs : geometry.progress,
	track: compact ? theme.border : theme.background.secondary,
	fill: compact ? practiceColors[theme.mode].yes : undefined,
});
