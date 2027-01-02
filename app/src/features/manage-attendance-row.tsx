import type { ReactElement } from "react";
import { ActionMenu, ListItem } from "../design-system";
import type { Member } from "../domain/app-types";
import {
	type AttendanceBoardSection,
	attendanceBoardLabels,
	attendanceBoardSections,
} from "../domain/attendance-board";

export const ManageAttendanceRow = ({
	member,
	section,
	disabled,
	onMove,
}: {
	member: Member;
	section: AttendanceBoardSection;
	disabled: boolean;
	onMove: (section: AttendanceBoardSection) => void;
}): ReactElement => (
	<ListItem
		title={member.name}
		avatar={member.name}
		avatarId={member.id}
		trailing={
			<ActionMenu
				label={member.name}
				accessibilityLabel={`Actions for ${member.name}`}
				icon="more"
				isDisabled={disabled}
				groups={[
					{
						id: "move",
						items: attendanceBoardSections
							.filter((target) => target !== section)
							.map((target) => ({
								id: target,
								label: `Move to ${attendanceBoardLabels[target]}`,
								onSelect: (): void => onMove(target),
							})),
					},
				]}
			/>
		}
	/>
);
