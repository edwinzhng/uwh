import type { ReactElement } from "react";
import type { Doc } from "../../convex/_generated/dataModel";
import { Button, Stack, Text } from "../design-system";
import type { Equipment } from "../domain/app-types";
import { McpOperationReview } from "./mcp-operation-review";

const describe = (item: Equipment): string =>
	[item.name, item.size, item.condition, `× ${item.quantity ?? 1}`]
		.filter(Boolean)
		.join(" · ");

export const McpRequestReview = ({
	batch,
	busy,
	onDecide,
}: {
	batch: Doc<"mcpBatches">;
	busy: boolean;
	onDecide: (approve: boolean) => void;
}): ReactElement => (
	<Stack>
		{batch.operation ? (
			<McpOperationReview operation={batch.operation} />
		) : (
			<Text weight="semibold">Review inventory changes</Text>
		)}
		{batch.changes.map(({ before, after }) => (
			<Stack gap="xs" key={after.id}>
				<Text tone="secondary">{before ? describe(before) : "New item"}</Text>
				<Text weight="semibold">{describe(after)}</Text>
			</Stack>
		))}
		<Stack gap="sm">
			<Button
				label={batch.operation?.read ? "Share data" : "Apply changes"}
				isDisabled={busy}
				onPress={(): void => onDecide(true)}
			/>
			<Button
				label="Reject"
				variant="secondary"
				isDisabled={busy}
				onPress={(): void => onDecide(false)}
			/>
		</Stack>
	</Stack>
);
