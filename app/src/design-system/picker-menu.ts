import type { MenuGroup, PickerProps } from "./picker-props";

export const needsPickerSearch = (count: number): boolean => count > 20;

export const pickerPresentation = ({
	count,
	searchable,
	hasFooter,
}: {
	count: number;
	searchable: boolean;
	hasFooter: boolean;
}): "menu" | "sheet" =>
	hasFooter ||
	count === 0 ||
	(searchable && count > 8) ||
	needsPickerSearch(count)
		? "sheet"
		: "menu";

export const pickerMenuGroups = <T extends string>(
	{ options, value, onValueChange, isDisabled }: PickerProps<T>,
	clearable = false,
): MenuGroup[] => [
	{
		id: "options",
		exclusive: true,
		items: options.map((option) => ({
			id: option.value,
			label: option.label,
			icon: option.icon,
			checked: option.value === value,
			isDisabled: option.isDisabled,
			onSelect: (): void => {
				if (!isDisabled && !option.isDisabled) onValueChange(option.value);
			},
		})),
	},
	...(clearable && value !== undefined
		? [
				{
					id: "reset",
					items: [
						{
							id: "clear",
							label: "Clear selection",
							icon: "close" as const,
							onSelect: (): void => {
								if (!isDisabled) onValueChange(undefined);
							},
						},
					],
				},
			]
		: []),
];
