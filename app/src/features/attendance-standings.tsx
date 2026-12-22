import { useQuery } from "convex/react";
import { type ReactElement, useState } from "react";
import { api } from "../../convex/_generated/api";
import { Disclosure, Row, Stack, Text } from "../design-system";
import { formatPoolTime } from "../domain/home-attendance";

export const AttendanceStandings = (args: {
	personId: string;
	seasonId: string;
	now: number;
}): ReactElement => {
	const [open, setOpen] = useState(false);
	const result = useQuery(api.attendance.competition, open ? args : "skip");
	return (
		<Disclosure title="Club standings" isOpen={open} onOpenChange={setOpen}>
			{!result?.minutes && !result?.practices ? (
				<Text variant="small" tone="secondary">
					{result === undefined ? "Loading standings…" : "No standings yet."}
				</Text>
			) : (
				<Stack gap="xs">
					{(["minutes", "practices"] as const).map((metric) => {
						const standing = result[metric];
						if (!standing) return undefined;
						const time = metric === "minutes";
						return (
							<Row key={metric} justify="between" gap="xs" wrap>
								<Text variant="small" weight="semibold">
									{time ? "Practice time" : "Practices"}
									{standing.rank ? ` · #${standing.rank}` : ""}
								</Text>
								<Text variant="small" tone="secondary">
									Club best{" "}
									{time ? formatPoolTime(standing.best) : standing.best}
								</Text>
							</Row>
						);
					})}
				</Stack>
			)}
		</Disclosure>
	);
};
