import { useQuery } from "convex/react";
import { type ReactElement, useState } from "react";
import { api } from "../../convex/_generated/api";
import { useApp } from "../demo/app-state";
import {
	AttendanceChart,
	EmptyState,
	LoadingContent,
	Row,
	SectionHeading,
	Select,
	Stack,
	Surface,
	Text,
} from "../design-system";
import type { Member } from "../domain/app-types";
import { practiceCount } from "../domain/attendance-metrics";
import { attendanceSummary } from "../domain/attendance-summary";
import { formatPoolTime } from "../domain/home-attendance";
import { defaultSeasonId } from "../domain/seasons";
import { AttendanceRecords } from "./attendance-records";
import { AttendanceStandings } from "./attendance-standings";
import { useCurrentSeason } from "./use-current-season";

type Summary = ReturnType<typeof attendanceSummary>;
type ContentProps = {
	member: Member;
	seasonId: string;
	onSeason: (value: string | undefined) => void;
	summary: Summary;
	now?: number;
};
const AttendanceContent = ({
	member,
	seasonId,
	onSeason,
	summary,
	now,
}: ContentProps): ReactElement => {
	const { data } = useApp();
	return (
		<Stack gap="heading">
			<SectionHeading
				action={
					<Select
						hideLabel
						compact
						label="Season"
						value={seasonId}
						options={data.seasons.map((season) => ({
							value: season.id,
							label: season.name,
						}))}
						onValueChange={onSeason}
					/>
				}
			>
				Attendance
			</SectionHeading>
			<Surface>
				<Stack>
					{summary.total > 0 ? (
						<Row gap="md" align="start" justify="between" wrap>
							{summary.practice ? (
								<Stack gap="xxs">
									<Text variant="number">
										{formatPoolTime(summary.practice.minutes)}
									</Text>
									<Text variant="small">Practice time</Text>
									<Text variant="caption" tone="secondary">
										{practiceCount(summary.practice.practices)}
									</Text>
								</Stack>
							) : undefined}
							<Stack gap="xxs">
								<Text variant="number">
									{summary.attended === undefined
										? "N/A"
										: `${summary.attended}%`}
								</Text>
								<Text variant="small">Attended</Text>
								<Text variant="caption" tone="secondary">
									{summary.attendedCount} of {summary.total}
								</Text>
							</Stack>
							<Stack gap="xxs">
								<Text variant="number">
									{summary.onTime === undefined ? "N/A" : `${summary.onTime}%`}
								</Text>
								<Text variant="small">On time</Text>
								{summary.attendedCount > 0 &&
								summary.onTimeCount !== undefined ? (
									<Text variant="caption" tone="secondary">
										{summary.onTimeCount} of {summary.attendedCount}
									</Text>
								) : undefined}
							</Stack>
						</Row>
					) : undefined}
					{summary.recorded > 0 && summary.recorded < summary.total ? (
						<Text variant="caption" tone="secondary">
							{summary.recorded} of {summary.total} sessions recorded
						</Text>
					) : undefined}
					{summary.recorded > 0 && summary.points.length ? (
						<AttendanceChart data={summary.points} />
					) : (
						<EmptyState
							title={
								summary.total
									? "Attendance not recorded"
									: "No attendance records"
							}
						/>
					)}
					{now !== undefined && summary.practice?.practices ? (
						<AttendanceStandings
							key={seasonId}
							personId={member.id}
							seasonId={seasonId}
							now={now}
						/>
					) : undefined}
				</Stack>
			</Surface>
			{summary.records.length ? (
				<Stack gap="heading">
					<SectionHeading>Practice history</SectionHeading>
					<Surface variant="plain">
						<AttendanceRecords
							key={member.id + seasonId}
							records={summary.records}
						/>
					</Surface>
				</Stack>
			) : undefined}
		</Stack>
	);
};

const LiveAttendance = ({
	member,
	seasonId,
	onSeason,
	now,
}: {
	member: Member;
	seasonId: string;
	onSeason: (value: string | undefined) => void;
	now: number;
}): ReactElement => {
	const summary = useQuery(api.attendance.summary, {
		personId: member.id,
		seasonId,
		now,
	});
	return summary ? (
		<AttendanceContent
			member={member}
			seasonId={seasonId}
			onSeason={onSeason}
			summary={summary}
			now={now}
		/>
	) : summary === undefined ? (
		<LoadingContent />
	) : (
		<Text variant="small" tone="secondary">
			Attendance unavailable
		</Text>
	);
};
export const MemberAttendance = ({
	member,
}: {
	member: Member;
}): ReactElement => {
	const { data, source } = useApp();
	const [selected, setSelected] = useState<string>();
	const [now] = useState(Date.now);
	const current = useCurrentSeason();
	const seasonId =
		selected ?? current?.id ?? data.seasons.at(-1)?.id ?? defaultSeasonId;
	return source === "convex" ? (
		<LiveAttendance
			member={member}
			seasonId={seasonId}
			onSeason={setSelected}
			now={now}
		/>
	) : (
		<AttendanceContent
			member={member}
			seasonId={seasonId}
			onSeason={setSelected}
			summary={attendanceSummary(data, member, seasonId, now)}
		/>
	);
};
