import { type ReactElement, useEffect, useRef, useState } from "react";
import { Pressable, View } from "react-native";
import type { CheckboxProps } from "./checkbox-props";
import { ChoiceMark } from "./choice-mark";
import { interactiveRow } from "./interactive-row-layout";
import { Text } from "./text";
import { useTheme } from "./theme";
import { geometry, space } from "./tokens";

export const Checkbox = ({
	label,
	checked,
	onChange,
	isDisabled = false,
	compact = false,
	focusKey,
	radioGroup,
}: CheckboxProps): ReactElement => {
	const trigger = useRef<View>(null);
	useEffect((): void => {
		if (focusKey) trigger.current?.focus();
	}, [focusKey]);
	const theme = useTheme();
	const [hovered, setHovered] = useState(false);
	const [focused, setFocused] = useState(false);
	return (
		<Pressable
			ref={trigger}
			accessibilityRole={radioGroup ? "radio" : "checkbox"}
			accessibilityLabel={label}
			accessibilityState={{ checked, disabled: isDisabled }}
			disabled={isDisabled}
			onPress={(): void => onChange(radioGroup ? true : !checked)}
			onHoverIn={(): void => setHovered(true)}
			onHoverOut={(): void => setHovered(false)}
			onFocus={(): void => setFocused(true)}
			onBlur={(): void => setFocused(false)}
			style={({ pressed }) => ({
				flexDirection: "row",
				alignItems: "center",
				gap: space.xs,
				minHeight: interactiveRow.minHeight,
				paddingHorizontal: compact ? 0 : interactiveRow.paddingHorizontal,
				paddingVertical: compact ? space.xxs : interactiveRow.paddingVertical,
				marginHorizontal: 0,
				borderRadius: interactiveRow.borderRadius,
				opacity: isDisabled
					? geometry.disabledOpacity
					: pressed
						? geometry.pressedOpacity
						: 1,
				outlineWidth: focused ? geometry.focus : 0,
				outlineColor: theme.focus,
				outlineOffset: interactiveRow.focusOffset,
				cursor: isDisabled ? "auto" : "pointer",
			})}
		>
			<ChoiceMark
				kind={radioGroup ? "radio" : "check"}
				checked={checked}
				active={focused || hovered}
			/>
			<View style={{ flex: 1, minWidth: 0 }}>
				<Text variant="small">{label}</Text>
			</View>
		</Pressable>
	);
};
