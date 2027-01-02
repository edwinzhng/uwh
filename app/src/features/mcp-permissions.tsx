import type { ReactElement } from "react";
import { Icon, Row, Stack, Text } from "../design-system";

export const McpPermissions = ({ admin }: { admin: boolean }): ReactElement => (
	<Stack gap="xs">
		<Text variant="small" weight="semibold">
			What this app can do
		</Text>
		{[
			...(admin ? ["View inventory, schedules and headcounts"] : []),
			"Read and change club data with your permissions",
			...(admin ? ["Propose inventory batches for your review"] : []),
		].map((permission) => (
			<Row key={permission} align="start" gap="xs">
				<Icon name="check" tone="secondary" />
				<Stack grow>
					<Text variant="small">{permission}</Text>
				</Stack>
			</Row>
		))}
	</Stack>
);
