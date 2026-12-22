import type { ReactElement } from "react";
import { ActionMenu } from "./action-menu";
import type { PersonPickerProps } from "./person-picker-props";
import { profileMenuGroups } from "./profile-menu";

export const PersonPicker = (
	props: PersonPickerProps,
): ReactElement | undefined => {
	const person = props.options.find((option) => option.id === props.value);
	if (!person) return undefined;
	const groups = profileMenuGroups(props);
	if (!groups.length) return undefined;
	return (
		<ActionMenu
			label="Account"
			accessibilityLabel={`Account. Current profile: ${person.name}`}
			avatar={person}
			groups={groups}
		/>
	);
};
