import { type ReactElement, type ReactNode, useEffect, useState } from "react";
import { View } from "react-native";
import { Button } from "./button";
import { Dialog } from "./dialog";
import { RoleTabMarker } from "./role-tab-marker";
import { Row } from "./row";
import { SectionHeading } from "./section-heading";

export const LineupDialog = ({
	children,
	label,
	openRequest,
	preview,
	actions,
}: {
	children: (onClose: () => void) => ReactNode;
	actions?: ReactNode;
	preview?: ReactNode;
	label: string;
	openRequest?: number;
}): ReactElement => {
	const [open, setOpen] = useState(openRequest !== undefined);
	useEffect((): void => {
		if (openRequest !== undefined) setOpen(true);
	}, [openRequest]);
	return (
		<>
			<SectionHeading
				badge={<RoleTabMarker tone="coach" treatment="dot" />}
				action={
					<Row>
						{actions}
						<Button
							label={label}
							prefix="edit"
							variant="solid"
							onPress={(): void => setOpen(true)}
						/>
					</Row>
				}
			>
				Lineup
			</SectionHeading>
			{preview}
			<Dialog
				isOpen={open}
				onOpenChange={setOpen}
				title="Lineup"
				intent="lineup"
				hideHeader
				scrollable={false}
			>
				<View style={{ flex: 1 }}>{children((): void => setOpen(false))}</View>
			</Dialog>
		</>
	);
};
