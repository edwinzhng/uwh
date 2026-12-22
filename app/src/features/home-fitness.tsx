import { useRouter } from "expo-router";
import type { ReactElement } from "react";
import { useActivePerson } from "../demo/app-state";
import { featureIdentity, SummaryCard, Text } from "../design-system";
import { FitnessCompetition } from "./fitness-competition";
import { useCurrentSeason } from "./use-current-season";

export const HomeFitness = (_props: {
	chart?: "line" | "dots" | "tall" | "wide";
}): ReactElement => {
	const person = useActivePerson();
	const season = useCurrentSeason();
	const router = useRouter();
	return (
		<SummaryCard
			titleVariant="small"
			title="Fitness tests"
			variant="metric"
			compact
			icon={featureIdentity.fitness.icon}
			category={featureIdentity.fitness.category}
			onPress={(): void =>
				router.push({ pathname: "/account", params: { tab: "fitness" } })
			}
			accessibilityLabel="View my fitness test results"
		>
			{season ? (
				<FitnessCompetition summary personId={person.id} seasonId={season.id} />
			) : (
				<Text tone="secondary">No current season.</Text>
			)}
		</SummaryCard>
	);
};
