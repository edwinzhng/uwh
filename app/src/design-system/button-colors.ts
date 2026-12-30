import { practiceColors, type Theme } from "./tokens";
export type ButtonVariant =
	| "solid"
	| "secondary"
	| "ghost"
	| "selection"
	| "rsvp-yes"
	| "rsvp-no"
	| "danger"
	| "danger-text";
export type ButtonInteraction = "rest" | "hover" | "pressed" | "disabled";
export const buttonColors = (
	theme: Theme,
	variant: ButtonVariant,
	interaction: ButtonInteraction,
	selected = false,
): { background: string; foreground: string; border: string } => {
	if (variant === "rsvp-yes" || variant === "rsvp-no") {
		const colors = practiceColors[theme.mode];
		const fill = variant === "rsvp-yes" ? colors.yes : colors.no;
		return {
			background: selected
				? fill
				: interaction === "pressed"
					? theme.background.pressed
					: interaction === "hover"
						? theme.background.hover
						: "transparent",
			foreground: selected ? colors.onSelected : theme.text.primary,
			border: selected ? fill : theme.controlBorder,
		};
	}
	if (interaction === "disabled")
		return {
			background:
				variant === "ghost" || variant === "danger-text"
					? "transparent"
					: theme.background.secondary,
			foreground: theme.text.secondary,
			border: variant === "secondary" ? theme.border : "transparent",
		};
	if (variant === "solid" || variant === "danger") {
		const colors =
			variant === "danger" ? theme.dangerAction : theme.primaryAction;
		return {
			background:
				interaction === "rest" ? colors.background : colors[interaction],
			foreground: colors.foreground,
			border:
				variant === "solid" && theme.mode === "dark"
					? theme.controlBorder
					: "transparent",
		};
	}
	return {
		background: selected
			? theme.background.selected
			: interaction === "pressed"
				? theme.background.pressed
				: interaction === "hover"
					? theme.background.hover
					: "transparent",
		foreground:
			variant === "danger-text" ? theme.danger.foreground : theme.text.primary,
		border:
			variant === "secondary" || selected
				? theme.controlBorder
				: variant === "selection"
					? theme.border
					: "transparent",
	};
};
