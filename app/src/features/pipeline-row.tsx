import type { ReactElement } from "react";
import {
	Badge,
	Checkbox,
	DatePicker,
	List,
	Row,
	Stack,
	Text,
} from "../design-system";
import { formatDate } from "../domain/app-rules";
import {
	type PipelineCheck,
	type PipelineRow,
	pipelineCheckLabels,
	pipelineTrialDays,
	pipelineVisibleChecks,
} from "../domain/pipeline";

export const PipelineChecklistRow = ({
	row,
	busy,
	onCheck,
	onTrialStart,
}: {
	row: PipelineRow;
	busy: boolean;
	onCheck: (check: PipelineCheck, value: boolean) => void;
	onTrialStart: (trialStart: string) => void;
}): ReactElement => (
	<Stack gap="xs">
		<Row justify="between" wrap>
			<Row gap="xs" wrap>
				<Text variant="label">{row.name}</Text>
				{row.guest ? <Badge compact label="Guest" /> : undefined}
				{row.quiet ? <Badge compact label="Quiet" /> : undefined}
			</Row>
			<Text variant="caption" tone="secondary">
				{formatDate(row.lastActivity)}
			</Text>
		</Row>
		<List>
			<Row wrap gap="xs">
				{pipelineVisibleChecks(row.guest).map((check) => (
					<Checkbox
						key={check}
						compact
						label={pipelineCheckLabels[check]}
						checked={check === "member" ? row.done : row[check]}
						isDisabled={
							busy ||
							check === "member" ||
							(check === "trialing" && !row.contacted)
						}
						onChange={(value): void => onCheck(check, value)}
					/>
				))}
			</Row>
		</List>
		{row.trialing && !row.done ? (
			<Row wrap gap="xs">
				<Text variant="caption" tone="secondary">
					{`Day ${row.trialDay ?? 1} of ${pipelineTrialDays}`}
				</Text>
				<DatePicker
					label="Trial start"
					value={row.trialStart}
					isDisabled={busy}
					onValueChange={(value): void => {
						if (value) onTrialStart(value);
					}}
				/>
			</Row>
		) : undefined}
	</Stack>
);
