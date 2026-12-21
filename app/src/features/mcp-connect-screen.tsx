import { useMutation, useQuery } from "convex/react";
import type { ReactElement } from "react";
import { api } from "../../convex/_generated/api";
import { useApp } from "../demo/app-state";
import { Button, Row, Stack, Text } from "../design-system";
import type { Equipment } from "../domain/app-types";
import {
	authorization,
	digest,
	issuer,
	mcpLimits,
	randomSecret,
} from "../domain/mcp-oauth";
import { ClubShell } from "./club-shell";
import { McpOperationReview } from "./mcp-operation-review";
import { useFormTask } from "./use-form-task";

const describe = (item: Equipment): string =>
	[item.name, item.size, item.condition, `× ${item.quantity ?? 1}`]
		.filter(Boolean)
		.join(" · ");
const LiveConnection = (): ReactElement => {
	const { data, account } = useApp();
	const status = useQuery(api.mcp.status);
	const authorize = useMutation(api.mcp.authorize);
	const revoke = useMutation(api.mcp.revoke);
	const decide = useMutation(api.mcp.decide);
	const task = useFormTask();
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
	};
	const submit = (action: () => Promise<void>): void => {
		void task.submit(() => undefined, action);
	};
	const batch = status?.batch;
	if (!status || (request && registered === undefined))
		return <Text>Checking connection…</Text>;
	if (params.size && (!request || !registered))
		return (
			<Text>Invalid connection request. Start again from your agent.</Text>
		);
	return (
		<Stack>
			<Text weight="semibold">
				{data.clubName} · {account.name}
			</Text>
			{request ? (
				<Stack>
					<Text>
						Connect {new URL(request.redirect).origin} to your UWH Club account
						for {mcpLimits.grantDays} days?
					</Text>
					<Text>
						This agent can request data and actions with your permissions.
						Review each request here before sharing data or making changes.
					</Text>
					{account.admin ? (
						<Text>
							This agent can also read inventory, schedules and attendance
							totals without further approval.
						</Text>
					) : undefined}
					{status.connected ? (
						<Text>
							Connecting again replaces the current connection and discards
							pending changes.
						</Text>
					) : undefined}
					<Row>
						<Button
							label="Cancel"
							variant="secondary"
							isDisabled={task.busy}
							onPress={() => finish(request.redirect, request.state)}
						/>
						<Button
							label="Connect agent"
							isLoading={task.busy}
							onPress={() =>
								submit(async () => {
									const code = randomSecret();
									await authorize({
										hash: await digest(code),
										challenge: request.challenge,
										client: request.client,
										redirect: request.redirect,
									});
									finish(request.redirect, request.state, code);
								})
							}
						/>
					</Row>
				</Stack>
			) : (
				<>
					{status.origin ? (
						<Text>Connected to {status.origin}</Text>
					) : undefined}
					{batch ? (
						<Stack>
							{batch.operation ? (
								<McpOperationReview operation={batch.operation} />
							) : (
								<Text weight="semibold">Review inventory changes</Text>
							)}
							{batch.changes.map(({ before, after }) => (
								<Stack gap="xs" key={after.id}>
									<Text tone="secondary">
										{before ? describe(before) : "New item"}
									</Text>
									<Text weight="semibold">{describe(after)}</Text>
								</Stack>
							))}
							<Row>
								{[false, true].map((approve) => (
									<Button
										key={String(approve)}
										label={
											approve
												? batch.operation?.read
													? "Share data"
													: "Apply changes"
												: "Reject"
										}
										variant={approve ? "solid" : "secondary"}
										isDisabled={task.busy}
										onPress={() =>
											submit(async () => {
												await decide({ id: batch._id, approve });
											})
										}
									/>
								))}
							</Row>
						</Stack>
					) : (
						<Text>
							{status.connected
								? "No requests pending."
								: "To connect, start from your agent’s connector settings."}
						</Text>
					)}
					{status.connected ? (
						<Button
							label="Disconnect agent"
							variant="secondary"
							isDisabled={task.busy}
							onPress={() =>
								submit(async () => {
									await revoke({});
								})
							}
						/>
					) : undefined}
				</>
			)}
			{task.error ? <Text tone="danger">{task.error}</Text> : undefined}
		</Stack>
	);
};
export const McpConnectScreen = (): ReactElement => {
	const { source } = useApp();
	return (
		<ClubShell title="Connected agent">
			{source === "convex" &&
			typeof window !== "undefined" &&
			window.location?.origin === issuer &&
			window.self === window.top ? (
				<LiveConnection />
			) : (
				<Text>Open UWH Club on the web with your club account.</Text>
			)}
		</ClubShell>
	);
};
