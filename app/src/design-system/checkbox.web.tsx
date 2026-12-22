import { type ReactElement, useEffect, useRef } from "react";
import type { CheckboxProps } from "./checkbox-props";
import { interactiveRow } from "./interactive-row-layout";
import { useTheme } from "./theme";
import { font, geometry, practiceColors, space, typography } from "./tokens";

export const Checkbox = ({
	label,
	checked,
	onChange,
	isDisabled = false,
	compact = false,
	focusKey,
	radioGroup,
}: CheckboxProps): ReactElement => {
	const input = useRef<HTMLInputElement>(null);
	useEffect((): void => {
		if (focusKey) input.current?.focus();
	}, [focusKey]);
	const theme = useTheme();
	return (
		<label
			className="club-checkbox-row"
			data-disabled={isDisabled || undefined}
			style={{
				boxSizing: "border-box",
				display: "flex",
				alignItems: "center",
				gap: space.xs,
				minHeight: interactiveRow.minHeight,
				minWidth: geometry.touch,
				padding: compact
					? `${space.xxs}px 0`
					: `${interactiveRow.paddingVertical}px ${interactiveRow.paddingHorizontal}px`,
				marginInline: 0,
				borderRadius: interactiveRow.borderRadius,
				color: theme.text.primary,
				fontFamily: font[typography.small.family],
				fontSize: typography.small.fontSize,
				lineHeight: `${typography.small.lineHeight}px`,
				opacity: isDisabled ? geometry.disabledOpacity : 1,
				cursor: isDisabled ? "default" : "pointer",
			}}
		>
			<input
				ref={input}
				disabled={isDisabled}
				type={radioGroup ? "radio" : "checkbox"}
				name={radioGroup}
				checked={checked}
				onChange={(event): void => onChange(event.currentTarget.checked)}
				style={{
					width: geometry.iconSmall,
					height: geometry.iconSmall,
					margin: 0,
					flexShrink: 0,
					accentColor: practiceColors[theme.mode].yes,
					outlineColor: theme.focus,
					outlineOffset: geometry.focus,
					cursor: isDisabled ? "default" : "pointer",
				}}
			/>
			<span>{label}</span>
		</label>
	);
};
