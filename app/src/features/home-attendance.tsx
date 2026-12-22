import { useQuery } from "convex/react";
import { useRouter } from "expo-router";
import type { ReactElement } from "react";
import { api } from "../../convex/_generated/api";
import { useActivePerson, useApp } from "../demo/app-state";
import {
	featureIdentity,
	Stack,
	SummaryCard,
	Text,
	usePageLoading,
} from "../design-system";
import { practiceCount } from "../domain/attendance-metrics";
import { formatPoolTime, homeAttendance } from "../domain/home-attendance";
import { useCurrentSeason } from "./use-current-season";

type Totals = ReturnType<typeof homeAttendance>;

const AttendanceCard = ({
	totals,
	message,
}: {
	totals?: Totals;
	message?: string;
}): ReactElement => {
	const router = useRouter();
	const time = totals && formatPoolTime(totals.minutes);
	const count = totals && practiceCount(totals.practices);
	return (
		<SummaryCard
			titleVariant="small"
			title="This season"
			onPress={
				totals
					? (): void =>
							router.push({
								pathname: "/account",
								params: { tab: "attendance" },
							})
					: undefined
			}
			accessibilityLabel={
				totals
					? `This season, ${time} across ${count}. View attendance history`
					: undefined
			}
			variant="metric"
			icon={featureIdentity.schedule.icon}
			category={featureIdentity.schedule.category}
			compact
		>
			{totals ? (
				<Stack gap="none">
					<Text variant="number">{time}</Text>
					<Text variant="small">{count}</Text>
				</Stack>
			) : (
				<Text variant="small" tone="secondary">
					{message}
				</Text>
			)}
		</SummaryCard>
	);
};

const LiveAttendance = (args: {
	personId: string;
	seasonId: string;
	now: number;
}): ReactElement => {
	const totals = useQuery(api.attendance.home, args);
	usePageLoading(totals === undefined);
	return (
		<AttendanceCard
			totals={totals ?? undefined}
			message={
				totals === undefined ? "Loading attendance…" : "Attendance unavailable."
			}
		/>
	);
};

export const HomeAttendance = ({ now }: { now: number }): ReactElement => {
	const person = useActivePerson();
	const { data, source } = useApp();
	const season = useCurrentSeason();
	if (!season) return <AttendanceCard message="No current season." />;
	return source === "convex" ? (
		<LiveAttendance
			key={person.id}
			personId={person.id}
			seasonId={season.id}
			now={now}
		/>
	) : (
		<AttendanceCard totals={homeAttendance(data, person, season.id, now)} />
	);
};
