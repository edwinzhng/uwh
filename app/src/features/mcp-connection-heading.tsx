import type { ReactElement } from "react";
import { Icon, type IconName, Row, Stack, Text } from "../design-system";

export const McpConnectionHeading = ({
	icon = "link",
	title,
	description,
}: {
	icon?: IconName;
	title: string;
	description: string;
}): ReactElement => (
	<Stack gap="xs">
		<Row justify="center">
			<Icon
				name={icon}
				size="feature"
				tone={icon === "success" ? "success" : "secondary"}
			/>
		</Row>
		<Text variant="h4" headingLevel={1} weight="semibold" align="center">
			{title}
		</Text>
		<Text variant="small" tone="secondary" align="center">
			{description}
		</Text>
	</Stack>
);
