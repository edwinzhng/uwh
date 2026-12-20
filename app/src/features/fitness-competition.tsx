import { useQuery } from "convex/react";
import { type ReactElement, useState } from "react";
import { api } from "../../convex/_generated/api";
import { useApp } from "../demo/app-state";
import { SegmentedControl, Stack, Text } from "../design-system";
import { formatFitnessValue } from "../domain/fitness";

type Scope = "overall" | "division";
const options: { value: Scope; label: string }[] = [
	{ value: "overall", label: "Overall" },
	{ value: "division", label: "My Division" },
];

const LiveCompetition = ({
	personId,
	seasonId,
	summary = false,
}: {
	personId: string;
	seasonId: string;
	summary?: boolean;
}): ReactElement => {
	const [scope, setScope] = useState<Scope>("overall");
	const result = useQuery(api.fitness.competition, { personId, seasonId });
	if (summary) {
		const best = result?.rows.find((row) => row.personalBest !== undefined);
		return best?.personalBest !== undefined ? (
			<Stack gap="none">
				<Text variant="number">
					{formatFitnessValue(best.unit, best.personalBest)}
					{best.unit === "distance" ? " m" : ""}
				</Text>
				<Text variant="small">{best.name} · PB</Text>
			</Stack>
		) : (
			<Text variant="small" tone="secondary">
				{result ? "No results yet" : "Loading…"}
			</Text>
		);
	}
	return (
		<Stack gap="xs">
			<SegmentedControl
				label="Fitness comparison"
				hideLabel
				value={scope}
				options={options}
				onValueChange={setScope}
			/>
			{!result ? (
				<Text tone="secondary" variant="small">
					Loading fitness standings…
				</Text>
			) : scope === "division" && !result.division ? (
				<Text tone="secondary" variant="small">
					Add your date of birth and gender in your profile to see your
					division.
				</Text>
			) : !result.rows.length ? (
				<Text tone="secondary" variant="small">
					No fitness results yet.
				</Text>
			) : (
				<Stack gap="xs">
					{scope === "division" ? (
						<Text variant="caption" tone="secondary">
							{result.division}
						</Text>
					) : undefined}
					{result.rows.map((row) => {
						const best =
							scope === "overall" ? row.overallBest : row.divisionBest;
						const rank =
							scope === "overall" ? row.overallRank : row.divisionRank;
						return (
							<Stack key={row.testId} gap="none">
								<Text variant="small" weight="semibold">
									{row.name}
								</Text>
								<Text variant="caption" tone="secondary">
									{best === undefined
										? "No division results yet"
										: `All-time best ${formatFitnessValue(row.unit, best)}${row.unit === "distance" ? " m" : ""}`}
									{row.personalBest !== undefined
										? ` · You ${formatFitnessValue(row.unit, row.personalBest)}${row.unit === "distance" ? " m" : ""}${rank ? ` · #${rank}` : ""}`
										: " · No personal result"}
								</Text>
							</Stack>
						);
					})}
				</Stack>
			)}
		</Stack>
	);
};

export const FitnessCompetition = ({
	personId,
	seasonId,
	summary = false,
}: {
	personId: string;
	seasonId: string;
	summary?: boolean;
}): ReactElement =>
	useApp().source === "convex" ? (
		<LiveCompetition
			summary={summary}
			personId={personId}
			seasonId={seasonId}
		/>
	) : (
		<Text variant="small" tone="secondary">
			Fitness standings are available when connected.
		</Text>
	);
