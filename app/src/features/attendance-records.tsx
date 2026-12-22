import { useRouter } from "expo-router";
import { type ReactElement, useState } from "react";
import { Badge, InfiniteScroll, List, ListItem, Stack } from "../design-system";
import { formatDate } from "../domain/app-rules";
import type { attendanceSummary } from "../domain/attendance-summary";
import { formatPoolTime } from "../domain/home-attendance";

const historyDescription = (date: string, minutes?: number): string => {
	const day = formatDate(date);
	if (minutes === undefined) return day;
	const duration = minutes < 60 ? `${minutes}m` : formatPoolTime(minutes);
	return `${day} · ${duration}`;
};

export const AttendanceRecords = ({
	records,
}: {
	records: ReturnType<typeof attendanceSummary>["records"];
}): ReactElement => {
	const router = useRouter();
	const [visibleCount, setVisibleCount] = useState(5);
	const recent = records.slice().reverse();
	const items = recent.slice(0, visibleCount);
	return (
		<Stack gap="sm">
			<List>
				{items.map((record) => (
					<ListItem
						key={record.id}
						title={record.title}
						description={historyDescription(
							record.date,
							record.practiceMinutes,
						)}
						trailing={
							<Badge
								kind={
									record.attendance === "present"
										? "success"
										: record.attendance === "late" ||
												record.attendance === "absent"
											? "warning"
											: "neutral"
								}
								label={
									record.attendance === "present"
										? "On time"
										: record.attendance === "late"
											? "Late"
											: record.attendance === "absent"
												? "Absent"
												: "Not marked"
								}
							/>
						}
						onPress={() =>
							router.push({
								pathname: "/session",
								params: { event: record.id },
							})
						}
					/>
				))}
			</List>
			<InfiniteScroll
				revision={visibleCount}
				loadMore={
					visibleCount < recent.length
						? (): void => setVisibleCount((count) => count + 10)
						: undefined
				}
			/>
		</Stack>
	);
};
