import { useMutation, useQuery } from "convex/react";
import { type ReactElement, useState } from "react";
import { api } from "../../convex/_generated/api";
import { useApp } from "../demo/app-state";
import {
	AuthorizationLayout,
	Button,
	Divider,
	Stack,
	Text,
} from "../design-system";
import { displayDate } from "../domain/date-display";
import {
	authorization,
	connectionTarget,
	digest,
	issuer,
	randomSecret,
	resource,
} from "../domain/mcp-oauth";
import { McpConnectionDetails } from "./mcp-connection-details";
import { McpConnectionHeading } from "./mcp-connection-heading";
import { McpPermissions } from "./mcp-permissions";
import { McpRequestReview } from "./mcp-request-review";
import { useFormTask } from "./use-form-task";

const LiveConnection = (): ReactElement => {
	const { data, account } = useApp();
	const status = useQuery(api.mcp.status);
	const authorize = useMutation(api.mcp.authorize);
	const revoke = useMutation(api.mcp.revoke);
	const decide = useMutation(api.mcp.decide);
	const keepConnected = useMutation(api.mcp.keepConnected);
	const task = useFormTask();
	const [returning, setReturning] = useState(false);
	const params = new URLSearchParams(window.location.search);
	const request = authorization(params);
	const registered = useQuery(
		api.mcp.registeredClient,
		request ? { client: request.client, redirect: request.redirect } : "skip",
	);
	const finish = (callback: string, state: string, code?: string): void => {
		const target = new URL(callback);
		target.searchParams.set("state", state);
		if (code) target.searchParams.set("code", code);
		else target.searchParams.set("error", "access_denied");
		window.location.replace(target.href);
		setReturning(true);
	};
	const submit = (action: () => Promise<void>): void => {
		void task.submit(() => undefined, action);
	};
	const identity = `${account.name} · ${data.clubName}`;
	const error = task.error ? (
		<Text variant="small" tone="danger">
			{task.error}
		</Text>
	) : undefined;
	if (returning)
		return (
			<McpConnectionHeading
				title="Returning to the app…"
				description="You can close this window if the app has opened."
			/>
		);
	if (!status || (request && registered === undefined))
		return (
			<Text align="center" tone="secondary">
				Checking connection…
			</Text>
		);
	if (params.size && (!request || !registered))
		return (
			<McpConnectionHeading
				icon="warning"
				title="Unable to verify this request"
				description="Close this window and start again from the app you want to connect."
			/>
		);
	if (request)
		return (
			<>
				<McpConnectionHeading
					title="Connect an app to UWH Club"
					description={identity}
				/>
				<McpPermissions admin={account.admin} />
				<McpConnectionDetails redirect={request.redirect} />
				{status.connected || status.paused ? (
					<Text variant="small" tone="warning">
						Approving replaces your current connection and discards any pending
						requests.
					</Text>
				) : undefined}
				{error}
				<Stack gap="sm">
					<Button
						label="Approve"
						isLoading={task.busy}
						onPress={(): void =>
							submit(async (): Promise<void> => {
								const code = randomSecret();
								await authorize({
									hash: await digest(code),
									challenge: request.challenge,
									client: request.client,
									redirect: request.redirect,
									persistent: true,
								});
								finish(request.redirect, request.state, code);
							})
						}
					/>
					<Button
						label="Cancel"
						variant="secondary"
						isDisabled={task.busy}
						onPress={(): void => finish(request.redirect, request.state)}
					/>
				</Stack>
			</>
		);
	const { grantId, until, batch, origin, paused } = status;
	if (!origin)
		return (
			<>
				<McpConnectionHeading title="Connect an app" description={identity} />
				<Stack gap="xs">
					<Text variant="small">
						Add this MCP server in your app’s connector settings, then sign in
						with UWH Club.
					</Text>
					<Text variant="small" weight="semibold" selectable>
						{resource}
					</Text>
				</Stack>
			</>
		);
	const { local, host } = connectionTarget(origin);
	const appName = local ? "Local app" : host;
	return (
		<>
			<McpConnectionHeading
				icon={paused ? "warning" : batch ? "shield" : "success"}
				title={
					paused
						? "Connection paused"
						: batch
							? "Review request"
							: "App connected"
				}
				description={identity}
			/>
			{!paused && !batch ? <McpPermissions admin={account.admin} /> : undefined}
			<McpConnectionDetails
				redirect={origin}
				summary={
					paused
						? `${appName} · Your permissions changed. Reconnect from the app to review access.`
						: batch
							? `Request from ${local ? "a local app" : host}`
							: until !== undefined
								? `${appName} · Access ends ${displayDate(until, data.timeZone)}. Keep the app connected to remove the time limit.`
								: `${appName} · No expiration date. Disconnect at any time.`
				}
			/>
			{batch ? (
				<>
					<Divider />
					<McpRequestReview
						batch={batch}
						busy={task.busy}
						onDecide={(approve): void =>
							submit(async (): Promise<void> => {
								await decide({ id: batch._id, approve });
							})
						}
					/>
				</>
			) : undefined}
			{error}
			<Stack gap="sm">
				{!batch && grantId && until !== undefined ? (
					<Button
						label="Keep connected"
						isDisabled={task.busy}
						onPress={(): void =>
							submit(async (): Promise<void> => {
								await keepConnected({ grantId });
							})
						}
					/>
				) : undefined}
				<Button
					label="Disconnect"
					variant="secondary"
					isDisabled={task.busy}
					onPress={(): void =>
						submit(async (): Promise<void> => {
							await revoke({});
						})
					}
				/>
			</Stack>
		</>
	);
};

export const McpConnectScreen = (): ReactElement => {
	const { source } = useApp();
	return (
		<AuthorizationLayout>
			{source === "convex" &&
			typeof window !== "undefined" &&
			window.location?.origin === issuer &&
			window.self === window.top ? (
				<LiveConnection />
			) : (
				<McpConnectionHeading
					title="Open UWH Club on the web"
					description="Sign in at app.calgaryuwh.com to manage your connected app."
				/>
			)}
		</AuthorizationLayout>
	);
};
