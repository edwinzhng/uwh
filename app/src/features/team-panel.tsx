import { type ReactElement, useState } from "react";
import { useApp, useAppStatus } from "../demo/app-state";
import {
	ActionMenu,
	Button,
	LineupDialog,
	PoolBoardColumns,
	PoolBoardGroup,
	PoolBoardSection,
	SectionHeading,
	SegmentedControl,
	Stack,
	Surface,
	Text,
} from "../design-system";
import {
	canCoach,
	eventAttendees,
	lineupNeedsReview,
} from "../domain/app-rules";
import type { ClubEvent } from "../domain/app-types";
import {
	canCreateEventLineup,
	lineupParts,
	practiceLineupPart,
	supportsLineup,
} from "../domain/event-lineups";
import {
	lineupVisibleGroups,
	lineupVisibleSides,
} from "../domain/lineup-visible-sides";
import { formatTeams } from "../domain/player-coaching";
import * as Clipboard from "../platform/clipboard";
import { LineupEditor } from "./lineup-editor";
import { TeamLineupPreview } from "./team-lineup-preview";
import { TeamOptions } from "./team-options";
import { TeamPool } from "./team-pool";
import { useReviewFlow } from "./use-review-flow";

type Props = { event: ClubEvent; playerPersonId?: string };

const TeamPanelContent = ({
	event,
	partId,
	playerPersonId,
}: Props & { partId?: string }): ReactElement | undefined => {
	const { data, account } = useApp();
	const { busy } = useAppStatus();
	const editable =
		canCoach(account, event.program) && !event.cancelled && !playerPersonId;
	const canGenerate = editable && canCreateEventLineup(event, partId);
	const [options, setOptions] = useState(useReviewFlow() === "teams");
	const [generated, setGenerated] = useState<number>();
	const [copyState, setCopyState] = useState<"ready" | "copied" | "failed">(
		"ready",
	);
	const plan = data.teams.find(
		(entry) =>
			entry.eventId === event.id &&
			entry.partId === partId &&
			(editable || entry.published),
	);
	if (!plan && !canCreateEventLineup(event, partId)) return undefined;
	if (!editable) {
		const visibleSides = plan ? lineupVisibleSides(plan, playerPersonId) : [];
		const groups = plan ? lineupVisibleGroups(plan, data, playerPersonId) : [];
		return (
			<Stack gap="heading">
				<SectionHeading>Lineup</SectionHeading>
				{!plan ? (
					<Text variant="small" tone="secondary">
						Lineup not published yet
					</Text>
				) : visibleSides.length === 0 ? (
					<Text variant="small" tone="secondary">
						You’re not assigned to a team.
					</Text>
				) : (
					<Stack>
						{groups.map((group) => (
							<PoolBoardSection
								key={group}
								label={
									group === "combined"
										? undefined
										: group === "adult"
											? "Adults"
											: "Youth"
								}
							>
								<PoolBoardGroup>
									<PoolBoardColumns>
										{visibleSides.map((side) => (
											<TeamPool
												key={side}
												plan={plan}
												side={side}
												group={group}
											/>
										))}
									</PoolBoardColumns>
								</PoolBoardGroup>
							</PoolBoardSection>
						))}
					</Stack>
				)}
			</Stack>
		);
	}
	const stale = plan && lineupNeedsReview(data, plan);
	const copy = async (): Promise<void> => {
		if (!plan) return;
		try {
			await Clipboard.setStringAsync(formatTeams(plan, data.members));
			setCopyState("copied");
		} catch {
			setCopyState("failed");
		}
	};
	const attending = eventAttendees(data, event.id, partId).length;
	const part = event.parts?.find((part) => part.id === partId);
	return (
		<Stack gap="heading">
			{options && canGenerate ? (
				<TeamOptions
					eventId={event.id}
					partId={partId}
					plan={plan}
					onGenerated={setGenerated}
					onClose={(): void => {
						setOptions(false);
						setCopyState("ready");
					}}
				/>
			) : undefined}
			{plan ? (
				<LineupDialog
					actions={
						<ActionMenu
							label="Team options"
							icon="more"
							isDisabled={busy}
							groups={[
								{
									id: "teams",
									items: [
										{
											id: "copy",
											label: "Copy teams",
											icon: "copy",
											isDisabled: stale,
											onSelect: (): void => {
												void copy();
											},
										},
										{
											id: "regenerate",
											label: "Rebuild lineup",
											icon: "users",
											isDisabled: !canGenerate,
											onSelect: (): void => setOptions(true),
										},
									],
								},
							]}
						/>
					}
					label="Edit lineup"
					openRequest={generated}
					preview={
						plan.published ? (
							<TeamLineupPreview plan={plan} />
						) : (
							<Text variant="small" tone="secondary">
								Draft · Only coaches can see this lineup.
							</Text>
						)
					}
				>
					{(onClose) => (
						<LineupEditor
							plan={plan}
							resetRevision={generated}
							onClose={onClose}
						/>
					)}
				</LineupDialog>
			) : (
				<Surface padding="sm">
					<SectionHeading
						action={
							<Button
								label="Set lineup"
								prefix="users"
								isDisabled={busy}
								onPress={(): void => setOptions(true)}
							/>
						}
					>
						{part?.title ?? "Lineup"}
					</SectionHeading>
					<Text variant="small" tone="secondary">
						{attending} attending
					</Text>
				</Surface>
			)}
			{copyState !== "ready" ? (
				<Text
					variant="caption"
					tone={copyState === "failed" ? "danger" : "secondary"}
				>
					{copyState === "copied"
						? "Teams copied"
						: "Couldn’t copy teams. Try again."}
				</Text>
			) : undefined}
		</Stack>
	);
};

export const TeamPanel = ({
	event,
	playerPersonId,
}: Props): ReactElement | undefined => {
	const { data } = useApp();
	const [selection, setSelection] = useState<string>();
	if (
		!supportsLineup(event) &&
		!data.teams.some((plan) => plan.eventId === event.id)
	)
		return undefined;
	const parts = lineupParts(event);
	const partId =
		parts.find((part) => part.id === selection)?.id ??
		practiceLineupPart(event, data.teams, Boolean(playerPersonId));
	return (
		<Stack gap="sm">
			{parts.length > 1 ? (
				<SegmentedControl
					label="Game"
					value={partId ?? ""}
					options={parts.map((part) => ({ value: part.id, label: part.title }))}
					onValueChange={setSelection}
				/>
			) : undefined}
			<TeamPanelContent
				key={JSON.stringify([event.id, partId])}
				event={event}
				partId={partId}
				playerPersonId={playerPersonId}
			/>
		</Stack>
	);
};
