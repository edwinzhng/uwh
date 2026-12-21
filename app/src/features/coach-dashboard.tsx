import { useRouter } from "expo-router";
import type { ReactElement } from "react";
import {
	Button,
	featureIdentity,
	List,
	ListItem,
	RoleScope,
	Row,
	SectionHeading,
	Stack,
	Surface,
} from "../design-system";

export const CoachTools = (): ReactElement => {
	const router = useRouter();
	return (
		<Stack gap="md">
			<Stack gap="heading">
				<SectionHeading icon="trophy">Coaching tools</SectionHeading>
				<Surface density="compact">
					<RoleScope>
						<List separators="leading">
							<ListItem
								title="Fitness tests"
								icon={featureIdentity.fitness.icon}
								onPress={(): void => router.push("/fitness")}
							/>
							<ListItem
								title="Coaching hours"
								icon="clock"
								onPress={(): void => router.push("/coaching-hours")}
							/>
							<ListItem
								title="Attendance"
								icon="attendance"
								onPress={(): void => router.push("/attendance-report")}
							/>
						</List>
					</RoleScope>
				</Surface>
			</Stack>
			<Row justify="end">
				<Button
					label="All club tools"
					variant="ghost"
					onPress={(): void => router.navigate("/club")}
				/>
			</Row>
		</Stack>
	);
};
