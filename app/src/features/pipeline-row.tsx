import type { ReactElement } from "react";
import {
	Badge,
	ListItem,
	Row,
	StatusRing,
	StepDots,
	Text,
} from "../design-system";
import { formatDate } from "../domain/app-rules";
import {
	type PipelineRow,
	pipelineCheckLabels,
	pipelineChecks,
	pipelineTrialDays,
} from "../domain/pipeline";

const ringFill = {
	contacted: "empty",
	trialing: "partial",
	signing: "full",
	quiet: "empty",
	archived: "empty",
} as const;

export const PipelineChecklistRow = ({
	row,
	onOpen,
}: {
	row: PipelineRow;
	onOpen: () => void;
}): ReactElement => (
	<ListItem
		density="compact"
		flush
		showChevron={false}
		title={row.name}
		titleLines={1}
		leading={
			<StatusRing
				fill={ringFill[row.stage]}
				tone={
					row.stage === "trialing"
						? "pending"
						: row.stage === "signing"
							? "warning"
							: "secondary"
				}
			/>
		}
		titleAccessory={
			row.trialing && row.trialDay && row.trialDay <= pipelineTrialDays ? (
				<Badge compact label={`Day ${row.trialDay}/${pipelineTrialDays}`} />
			) : undefined
		}
		trailing={
			<Row gap="xs">
				<StepDots
					steps={pipelineChecks.map((check) => ({
						id: check,
						label: pipelineCheckLabels[check],
						done: row[check],
					}))}
				/>
				<Text variant="caption" tone="secondary">
					{formatDate(row.lastActivity)}
				</Text>
			</Row>
		}
		onPress={onOpen}
	/>
);
