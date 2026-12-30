import { type ReactElement, useState } from "react";
import { Stack, Text, TextLink } from "../design-system";
import { connectionTarget } from "../domain/mcp-oauth";

export const McpConnectionDetails = ({
	redirect,
	summary,
}: {
	redirect: string;
	summary?: string;
}): ReactElement => {
	const [expanded, setExpanded] = useState(false);
	const { local, host, origin } = connectionTarget(redirect);
	return (
		<Stack gap="xs">
			{summary ? (
				<Text variant="small" tone="secondary">
					{summary}
				</Text>
			) : (
				<Text variant="small" tone="secondary">
					Only approve a request you started{" "}
					{local ? "in an app on this device" : "from "}
					{local ? undefined : (
						<Text variant="small" weight="semibold">
							{host}
						</Text>
					)}
					. Access continues until you disconnect the app.
				</Text>
			)}
			{local ? (
				<>
					<TextLink
						compact
						inline
						expanded={expanded}
						role="button"
						label={expanded ? "Hide connection details" : "Connection details"}
						onPress={(): void => setExpanded(!expanded)}
					/>
					{expanded ? (
						<Text selectable variant="small" tone="secondary">
							Callback address · {origin}
						</Text>
					) : undefined}
				</>
			) : undefined}
		</Stack>
	);
};
