import { type ReactElement, useState } from "react";
import { View } from "react-native";
import { NativeDropdown } from "./native-dropdown";
import { NativeMenuTrigger } from "./native-menu-trigger";
import { NativePicker } from "./native-picker";
import { usePickerSizing } from "./picker-layout-context";
import { pickerMenuGroups, pickerPresentation } from "./picker-menu";
import type { PickerProps } from "./picker-props";
import { Text } from "./text";
import { space } from "./tokens";

export const Select = <T extends string>(
	props: PickerProps<T> & { searchable?: boolean },
): ReactElement => {
	const inDialog = usePickerSizing();
	const [availableWidth, setAvailableWidth] = useState<number>();
	const {
		label,
		value,
		options,
		placeholder = "Select…",
		isDisabled,
		hideLabel,
		compact,
		appearance,
		searchable = false,
	} = props;
	const presentation = pickerPresentation({
		count: options.length,
		searchable,
		hasFooter: Boolean(props.listFooter),
	});
	if (!NativeDropdown || presentation === "sheet")
		return <NativePicker {...props} />;
	const measure = inDialog && !compact && appearance !== "context";
	const selected = options.find((option) => option.value === value);
	const accessibilityLabel = `${label}, ${selected?.label ?? placeholder}`;
	const trigger = (
		<NativeMenuTrigger
			appearance={appearance}
			kind="field"
			availableWidth={availableWidth}
			label={selected?.label ?? placeholder}
			accessibilityLabel={accessibilityLabel}
			compact={compact}
			isDisabled={isDisabled}
			tone={selected?.tone}
			person={selected?.person}
		/>
	);
	return (
		<View
			onLayout={
				measure
					? (event): void => setAvailableWidth(event.nativeEvent.layout.width)
					: undefined
			}
			style={{ gap: space.xs, minWidth: 0 }}
		>
			{!hideLabel ? (
				<Text variant="caption" tone="secondary">
					{label}
				</Text>
			) : undefined}
			{isDisabled || (measure && !availableWidth) ? (
				trigger
			) : (
				<NativeDropdown
					label={accessibilityLabel}
					groups={pickerMenuGroups(props, searchable)}
				>
					{trigger}
				</NativeDropdown>
			)}
		</View>
	);
};
