import { type ReactElement, useState } from "react";
import { Button, Dialog, IconButton, ListItem, Stack } from "../design-system";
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
}): ReactElement => {
	const [open, setOpen] = useState(false);
	return (
		<>
			<ListItem
				title={member.name}
				avatar={member.name}
				avatarId={member.id}
				trailing={
					<IconButton
						label={`Actions for ${member.name}`}
						icon="more"
						isDisabled={disabled}
						onPress={(): void => setOpen(true)}
					/>
				}
			/>
			<Dialog
				title={member.name}
				isOpen={open}
				onOpenChange={setOpen}
				footer={false}
			>
				<Stack>
					{attendanceBoardSections
						.filter((target) => target !== section)
						.map((target) => (
							<Button
								key={target}
								label={`Move to ${attendanceBoardLabels[target]}`}
								variant="secondary"
								isDisabled={disabled}
								onPress={(): void => {
									setOpen(false);
									onMove(target);
								}}
							/>
						))}
				</Stack>
			</Dialog>
		</>
	);
};
