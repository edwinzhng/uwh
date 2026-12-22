import type { ButtonVariant } from "./button-colors";
import type { ButtonProps } from "./button-props";
export const buttonGlassStyle = (
	variant: ButtonVariant,
	density: ButtonProps["density"],
	inToolbar: boolean,
	selected = false,
): "tinted" | "neutral" | undefined => {
	if (inToolbar || density === "inline" || density === "filter")
		return undefined;
	if (variant === "rsvp-yes" || variant === "rsvp-no")
		return selected ? "tinted" : "neutral";
	if (selected) return undefined;
	if (variant === "solid" || variant === "danger") return "tinted";
	return variant === "secondary" ? "neutral" : undefined;
};

type Segment = {
	value: string;
	label: string;
	count?: number;
	isDisabled?: boolean;
	icon?: string;
};
export const nativeSegmentIndex = (
	options: readonly Segment[],
	value: string,
	fontScale: number,
): number | undefined => {
	if (fontScale > 1.2 || options.length < 2 || options.length > 3)
		return undefined;
	const maxLabelLength = options.length === 2 ? 12 : 8;
	if (
		options.some(
			(option) =>
				option.icon ||
				option.count !== undefined ||
				option.isDisabled ||
				option.label.length > maxLabelLength,
		)
	)
		return undefined;
	const index = options.findIndex((option) => option.value === value);
	return index < 0 ? undefined : index;
};
