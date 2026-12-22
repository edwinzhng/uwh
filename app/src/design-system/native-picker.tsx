import { type ReactElement, useState } from "react";
import { View } from "react-native";
import { Button } from "./button";
import { ContextTrigger } from "./context-trigger";
import { Dialog } from "./dialog";
import { Field } from "./field";
import { matchesQuery } from "./matches-query";
import { needsPickerSearch } from "./picker-menu";
import type { PickerProps } from "./picker-props";
import { PickerTrigger } from "./picker-trigger";
import { PopupRow } from "./popup-row";
import { Stack } from "./stack";
import { Text } from "./text";

export const NativePicker = <T extends string>({
	appearance = "field",
	label,
	value,
	options,
	onValueChange,
	placeholder = "Select…",
	isDisabled,
	searchable = false,
	hideLabel = false,
	compact = false,
	listFooter,
}: PickerProps<T> & { searchable?: boolean }): ReactElement => {
	const filterable = searchable || needsPickerSearch(options.length);
	const [open, setOpen] = useState(false);
	const [query, setQuery] = useState("");
	const selected = options.find((option) => option.value === value);
	const Trigger = appearance === "context" ? ContextTrigger : PickerTrigger;
	const visible = options.filter(
		(option) => !filterable || matchesQuery(option.label, query),
	);
	const changeOpen = (next: boolean): void => {
		setOpen(next);
		setQuery("");
	};
	return (
		<Stack gap="xs">
			{!hideLabel ? (
				<Text variant="caption" tone="secondary">
					{label}
				</Text>
			) : undefined}
			<Trigger
				label={label}
				compact={compact}
				value={selected?.label ?? placeholder}
				person={selected?.person}
				isOpen={open}
				isDisabled={isDisabled}
				tone={selected?.tone}
				onPress={(): void => changeOpen(true)}
			/>
			<Dialog
				title={label}
				isOpen={open}
				onOpenChange={changeOpen}
				footer={false}
			>
				{filterable ? (
					<Field
						label={`Search ${label.toLowerCase()}`}
						hideLabel
						inputMode="search"
						placeholder="Search…"
						value={query}
						onValueChange={setQuery}
						focusKey={open && searchable ? label : undefined}
					/>
				) : undefined}
				{searchable && selected ? (
					<Button
						label="Clear selection"
						variant="ghost"
						onPress={(): void => {
							onValueChange(undefined);
							changeOpen(false);
						}}
					/>
				) : undefined}
				<View accessibilityRole="radiogroup" accessibilityLabel={label}>
					{visible.map((option) => (
						<PopupRow
							key={option.value}
							label={option.label}
							icon={option.icon}
							person={option.person}
							isSelected={value === option.value}
							isDisabled={option.isDisabled}
							tone={option.tone}
							onSelect={(): void => {
								if (!option.isDisabled) {
									onValueChange(option.value);
									changeOpen(false);
								}
							}}
						/>
					))}
					{visible.length === 0 ? (
						<Text variant="small" tone="secondary">
							{filterable ? "No results" : "No options"}
						</Text>
					) : undefined}
				</View>
				{listFooter}
			</Dialog>
		</Stack>
	);
};
