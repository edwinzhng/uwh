import type { ReactElement } from "react";
import { Stack, Text } from "../design-system";

const labels: Record<string, string> = {
	"club.respond": "RSVP to a practice",
	"club.attendance": "Record attendance",
	"club.setAccess": "Change account permissions",
	"club.publish-teams": "Publish the lineup",
	"club.send-message": "Send a message",
	"notifications.preferences": "Change notification settings",
	"notifications.settings": "Notification settings",
	"member_merges.merge": "Merge member records",
	"imports.commit": "Import records",
	"club.current": "Club information",
};
const words = (name: string): string =>
	name
		.replace(/[._-]/g, " ")
		.replace(/([a-z])([A-Z])/g, "$1 $2")
		.replace(/^./, (c) => c.toUpperCase());
const describe = (value: unknown): string => {
	if (typeof value === "boolean") return value ? "Yes" : "No";
	if (typeof value === "string") return value || "(empty)";
	return JSON.stringify(value, null, 2);
};
export const McpOperationReview = ({
	operation,
}: {
	operation: { name: string; read: boolean; input: string };
}): ReactElement => {
	const fields: Record<string, unknown> = JSON.parse(operation.input);
	return (
		<Stack>
			<Text weight="semibold">
				{operation.read ? "Share data with this agent?" : "Apply this change?"}
			</Text>
			<Text weight="semibold">
				{labels[operation.name] ?? words(operation.name)}
			</Text>
			{Object.entries(fields).map(([key, value]) => (
				<Stack gap="xs" key={key}>
					<Text variant="small" tone="secondary">
						{words(key)}
					</Text>
					<Text selectable>{describe(value)}</Text>
				</Stack>
			))}
			<Text tone="secondary">
				The connected agent receives the result. Only approve requests you
				recognize.
			</Text>
		</Stack>
	);
};
