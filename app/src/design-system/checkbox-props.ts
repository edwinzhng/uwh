export type CheckboxProps = {
	label: string;
	checked: boolean;
	onChange: (value: boolean) => void;
	isDisabled?: boolean;
	compact?: boolean;
	focusKey?: string;
	radioGroup?: string;
};
